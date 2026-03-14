import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const [, , command, distDir, ...extraArgs] = process.argv;

if (!command || !distDir) {
  console.error("Usage: node scripts/next-runner.mjs <dev|build|start> <distDir> [...args]");
  process.exit(1);
}

const nextCli = require.resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextCli, command, ...extraArgs], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_DIST_DIR: distDir,
  },
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});
