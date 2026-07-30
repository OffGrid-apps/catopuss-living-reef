import {
  applyPlayerAction,
  createInitialState,
  getStatus,
  restoreState,
  snapshotState,
  stepSimulation
} from "./model.js";
import { loadCatopussAssets, ReefRenderer } from "./renderer.js";
import { clearSavedState, loadSavedState, saveState } from "./storage.js";
import { registerServiceWorker, setupInstallExperience } from "./pwa.js";
import { playReefChime } from "./audio.js";

const canvas = document.querySelector("#reefCanvas");
const loadingPanel = document.querySelector("#loadingPanel");
const loadingText = document.querySelector("#loadingText");
const errorPanel = document.querySelector("#errorPanel");
const errorMessage = document.querySelector("#errorMessage");
const retryButton = document.querySelector("#retryButton");
const toast = document.querySelector("#toast");
const offlineBadge = document.querySelector("#offlineBadge");
const installButton = document.querySelector("#installButton");
const pauseButton = document.querySelector("#pauseButton");
const settingsButton = document.querySelector("#settingsButton");
const settingsDialog = document.querySelector("#settingsDialog");
const resetSaveButton = document.querySelector("#resetSaveButton");
const reducedMotionToggle = document.querySelector("#reducedMotionToggle");
const highContrastToggle = document.querySelector("#highContrastToggle");
const reducedGlowToggle = document.querySelector("#reducedGlowToggle");
const quietToggle = document.querySelector("#quietToggle");
const moodBadge = document.querySelector("#moodBadge");
const behaviorText = document.querySelector("#behaviorText");
const energyMeter = document.querySelector("#energyMeter");
const comfortMeter = document.querySelector("#comfortMeter");
const curiosityMeter = document.querySelector("#curiosityMeter");
const bondMeter = document.querySelector("#bondMeter");
const actionButtons = [...document.querySelectorAll("[data-action]")];

let state = null;
let renderer = null;
let frameHandle = 0;
let lastFrameTime = 0;
let accumulator = 0;
let lastStatusUpdate = 0;
let lastSaveRequest = 0;
let saving = false;
let savePending = false;
let pointer = null;
let activeCanvasAction = "invite";
let toastTimer = 0;

const fixedStep = 1 / 30;

function announce(message, duration = 3200) {
  if (!message) return;
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, duration);
}

function showError(error) {
  cancelAnimationFrame(frameHandle);
  loadingPanel.hidden = true;
  errorMessage.textContent = error instanceof Error ? error.message : String(error);
  errorPanel.hidden = false;
}

function syncSettingsControls() {
  reducedMotionToggle.checked = Boolean(state.settings.reducedMotion);
  highContrastToggle.checked = Boolean(state.settings.highContrast);
  reducedGlowToggle.checked = Boolean(state.settings.reducedGlow);
  quietToggle.checked = Boolean(state.settings.quiet);
  document.body.classList.toggle("high-contrast", state.settings.highContrast);
}

function updateStatus() {
  const status = getStatus(state);
  moodBadge.textContent = status.mood;
  behaviorText.textContent = status.behavior;
  energyMeter.value = status.needs.energy;
  comfortMeter.value = status.needs.comfort;
  curiosityMeter.value = status.needs.curiosity;
  bondMeter.value = status.needs.bond;
  pauseButton.textContent = state.paused ? "Resume" : "Pause";
  pauseButton.setAttribute("aria-pressed", String(state.paused));
  const observeButton = actionButtons.find((button) => button.dataset.action === "observe");
  observeButton.dataset.active = String(state.observeMode);
}

function setPaused(paused, reason = "") {
  state.paused = Boolean(paused);
  updateStatus();
  if (reason) announce(reason);
}

async function persistNow() {
  if (!state) return;
  if (saving) {
    savePending = true;
    return;
  }
  saving = true;
  try {
    const result = await saveState(snapshotState(state));
    if (result.warning) announce(result.warning, 4600);
  } catch (error) {
    announce(error.message, 5200);
  } finally {
    saving = false;
    if (savePending) {
      savePending = false;
      persistNow();
    }
  }
}

