const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { dropDebugFile, capLogFile, appendDropDebug, DROP_DEBUG_MAX_BYTES } = require("./dropDebug.cjs");

const winPath = dropDebugFile("C:\\Users\\me\\AppData\\Roaming", "C:\\Users\\me\\AppData\\Roaming\\Interactive Pet");
if (process.platform === "win32") {
  assert.ok(winPath.replace(/\\/g, "/").endsWith("furever-5-day-foster/drop-debug.log"));
} else {
  assert.ok(winPath.endsWith("drop-debug.log"));
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "drop-debug-"));
const file = path.join(dir, "drop-debug.log");
appendDropDebug(file, "create", { ok: true });
assert.ok(fs.readFileSync(file, "utf8").includes("create"));

fs.writeFileSync(file, "x".repeat(DROP_DEBUG_MAX_BYTES + 50));
capLogFile(file);
assert.ok(fs.statSync(file).size <= DROP_DEBUG_MAX_BYTES);

console.log("drop debug log path and cap checks passed");
