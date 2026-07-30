export function setupInstallExperience(button, announce) {
  let deferredPrompt = null;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) button.hidden = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (!standalone) button.hidden = false;
  });

  button.addEventListener("click", async () => {
    if (!deferredPrompt) {
      announce("Use your browser menu and choose Install app or Add to Home screen.");
      return;
    }
    button.disabled = true;
    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      announce(choice.outcome === "accepted" ? "Installation started." : "Installation was dismissed.");
    } finally {
      deferredPrompt = null;
      button.hidden = true;
      button.disabled = false;
    }
  });

  window.addEventListener("appinstalled", () => {
    button.hidden = true;
    announce("Catopuss Living Reef was installed.");
  });
}

export async function registerServiceWorker(announce) {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.register("./service-worker.js", { scope: "./" });
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          announce("A Living Reef update is ready. It will activate after the app is closed and reopened.");
        }
      });
    });
    return registration;
  } catch (error) {
    announce(`Offline installation support could not start: ${error.message}`);
    return null;
  }
}
