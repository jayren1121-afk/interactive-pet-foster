import { spriteUrl } from "./sprites";
import type { CoatLook, Pose } from "../types";

const cache = new Map<string, Promise<string>>();

export function coatCacheKey(coat?: CoatLook | null): string {
  if (!coat) return "";
  return [coat.primary, coat.secondary, coat.pattern, coat.colors.join(",")].join("|");
}

export function recolorSprite(breedId: string, pose: Pose, coat: CoatLook): Promise<string> {
  const key = `${breedId}|${pose}|${coatCacheKey(coat)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const job = paintSprite(breedId, pose, coat).catch((error) => {
    cache.delete(key);
    throw error;
  });
  cache.set(key, job);
  return job;
}

export async function extractPhotoColors(file: File): Promise<string[]> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    const size = 64;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];
    ctx.drawImage(image, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha < 40) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = luminance(r, g, b);
      if (lum > 246 && Math.max(r, g, b) - Math.min(r, g, b) < 12) continue;
      const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
      const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      buckets.set(key, bucket);
    }
    return [...buckets.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((bucket) => rgbToHex(
        Math.round(bucket.r / bucket.count),
        Math.round(bucket.g / bucket.count),
        Math.round(bucket.b / bucket.count),
      ));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function paintSprite(breedId: string, pose: Pose, coat: CoatLook): Promise<string> {
  const image = await loadImage(spriteUrl(breedId, pose));
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return spriteUrl(breedId, pose);
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  recolorPixels(pixels.data, coat);
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL("image/png");
}

function recolorPixels(data: Uint8ClampedArray, coat: CoatLook): void {
  const primary = hexToRgb(coat.primary);
  const secondary = hexToRgb(coat.secondary);
  const primaryLum = Math.max(22, luminance(primary[0], primary[1], primary[2]));
  const secondaryLum = Math.max(22, luminance(secondary[0], secondary[1], secondary[2]));

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 12) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = luminance(r, g, b);
    if (lum < 24) continue;

    const useSecondary = coat.pattern === "bicolor" && lum >= 168;
    const target = useSecondary ? secondary : primary;
    const targetLum = useSecondary ? secondaryLum : primaryLum;
    const scale = lum / targetLum;
    const mix = 0.86;
    data[i] = clamp(r * (1 - mix) + target[0] * scale * mix);
    data[i + 1] = clamp(g * (1 - mix) + target[1] * scale * mix);
    data[i + 2] = clamp(b * (1 - mix) + target[2] * scale * mix);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const raw = hex.replace("#", "");
  const value = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw.padEnd(6, "0");
  return [
    Number.parseInt(value.slice(0, 2), 16) || 0,
    Number.parseInt(value.slice(2, 4), 16) || 0,
    Number.parseInt(value.slice(4, 6), 16) || 0,
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((channel) => clamp(channel).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}
