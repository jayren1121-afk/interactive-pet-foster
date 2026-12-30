const fs = require("fs");
const path = require("path");
const { PRESETS, normalizeRect } = require("./roamArea.cjs");

const DEFAULTS = {
  roamPreset: "full",
  customArea: null,
};

function settingsFile(userData) {
  return path.join(userData, "desktop-settings.json");
}

function sanitize(raw) {
  const preset = PRESETS.includes(raw?.roamPreset) ? raw.roamPreset : "full";
  const customArea = normalizeRect(raw?.customArea);
  return {
    roamPreset: preset === "custom" && !customArea ? "full" : preset,
    customArea,
  };
}

function readSettings(userData) {
  try {
    return sanitize(JSON.parse(fs.readFileSync(settingsFile(userData), "utf8")));
  } catch {
    return { ...DEFAULTS };
  }
}

function writeSettings(userData, next) {
  const clean = sanitize(next);
  fs.mkdirSync(userData, { recursive: true });
  fs.writeFileSync(settingsFile(userData), JSON.stringify(clean, null, 2));
  return clean;
}

module.exports = {
  DEFAULTS,
  settingsFile,
  sanitize,
  readSettings,
  writeSettings,
};
