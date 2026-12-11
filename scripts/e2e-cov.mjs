import { spawn, spawnSync } from "node:child_process";

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";

function runSync(args) {
  const res = spawnSync(npmCmd, args, { stdio: "inherit", shell: isWin });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function startBg(args) {
  return spawn(npmCmd, args, {
    stdio: ["pipe", "inherit", "inherit"],
    shell: isWin,
  });
}

async function waitForUrl(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function stopTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (isWin) {
    spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    proc.kill("SIGTERM");
  }
}

runSync(["run", "build", "--workspace", "@homie/api"]);

const apiProc = startBg(["run", "start:cov", "--workspace", "@homie/api"]);
const webProc = startBg(["run", "dev:cov", "--workspace", "@homie/web"]);

let cyStatus = 1;
try {
  await Promise.all([
    waitForUrl("http://127.0.0.1:3000/health"),
    waitForUrl("http://127.0.0.1:5173"),
  ]);

  const cy = spawnSync(npmCmd, ["run", "cy:run", "--workspace", "@homie/web"], {
    stdio: "inherit",
    shell: isWin,
  });
  cyStatus = cy.status ?? 1;
} finally {
  // Close stdin so the API exits gracefully (process.exit(0)) and c8 writes the HTML report
  if (apiProc.stdin && !apiProc.stdin.destroyed) {
    apiProc.stdin.end();
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      stopTree(apiProc);
      resolve();
    }, 8000);
    apiProc.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });

  stopTree(webProc);
}

process.exit(cyStatus);