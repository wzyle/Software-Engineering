// Testing agents: for each component in components.json, ask an AI agent to write
// unit tests, run Vitest and tsc, feed failures back (max rounds), and write a report.
// Usage: npm run test:agents -- [--agent claude|codex] [--rounds 3] [--only text]
// Codex needs a CLI that has "codex exec --sandbox" (--full-auto was removed in newer versions).
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const agent = opt("agent", "claude");
const maxRounds = Number(opt("rounds", "3"));
const only = opt("only", "");
if (!Number.isInteger(maxRounds) || maxRounds < 1)
  throw new Error("--rounds must be a whole number >= 1.");
const win = process.platform === "win32"; // npm shims (.cmd) need a shell on Windows

// Prompt goes through stdin so quoting never breaks, and the agent runs with no human input.
const AGENTS = {
  claude: [
    "claude",
    ["-p", "--permission-mode", "acceptEdits", "--allowedTools", "Read", "Write", "Edit"],
  ],
  codex: ["codex", ["exec", "--sandbox", "workspace-write", "-"]],
};
if (!AGENTS[agent]) throw new Error(`Unknown agent "${agent}". Use claude or codex.`);

const run = (cmd, cmdArgs, cwd, input) =>
  spawnSync(cmd, cmdArgs, {
    cwd,
    input,
    encoding: "utf8",
    shell: win && cmd !== "claude",
    maxBuffer: 64e6,
  });

const testPathOf = (file) => file.replace(/\.(tsx?)$/, ".agent.test.$1");

// Content of every changed or untracked file (null = deleted). Comparing content, not names,
// also catches new edits to a file that already had local changes.
const snapshot = () => {
  const r = run(
    "git",
    ["-c", "core.quotepath=off", "status", "--porcelain", "--untracked-files=all"],
    root,
  );
  if (r.status !== 0) throw new Error(`git status failed: ${r.stderr}`);
  const files = new Map();
  for (const line of r.stdout.split("\n").filter(Boolean)) {
    const path = line.slice(3).split(" -> ").pop().replaceAll('"', "");
    let text = null;
    try {
      text = readFileSync(join(root, path), "utf8");
    } catch {
      // deleted
    }
    files.set(path, text);
  }
  return files;
};

const changedOutside = (before, testPath) => {
  const after = snapshot();
  return [...new Set([...before.keys(), ...after.keys()])].filter(
    (p) => p !== testPath && before.get(p) !== after.get(p),
  );
};

const basePrompt = (file, testPath) => `You are a unit-test agent. Write Vitest tests for ${file}.
Write ONLY the file ${testPath}. Never edit any other file, including the source.
Cover three groups, one describe block each:
1. Normal: typical valid inputs (equivalence partitions, one case per partition).
2. Boundary (BVA): values at and next to every boundary (min, min-1, max, max+1, empty, zero).
3. Errors: invalid input and failing dependencies.
Mock external dependencies (network, database, clock) with vi.mock or vi.fn, never call real services.
Rules: tests are isolated, repeatable, self-checking. Take expected values from the documented behavior,
not by copying what the code returns. Name tests in plain English.
The file must pass strict TypeScript (tsc) and ESLint: give every callback parameter an explicit type,
and copy the import style of the existing *.test.* files in the same app (apps/api uses ".js" in relative imports).
If the source looks wrong, still test the documented behavior and let the test fail.`;

const fixPrompt = (testPath, feedback) =>
  `The checks failed for ${testPath}:\n${feedback}\nFix the test file only (never the source). If the source is wrong, keep the test and leave it failing.`;

// Pass only when the tools themselves say so: Vitest exits 0 (this also fails on hook,
// cleanup and unhandled errors) and tsc exits 0. Counting single test results is not enough.
function check(file, testPath) {
  const ws = file.split("/").slice(0, 2).join("/");
  const rel = testPath.slice(ws.length + 1);
  mkdirSync(join(root, "test-reports"), { recursive: true });
  const out = join(root, "test-reports", "vitest-last.json"); // relative path below: no spaces, safe in a Windows shell
  rmSync(out, { force: true }); // never read the previous round's results
  const r = run(
    "npx",
    ["vitest", "run", rel, "--reporter=json", `--outputFile=../../test-reports/vitest-last.json`],
    join(root, ws),
  );
  let tests = [];
  let error = "";
  try {
    const json = JSON.parse(readFileSync(out, "utf8"));
    // Keep only the results of the file this round asked for.
    const own = json.testResults.filter((f) => f.name.replaceAll("\\", "/").endsWith(testPath));
    if (!own.length) error = `vitest report has no results for ${testPath}`;
    tests = own.flatMap((f) =>
      f.assertionResults.map((a) => ({
        name: a.fullName,
        status: { passed: "Passed", failed: "Failed" }[a.status] ?? "Skipped",
        message: (a.failureMessages ?? []).join(" ").slice(0, 300),
      })),
    );
    error ||= own
      .map((f) => f.message)
      .filter(Boolean)
      .join(" ")
      .slice(0, 500);
  } catch {
    error =
      `vitest did not produce a JSON report: ${(r.stderr || r.stdout || "").slice(-500)}`.trim();
  }
  // Failed tests already explain themselves; otherwise show why Vitest exited non-zero.
  if (r.status !== 0 && !error && !tests.some((t) => t.status === "Failed"))
    error = `vitest exited with ${r.status}: ${(r.stderr || r.stdout || "").slice(-500)}`.trim();
  let typeErrors = "";
  if (r.status === 0) {
    const t = run("npx", ["tsc", "--noEmit"], join(root, ws));
    if (t.status !== 0) typeErrors = (t.stdout || t.stderr || "tsc failed").slice(0, 1500);
  }
  const passed = r.status === 0 && !typeErrors && tests.some((t) => t.status === "Passed");
  return { tests, error, typeErrors, passed };
}

