// Runs the production build locally (after `npm run build`) with a random session secret and the
// demo sign-in enabled, to check production behavior such as the CSP and secure cookies.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";

const child = spawn("npx", ["next", "start", "-p", "3002"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    NODE_ENV: "production",
    SESSION_SECRET: randomBytes(32).toString("hex"),
    ENABLE_DEMO_LOGIN: "true",
  },
});
child.on("exit", (code) => process.exit(code ?? 0));
