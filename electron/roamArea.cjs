const { WIN_W, WIN_H, MARGIN, workAreaLimits } = require("./petBounds.cjs");

const PRESETS = ["full", "bottom", "left", "right", "custom"];
const MIN_CUSTOM_W = WIN_W + 40;
const MIN_CUSTOM_H = WIN_H + 40;

function insetWorkRect(workArea, margin = MARGIN) {
  return {
    x: workArea.x + margin,
    y: workArea.y + margin,
    width: Math.max(1, workArea.width - margin * 2),
    height: Math.max(1, workArea.height - margin * 2),
  };
}

function normalizeRect(rect) {
  if (!rect) return null;
  const x = Number(rect.x);
  const y = Number(rect.y);
  const width = Number(rect.width);
  const height = Number(rect.height);
  if (![x, y, width, height].every(Number.isFinite)) return null;
  if (width <= 0 || height <= 0) return null;
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function intersectRects(a, b) {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  if (right - left < 1 || bottom - top < 1) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function presetRect(preset, workArea) {
  const inset = insetWorkRect(workArea);
  if (preset === "bottom") {
    const height = Math.max(Math.round(workArea.height * 0.25), WIN_H + MARGIN);
    return {
      x: inset.x,
      y: workArea.y + workArea.height - height,
      width: inset.width,
      height: Math.min(height, inset.height),
    };
  }
  if (preset === "left") {
    return {
      x: inset.x,
      y: inset.y,
      width: Math.max(MIN_CUSTOM_W, Math.round(inset.width / 2)),
      height: inset.height,
    };
  }
  if (preset === "right") {
    const width = Math.max(MIN_CUSTOM_W, Math.round(inset.width / 2));
    return {
      x: inset.x + inset.width - width,
      y: inset.y,
      width,
      height: inset.height,
    };
  }
  return inset;
}

function windowLimitsForArea(workArea, areaRect, winW = WIN_W, winH = WIN_H) {
  const full = workAreaLimits(workArea, winW, winH);
  const area = normalizeRect(areaRect);
  if (!area) return { ...full, fallback: false };
  const minX = Math.max(full.minX, area.x);
  const minY = Math.max(full.minY, area.y);
  const maxX = Math.min(full.maxX, area.x + area.width - winW);
  const maxY = Math.min(full.maxY, area.y + area.height - winH);
  if (maxX < minX || maxY < minY) return { ...full, fallback: true };
  return { minX, maxX, minY, maxY, fallback: false };
}

function resolveRoamArea(settings, workArea, winW = WIN_W, winH = WIN_H) {
  const preset = PRESETS.includes(settings?.preset) ? settings.preset : "full";
  const inset = insetWorkRect(workArea);
  let rect = preset === "custom" ? normalizeRect(settings?.custom) : presetRect(preset, workArea);
  if (preset === "custom") {
    rect = rect ? intersectRects(rect, inset) : null;
    if (!rect || rect.width < MIN_CUSTOM_W || rect.height < MIN_CUSTOM_H) {
      return {
        preset: "full",
        rect: inset,
        limits: { ...workAreaLimits(workArea, winW, winH), fallback: true },
        fallback: true,
      };
    }
  }
  const limits = windowLimitsForArea(workArea, rect, winW, winH);
  if (limits.fallback) {
    return {
      preset: "full",
      rect: inset,
      limits: { ...workAreaLimits(workArea, winW, winH), fallback: true },
      fallback: true,
    };
  }
  return { preset, rect, limits, fallback: false };
}

function clampPointToRect(x, y, rect) {
  const area = normalizeRect(rect) || { x: 0, y: 0, width: 1, height: 1 };
  return {
    x: Math.round(Math.max(area.x, Math.min(area.x + area.width, Number(x) || 0))),
    y: Math.round(Math.max(area.y, Math.min(area.y + area.height, Number(y) || 0))),
  };
}

function clampWindowToLimits(x, y, limits, winW = WIN_W, winH = WIN_H) {
  const clampedX = Math.round(Math.max(limits.minX, Math.min(limits.maxX, Number(x) || 0)));
  const clampedY = Math.round(Math.max(limits.minY, Math.min(limits.maxY, Number(y) || 0)));
  return {
    x: clampedX,
    y: clampedY,
    width: winW,
    height: winH,
    hitLeft: clampedX <= limits.minX,
    hitRight: clampedX >= limits.maxX,
    hitTop: clampedY <= limits.minY,
    hitBottom: clampedY >= limits.maxY,
    ...limits,
  };
}

function nearestWindowInArea(x, y, limits, winW = WIN_W, winH = WIN_H) {
  return clampWindowToLimits(x, y, limits, winW, winH);
}

function customRectFromDrag(start, end, workArea) {
  const inset = insetWorkRect(workArea);
  const x1 = Math.min(start.x, end.x);
  const y1 = Math.min(start.y, end.y);
  const x2 = Math.max(start.x, end.x);
  const y2 = Math.max(start.y, end.y);
  const dragged = intersectRects(
    { x: x1, y: y1, width: Math.max(1, x2 - x1), height: Math.max(1, y2 - y1) },
    inset,
  );
  if (!dragged) return null;
  if (dragged.width < MIN_CUSTOM_W || dragged.height < MIN_CUSTOM_H) return null;
  return dragged;
}

module.exports = {
  PRESETS,
  MIN_CUSTOM_W,
  MIN_CUSTOM_H,
  insetWorkRect,
  normalizeRect,
  intersectRects,
  presetRect,
  windowLimitsForArea,
  resolveRoamArea,
  clampPointToRect,
  clampWindowToLimits,
  nearestWindowInArea,
  customRectFromDrag,
};
