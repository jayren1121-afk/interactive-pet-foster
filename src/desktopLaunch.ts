export function desktopBridge() {
  return window.desktopPet ?? window.fureverDesktop ?? null;
}

export function summonUrl(petId: string, name: string, breedId: string): string {
  const params = new URLSearchParams({ pet: petId, name, breed: breedId });
  return `furever://summon?${params.toString()}`;
}

export function launchDesktopProtocol(petId: string, name: string, breedId: string): void {
  const url = summonUrl(petId, name, breedId);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "display:none;width:0;height:0;border:0;position:absolute";
  iframe.src = url;
  document.body.appendChild(iframe);
  window.setTimeout(() => iframe.remove(), 2000);

  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function summonAndWatchFocus(
  petId: string,
  name: string,
  breedId: string,
  onStillFocused: () => void,
  onLeftPage?: () => void,
): void {
  let leftPage = false;
  const markLeft = () => {
    leftPage = true;
  };
  const onVisibility = () => {
    if (document.hidden) leftPage = true;
  };
  window.addEventListener("blur", markLeft);
  document.addEventListener("visibilitychange", onVisibility);
  launchDesktopProtocol(petId, name, breedId);
  window.setTimeout(() => {
    window.removeEventListener("blur", markLeft);
    document.removeEventListener("visibilitychange", onVisibility);
    if (!leftPage && document.hasFocus() && !document.hidden) onStillFocused();
    else onLeftPage?.();
  }, 1200);
}
