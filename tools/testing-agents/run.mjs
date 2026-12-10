// Testing agents: for each component in components.json, ask an AI agent to write
// unit tests, run Vitest, feed failures back (max rounds), and write a report.
// Usage: npm run test:agents -- [--agent claude|codex] [--rounds 3] [--only text]
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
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
const win = process.platform === "win32"; // npm shims (.cmd) need a shell on Windows

// Prompt goes through stdin so quoting never breaks, and the agent runs with no human input.
const AGENTS = {
  claude: [
    "claude",
    ["-p", "--permission-mode", "acceptEdits", "--allowedTools", "Read", "Write", "Edit"],
  ],
  codex: ["codex", ["exec", "--full-auto", "-"]],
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

const changedFiles = () => {
  const out = run("git", ["status", "--porcelain", "--untracked-files=all"], root).stdout;
  return new Set(
    out
      .split("\n")
      .filter(Boolean)
      .map((l) => l.slice(3).replaceAll('"', "")),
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

const fixPrompt = (testPath, failures) =>
  `Vitest reported failing tests in ${testPath}:\n${failures}\nFix the test file only (never the source). If the source is wrong, keep the test and leave it failing.`;

function vitest(file, testPath) {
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
  try {
    const json = JSON.parse(readFileSync(out, "utf8"));
    // Keep only the results of the file this round asked for.
    const own = json.testResults.filter((f) => f.name.replaceAll("\\", "/").endsWith(testPath));
    if (!own.length) return { tests: [], error: `vitest report has no results for ${testPath}` };
    const tests = own.flatMap((f) =>
      f.assertionResults.map((a) => ({
        name: a.fullName,
        status: a.status === "passed" ? "Passed" : "Failed",
        message: (a.failureMessages ?? []).join(" ").slice(0, 300),
      })),
    );
    return {
      tests,
      error: own
        .map((f) => f.message)
        .filter(Boolean)
        .join(" ")
        .slice(0, 500),
    };
  } catch {
    return {
      tests: [],
      error: (r.stderr || r.stdout || "vitest did not produce a JSON report").slice(0, 500),
    };
  }
}

const components = JSON.parse(
  readFileSync(join(root, "tools/testing-agents/components.json"), "utf8"),
).components;
const results = [];

for (const file of components.filter((f) => f.includes(only))) {
  const testPath = testPathOf(file);
  const before = changedFiles();
  let prompt = basePrompt(file, testPath);
  let state = { tests: [], error: "" };
  let rounds = 0;
  let agentError = "";
  while (rounds < maxRounds) {
    rounds++;
    const [cmd, cmdArgs] = AGENTS[agent];
    console.log(`${file} round ${rounds}: ${agent} writes ${testPath}`);
    const a = run(cmd, cmdArgs, root, prompt);
    if (a.status !== 0) {
      agentError = (a.stderr || a.error?.message || `agent exited with ${a.status}`).slice(0, 300);
      break;
    }
    console.log(`${file} round ${rounds}: vitest run ${testPath}`);
    state = vitest(file, testPath);
    const failed = state.tests.filter((t) => t.status === "Failed");
    if (state.tests.length && !failed.length) break;
    prompt = fixPrompt(
      testPath,
      failed.map((t) => `- ${t.name}: ${t.message}`).join("\n") || state.error,
    );
  }
  // Guard: the agent may touch only its own test file.
  const touched = [...changedFiles()].filter((f) => !before.has(f) && f !== testPath);
  results.push({ file, testPath, rounds, agentError, violation: touched, ...state });
  const p = state.tests.filter((t) => t.status === "Passed").length;
  console.log(
    `${file}: ${p}/${state.tests.length} passed, ${rounds} round(s)${touched.length ? `, VIOLATION ${touched}` : ""}${agentError ? `, agent error: ${agentError}` : ""}`,
  );
}

mkdirSync(join(root, "test-reports"), { recursive: true });
writeFileSync(join(root, "test-reports/report.json"), JSON.stringify({ agent, results }, null, 2));
const md = [`# Testing agents report (agent: ${agent})`, ""];
for (const r of results) {
  const p = r.tests.filter((t) => t.status === "Passed").length;
  md.push(`## ${r.file}`, `Passed ${p} / ${r.tests.length}, rounds used ${r.rounds}`);
  if (r.agentError) md.push(`Agent error: ${r.agentError}`);
  if (r.violation.length) md.push(`SOURCE CHANGED (not allowed): ${r.violation.join(", ")}`);
  if (!r.tests.length && r.error) md.push(`Vitest error: ${r.error}`);
  md.push("", ...r.tests.map((t) => `- ${t.status}: ${t.name}`), "");
}
writeFileSync(join(root, "test-reports/report.md"), md.join("\n"));
const bad = results.some(
  (r) =>
    r.agentError ||
    r.violation.length ||
    !r.tests.length ||
    r.tests.some((t) => t.status === "Failed"),
);
process.exit(bad ? 1 : 0);
