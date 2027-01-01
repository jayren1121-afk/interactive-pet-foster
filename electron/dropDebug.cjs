const fs = require("fs");
const path = require("path");

const DROP_DEBUG_MAX_BYTES = 200 * 1024;

function dropDebugFile(appDataPath, userDataPath) {
  if (process.platform === "win32" && appDataPath) {
    return path.join(appDataPath, "furever-5-day-foster", "drop-debug.log");
  }
  return path.join(userDataPath || appDataPath || ".", "drop-debug.log");
}

function capLogFile(filePath, maxBytes = DROP_DEBUG_MAX_BYTES) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size <= maxBytes) return;
    const buf = fs.readFileSync(filePath);
    const keep = buf.subarray(Math.max(0, buf.length - Math.floor(maxBytes * 0.7)));
    fs.writeFileSync(filePath, keep);
  } catch {
    // Ignore missing or unreadable logs.
  }
}

function appendDropDebug(filePath, event, payload = {}) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    capLogFile(filePath);
    const line = `${new Date().toISOString()} ${event} ${JSON.stringify(payload)}\n`;
    fs.appendFileSync(filePath, line);
  } catch {
    // Logging must never break the pet.
  }
}

module.exports = {
  DROP_DEBUG_MAX_BYTES,
  dropDebugFile,
  capLogFile,
  appendDropDebug,
};
