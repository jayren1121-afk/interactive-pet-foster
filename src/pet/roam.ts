export interface RoamPoint {
  x: number;
  y: number;
}

export interface RoamBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function viewportRoamBox(size: number, pad = 12): RoamBox {
  return {
    minX: pad,
    maxX: Math.max(pad, window.innerWidth - size - pad),
    minY: pad,
    maxY: Math.max(pad, window.innerHeight - size - pad),
  };
}

export function desktopRoamBox(
  work: { x: number; y: number; width: number; height: number },
  winW = 380,
  winH = 460,
  margin = 12,
): RoamBox {
  const minX = work.x + margin;
  const maxX = Math.max(minX, work.x + work.width - winW - margin);
  const minY = work.y + margin;
  const maxY = Math.max(minY, work.y + work.height - winH);
  return { minX, maxX, minY, maxY };
}

export function pickRoamTarget(x: number, y: number, box: RoamBox): RoamPoint {
  const spanX = Math.max(1, box.maxX - box.minX);
  const spanY = Math.max(1, box.maxY - box.minY);
  const minDist = Math.max(96, Math.hypot(spanX, spanY) * 0.36);
  for (let i = 0; i < 14; i += 1) {
    const next = {
      x: Math.round(box.minX + Math.random() * spanX),
      y: Math.round(box.minY + Math.random() * spanY),
    };
    if (Math.hypot(next.x - x, next.y - y) >= minDist) return next;
  }
  return {
    x: x < (box.minX + box.maxX) / 2 ? box.maxX : box.minX,
    y: y < (box.minY + box.maxY) / 2 ? box.maxY : box.minY,
  };
}

export function stepToward(
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  stepPx: number,
  box: RoamBox,
): { x: number; y: number; arrived: boolean; facing: 1 | -1; hitEdge: boolean } {
  const dx = targetX - x;
  const dy = targetY - y;
  const dist = Math.hypot(dx, dy);
  const facing: 1 | -1 = dx < 0 ? -1 : 1;
  const clamp = (nx: number, ny: number) => ({
    x: Math.round(Math.max(box.minX, Math.min(box.maxX, nx))),
    y: Math.round(Math.max(box.minY, Math.min(box.maxY, ny))),
  });
  if (dist <= Math.max(stepPx, 1.5)) {
    const arrived = clamp(targetX, targetY);
    return { ...arrived, arrived: true, facing, hitEdge: false };
  }
  const next = clamp(x + (dx / dist) * stepPx, y + (dy / dist) * stepPx);
  const hitEdge = next.x <= box.minX || next.x >= box.maxX || next.y <= box.minY || next.y >= box.maxY;
  return { ...next, arrived: false, facing, hitEdge };
}

export function desktopRoamSpeed(personality: string, warmed: boolean): number {
  if (personality === "playful") return 240;
  if (personality === "quiet") return 110;
  if (personality === "shy") return warmed ? 170 : 120;
  if (personality === "cuddly" || personality === "gentle") return 150;
  return 165;
}
