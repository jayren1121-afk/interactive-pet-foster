const fs = require("fs");
const path = require("path");
const { PRESETS, normalizeRect } = require("./roamArea.cjs");

const DEFAULTS = {
  roamPreset: "full",
  customArea: null,
  helperTrashDrop: true,
  helperRecycleReact: true,
  helperDownloadParcel: true,
  trashDropConfirmed: false,
};

function settingsFile(userData) {
  return path.join(userData, "desktop-settings.json");
}

function asBool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function sanitize(raw) {
  const preset = PRESETS.includes(raw?.roamPreset) ? raw.roamPreset : "full";
  const customArea = normalizeRect(raw?.customArea);
  return {
    roamPreset: preset === "custom" && !customArea ? "full" : preset,
    customArea,
    helperTrashDrop: asBool(raw?.helperTrashDrop, true),
    helperRecycleReact: asBool(raw?.helperRecycleReact, true),
    helperDownloadParcel: asBool(raw?.helperDownloadParcel, true),
    trashDropConfirmed: raw?.trashDropConfirmed === true,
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
