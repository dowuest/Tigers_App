export function isIOS(): boolean {
  const ua = navigator.userAgent;
  const isAppleTouch = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS13Plus = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isAppleTouch || isIPadOS13Plus;
}

export function isStandalonePwa(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia('(display-mode: standalone)').matches || iosStandalone;
}

// Web Push funktioniert auf iOS nur ab 16.4 und nur als installierte PWA -- im Safari-Tab
// kommt nichts an. Diese Kombination entscheidet, ob wir die "Zum Home-Bildschirm"-Anleitung
// statt des Push-Buttons zeigen müssen.
export function needsIOSInstallInstructions(): boolean {
  return isIOS() && !isStandalonePwa();
}
