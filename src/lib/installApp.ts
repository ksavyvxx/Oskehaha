interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

const displayMode = window.matchMedia("(display-mode: standalone)");
const listeners = new Set<() => void>();
let deferredPrompt: InstallPromptEvent | null = null;

function notify() {
  for (const listener of listeners) listener();
}

export function isStandalone() {
  return displayMode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function canPromptInstall() {
  return deferredPrompt !== null && !isStandalone();
}

export function subscribeToInstallState(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export async function promptInstall() {
  const prompt = deferredPrompt;
  if (!prompt) return;
  deferredPrompt = null;
  notify();
  await prompt.prompt();
}

if (import.meta.env.PROD) {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
  displayMode.addEventListener?.("change", notify);

  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      // The site remains available when service worker registration is disabled.
    });
  }
}
