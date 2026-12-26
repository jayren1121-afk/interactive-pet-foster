const { spawn } = require("child_process");
const http = require("http");

const vite = spawn("npx", ["vite", "--host", "127.0.0.1", "--port", "5173"], {
  stdio: "inherit",
  shell: true,
  env: process.env,
});

function waitForVite(tries = 40) {
  return new Promise((resolve, reject) => {
    const ping = (left) => {
      const req = http.get("http://127.0.0.1:5173", (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (left <= 0) reject(new Error("Vite did not start"));
        else setTimeout(() => ping(left - 1), 250);
      });
    };
    ping(tries);
  });
}

waitForVite()
  .then(() => {
    const electron = spawn("npx", ["electron", "."], {
      stdio: "inherit",
      shell: true,
      env: { ...process.env, VITE_DEV_SERVER_URL: "http://127.0.0.1:5173/" },
    });
    electron.on("exit", (code) => {
      vite.kill();
      process.exit(code ?? 0);
    });
  })
  .catch((err) => {
    console.error(err);
    vite.kill();
    process.exit(1);
  });
