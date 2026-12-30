export function isShelterRoute(location: Location = window.location): boolean {
  const path = location.pathname.replace(/\/+$/, "");
  const params = new URLSearchParams(location.search);
  return path.endsWith("/shelter") || params.get("shelter") === "1" || location.hash === "#/shelter";
}

export function shelterOfficeHref(location: Location = window.location): string {
  if (location.protocol === "file:") return "?shelter=1";
  const path = location.pathname.replace(/\/+$/, "");
  if (path.endsWith("/index.html")) return path.replace(/index\.html$/, "shelter");
  if (path.endsWith("/shelter")) return path;
  return `${path}/shelter`.replace(/\/{2,}/g, "/") || "/shelter";
}

export function courtyardHref(location: Location = window.location): string {
  if (location.protocol === "file:") {
    const params = new URLSearchParams(location.search);
    params.delete("shelter");
    const query = params.toString();
    return `${location.pathname}${query ? `?${query}` : ""}`;
  }
  const path = location.pathname.replace(/\/+$/, "");
  if (path.endsWith("/shelter")) return path.slice(0, -"/shelter".length) || "/";
  return path || "/";
}