function queueSave() {
  lastSaveRequest = performance.now();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function interactAtScreen(screenX, screenY, action = activeCanvasAction) {
  if (!state || !renderer) return;
  const world = renderer.screenToWorld(screenX, screenY);
  const message = applyPlayerAction(state, action, world);
  if (action === "chime") playReefChime(state.settings.quiet);
  if (message) announce(message);
  queueSave();
}

function configureInput() {
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    canvas.setPointerCapture?.(event.pointerId);
    const point = canvasPoint(event);
    pointer = renderer.screenToWorld(point.x, point.y);
    interactAtScreen(point.x, point.y, activeCanvasAction);
    event.preventDefault();
  });

  canvas.addEventListener("pointermove", (event) => {
    const point = canvasPoint(event);
    pointer = renderer.screenToWorld(point.x, point.y);
  });

  canvas.addEventListener("pointerleave", () => {
    pointer = null;
  });

  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  window.addEventListener("keydown", (event) => {
    if (!state || settingsDialog.open) return;
    const step = 190;
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) event.preventDefault();
    if (key === "p" || key === " ") setPaused(!state.paused, state.paused ? "The reef resumed." : "The reef is paused.");
    if (key === "b") {
      const message = applyPlayerAction(state, "bubbles");
      announce(message);
      queueSave();
    }
    if (key === "o") {
      const message = applyPlayerAction(state, "observe");
      announce(message);
      queueSave();
    }
    if (key.startsWith("arrow")) {
      const target = { x: state.cat.x, y: state.cat.y };
      if (key === "arrowleft") target.x -= step;
      if (key === "arrowright") target.x += step;
      if (key === "arrowup") target.y -= step;
      if (key === "arrowdown") target.y += step;
      announce(applyPlayerAction(state, "invite", target));
      queueSave();
    }
  });
}

function configureControls() {
  for (const button of actionButtons) {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "invite") {
        activeCanvasAction = "invite";
        announce("Tap anywhere in the habitat to invite Catopuss there.");
        return;
      }
      const message = applyPlayerAction(state, action);
      if (action === "chime") playReefChime(state.settings.quiet);
      if (message) announce(message);
      queueSave();
      updateStatus();
    });
  }

  pauseButton.addEventListener("click", () => {
    setPaused(!state.paused, state.paused ? "The reef resumed." : "The reef is paused.");
  });

  settingsButton.addEventListener("click", () => {
    syncSettingsControls();
    settingsDialog.showModal();
  });

  const settingBindings = [
    [reducedMotionToggle, "reducedMotion"],
    [highContrastToggle, "highContrast"],
    [reducedGlowToggle, "reducedGlow"],
    [quietToggle, "quiet"]
  ];
  for (const [input, key] of settingBindings) {
    input.addEventListener("change", () => {
      state.settings[key] = input.checked;
      syncSettingsControls();
      queueSave();
    });
  }

  resetSaveButton.addEventListener("click", async () => {
    const confirmed = window.confirm("Reset the local habitat, needs, memories, discoveries, and settings on this device?");
    if (!confirmed) return;
    await clearSavedState();
    state = createInitialState(`${navigator.userAgent}-${Date.now()}`);
    syncSettingsControls();
    updateStatus();
    settingsDialog.close();
    announce("The local habitat was reset.");
  });

  retryButton.addEventListener("click", () => window.location.reload());
}

function updateConnectivity() {
  offlineBadge.hidden = navigator.onLine;
}

function loop(timestamp) {
  if (!state || !renderer) return;
  const elapsed = lastFrameTime ? Math.min(0.1, (timestamp - lastFrameTime) / 1000) : fixedStep;
  lastFrameTime = timestamp;
  accumulator += elapsed;

  let updates = 0;
  while (accumulator >= fixedStep && updates < 4) {
    stepSimulation(state, fixedStep, { pointer });
    accumulator -= fixedStep;
    updates += 1;
  }

  renderer.render(state, elapsed);

  if (timestamp - lastStatusUpdate > 160) {
    updateStatus();
    lastStatusUpdate = timestamp;
  }

  if (lastSaveRequest && timestamp - lastSaveRequest > 900) {
    lastSaveRequest = 0;
    persistNow();
  } else if (timestamp - state.lastSaveAt > 12000) {
    state.lastSaveAt = timestamp;
    persistNow();
  }

  frameHandle = requestAnimationFrame(loop);
}

async function start() {
  errorPanel.hidden = true;
  loadingPanel.hidden = false;
  loadingText.textContent = "Loading the approved Catopuss animation layers…";

  try {
    const [assets, saved] = await Promise.all([
      loadCatopussAssets(),
      loadSavedState()
    ]);

    loadingText.textContent = "Restoring the habitat and autonomous behavior…";
    state = restoreState(saved.value, navigator.userAgent);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) state.settings.reducedMotion = true;
    renderer = new ReefRenderer(canvas, assets);
    syncSettingsControls();
    configureInput();
    configureControls();
    setupInstallExperience(installButton, announce);
    await registerServiceWorker(announce);

    updateConnectivity();
    window.addEventListener("online", updateConnectivity);
    window.addEventListener("offline", updateConnectivity);
    window.addEventListener("pagehide", () => persistNow());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        persistNow();
      } else {
        lastFrameTime = performance.now();
        accumulator = 0;
      }
    });

    loadingPanel.hidden = true;
    updateStatus();
    if (saved.warning) announce(saved.warning, 5200);
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "observe" && !state.observeMode) {
      applyPlayerAction(state, "observe");
    }
    frameHandle = requestAnimationFrame(loop);
  } catch (error) {
    showError(error);
  }
}

start();
