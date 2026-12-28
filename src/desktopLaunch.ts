export function desktopBridge() {
  return window.desktopPet ?? window.fureverDesktop ?? null;
}

export function summonUrl(petId: string, name: string, breedId: string): string {
  const params = new URLSearchParams({ pet: petId, name, breed: breedId });
  return `furever://summon?${params.toString()}`;
}

export function launchDesktopProtocol(petId: string, name: string, breedId: string): void {
  const url = summonUrl(petId, name, breedId);
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
