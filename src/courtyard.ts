export type CourtyardStyle = "storybook" | "watercolor" | "golden_deck";

export const COURTYARD_STYLES: CourtyardStyle[] = ["storybook", "watercolor", "golden_deck"];

export const DEFAULT_COURTYARD_STYLE: CourtyardStyle = "storybook";

const STYLE_KEY = "furever-courtyard-style";

export function courtyardImageUrl(style: CourtyardStyle): string {
  return `${import.meta.env.BASE_URL}courtyards/${style}.jpg`;
}

export function isCourtyardStyle(value: string | null): value is CourtyardStyle {
  return value === "storybook" || value === "watercolor" || value === "golden_deck";
}

export function loadCourtyardStyle(): CourtyardStyle {
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    return isCourtyardStyle(raw) ? raw : DEFAULT_COURTYARD_STYLE;
  } catch {
    return DEFAULT_COURTYARD_STYLE;
  }
}

export function saveCourtyardStyle(style: CourtyardStyle): void {
  localStorage.setItem(STYLE_KEY, style);
}
