const WIN_W = 380;
const WIN_H = 460;
const MARGIN = 12;

function workAreaLimits(workArea, winW = WIN_W, winH = WIN_H) {
  const minX = workArea.x + MARGIN;
  const maxX = Math.max(minX, workArea.x + workArea.width - winW - MARGIN);
  const minY = workArea.y + MARGIN;
  const maxY = Math.max(minY, workArea.y + workArea.height - winH);
  return { minX, maxX, minY, maxY };
}

function clampPetPosition(x, y, workArea, winW = WIN_W, winH = WIN_H) {
  const limits = workAreaLimits(workArea, winW, winH);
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

function bounceFacing(facing, hitLeft, hitRight) {
  if (hitLeft && hitRight) return facing === -1 ? 1 : -1;
  if (hitLeft) return 1;
  if (hitRight) return -1;
  return facing === -1 ? -1 : 1;
}

function stepPetWalk(x, y, facing, dx, workArea, winW = WIN_W, winH = WIN_H) {
  const next = clampPetPosition(x + dx, y, workArea, winW, winH);
  return {
    ...next,
    facing: bounceFacing(facing, next.hitLeft, next.hitRight),
  };
}

function bottomCenterPosition(workArea, winW = WIN_W, winH = WIN_H) {
  return clampPetPosition(
    workArea.x + Math.round((workArea.width - winW) / 2),
    workArea.y + workArea.height - winH,
    workArea,
    winW,
    winH,
  );
}

module.exports = {
  WIN_W,
  WIN_H,
  MARGIN,
  workAreaLimits,
  clampPetPosition,
  bounceFacing,
  stepPetWalk,
  bottomCenterPosition,
};