const components = JSON.parse(
  readFileSync(join(root, "tools/testing-agents/components.json"), "utf8"),
).components;
// Remove the last report first, so a failed run never leaves an old report behind.
for (const f of ["report.md", "report.json"])
  rmSync(join(root, "test-reports", f), { force: true });
const selected = components.filter((f) => f.includes(only));
if (!selected.length) {
  console.error(`No component in components.json matches --only "${only}".`);
  process.exit(1);
}
// Never delete or overwrite an existing test file (it may hold uncommitted work). Checking that it
// does not exist yet also proves later that the agent really wrote a new one.
const existing = selected.map(testPathOf).filter((t) => existsSync(join(root, t)));
if (existing.length) {
  console.error(
    `Stopped: these test files already exist. Move or delete them first:\n${existing.join("\n")}`,
  );
  process.exit(1);
}
const results = [];

for (const file of selected) {
  const testPath = testPathOf(file);
  const before = snapshot();
  let prompt = basePrompt(file, testPath);
  let state = { tests: [], error: "", typeErrors: "", passed: false };
  let rounds = 0;
  let agentError = "";
  let violation = [];
  while (rounds < maxRounds) {
    rounds++;
    const [cmd, cmdArgs] = AGENTS[agent];
    console.log(`${file} round ${rounds}: ${agent} writes ${testPath}`);
    const a = run(cmd, cmdArgs, root, prompt);
    // Guard: the agent may touch only its own test file.
    violation = changedOutside(before, testPath);
    if (violation.length) break;
    if (a.status !== 0) {
      agentError = (a.stderr || a.error?.message || `agent exited with ${a.status}`).slice(0, 300);
      break;
    }
    if (!existsSync(join(root, testPath))) {
      agentError = `agent finished without writing ${testPath}`;
      break;
    }
    console.log(`${file} round ${rounds}: vitest run + tsc ${testPath}`);
    state = check(file, testPath);
    if (state.passed) break;
    const failed = state.tests.filter((t) => t.status === "Failed");
    prompt = fixPrompt(
      testPath,
      [failed.map((t) => `- ${t.name}: ${t.message}`).join("\n"), state.error, state.typeErrors]
        .filter(Boolean)
        .join("\n"),
    );
  }
  const passed = state.passed && !agentError && !violation.length;
  results.push({ file, testPath, rounds, passed, agentError, violation, ...state });
  const p = state.tests.filter((t) => t.status === "Passed").length;
  console.log(
    `${file}: ${passed ? "PASS" : "FAIL"}, ${p}/${state.tests.length} tests passed, ${rounds} round(s)` +
      (state.error ? `, vitest error` : "") +
      (state.typeErrors ? `, tsc errors` : "") +
      (agentError ? `, agent error: ${agentError}` : "") +
      (violation.length ? `, SOURCE CHANGED: ${violation.join(", ")}` : ""),
  );
  if (violation.length) break; // stop the whole run
}

mkdirSync(join(root, "test-reports"), { recursive: true });
writeFileSync(join(root, "test-reports/report.json"), JSON.stringify({ agent, results }, null, 2));
const md = [`# Testing agents report (agent: ${agent})`, ""];
for (const r of results) {
  const p = r.tests.filter((t) => t.status === "Passed").length;
  md.push(
    `## ${r.file}`,
    `Result ${r.passed ? "PASS" : "FAIL"}, passed ${p} / ${r.tests.length}, rounds used ${r.rounds}`,
  );
  if (r.agentError) md.push(`Agent error: ${r.agentError}`);
  if (r.violation.length) md.push(`SOURCE CHANGED (not allowed): ${r.violation.join(", ")}`);
  if (r.error) md.push(`Vitest error: ${r.error}`);
  if (r.typeErrors) md.push(`TypeScript errors: ${r.typeErrors}`);
  md.push("", ...r.tests.map((t) => `- ${t.status}: ${t.name}`), "");
}
writeFileSync(join(root, "test-reports/report.md"), md.join("\n"));
process.exit(results.length === selected.length && results.every((r) => r.passed) ? 0 : 1);
