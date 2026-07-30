const TAU = Math.PI * 2;

export const WORLD = Object.freeze({ width: 2600, height: 1500 });

export const BEHAVIOR_LABELS = Object.freeze({
  idle: "Watching the current",
  wander: "Exploring the reef",
  inspect: "Inspecting something new",
  play: "Playing with the habitat",
  social: "Responding to you",
  rest: "Settling into a safe place",
  sleep: "Sleeping in the grotto",
  hide: "Camouflaging near cover",
  observe: "Observing quietly",
  surprised: "Recovering from a surprise"
});

export const MOOD_LABELS = Object.freeze({
  curious: "Curious",
  playful: "Playful",
  calm: "Calm",
  social: "Social",
  sleepy: "Sleepy",
  cautious: "Cautious",
  content: "Content"
});

const ARM_ROLES = Object.freeze([
  "rest",
  "trail",
  "probe",
  "anchor",
  "push",
  "curl",
  "hold",
  "groom"
]);

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function length(x, y) {
  return Math.hypot(x, y);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalize(x, y) {
  const m = Math.hypot(x, y);
  return m > 0.0001 ? { x: x / m, y: y / m } : { x: 0, y: 0 };
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

function hashString(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRandom(state) {
  let x = state.rng >>> 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rng = x >>> 0;
  return (state.rng >>> 0) / 4294967296;
}

function randomRange(state, min, max) {
  return min + (max - min) * nextRandom(state);
}

function choose(state, values) {
  return values[Math.floor(nextRandom(state) * values.length) % values.length];
}

function weightedChoice(state, candidates) {
  const total = candidates.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
  if (total <= 0) return candidates[0]?.value ?? "idle";
  let cursor = nextRandom(state) * total;
  for (const candidate of candidates) {
    cursor -= Math.max(0, candidate.weight);
    if (cursor <= 0) return candidate.value;
  }
  return candidates.at(-1).value;
}

export function createWorldObjects() {
  return [
    { id: "lantern-coral", type: "coral", x: 420, y: 1020, radius: 92, zone: "Lantern Garden", pattern: "dots" },
    { id: "bubble-bloom", type: "bubblePlant", x: 790, y: 1120, radius: 72, zone: "Lantern Garden", pattern: "rings" },
    { id: "spiral-shell", type: "shell", x: 1110, y: 1050, radius: 58, zone: "Kelp Passage", pattern: "spiral" },
    { id: "reef-chime", type: "chime", x: 1460, y: 870, radius: 64, zone: "Kelp Passage", pattern: "stripes" },
    { id: "observation-stone", type: "perch", x: 1920, y: 720, radius: 110, zone: "Crystal Outlook", pattern: "chevrons" },
    { id: "crystal-garden", type: "crystal", x: 2220, y: 960, radius: 105, zone: "Crystal Outlook", pattern: "facets" },
    { id: "sleep-grotto", type: "grotto", x: 2100, y: 1250, radius: 150, zone: "Quiet Grotto", pattern: "horizontal" },
    { id: "arch-hideaway", type: "arch", x: 1340, y: 1230, radius: 120, zone: "Quiet Grotto", pattern: "crosshatch" },
    { id: "current-ribbon", type: "current", x: 1650, y: 420, radius: 130, zone: "Open Current", pattern: "waves" }
  ];
}

function createArms(seed) {
  const arms = [];
  let rng = seed >>> 0;
  for (let i = 0; i < 8; i += 1) {
    rng = (Math.imul(rng ^ (rng >>> 15), 2246822519) + 3266489917) >>> 0;
    arms.push({
      id: i,
      role: i < 2 ? "anchor" : "rest",
      targetRole: "rest",
      phase: ((rng >>> 8) % 1000) / 1000 * TAU,
      activity: 0.15 + (((rng >>> 18) % 1000) / 1000) * 0.15,
      targetActivity: 0.2,
      reach: 0,
      curl: 0.2,
      contact: 0,
      side: i < 4 ? -1 : 1
    });
  }
  return arms;
}

export function createInitialState(seedText = "catopuss-living-reef") {
  const seed = hashString(seedText || "catopuss-living-reef");
  const objects = createWorldObjects();
  return {
    version: 1,
    rng: seed || 1,
    time: 0,
    paused: false,
    observeMode: false,
    settings: {
      reducedMotion: false,
      highContrast: false,
      reducedGlow: false,
      quiet: false
    },
    cat: {
      x: 930,
      y: 820,
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
      targetX: 980,
      targetY: 820,
      facing: 1,
      desiredFacing: 1,
      turnFrom: 1,
      turnTo: 1,
      turnProgress: 1,
      lean: 0,
      bodyBob: 0,
      gazeX: 0,
      gazeY: 0,
      blink: 0,
      blinkTimer: 2.5,
      earTwitch: 0,
      behavior: "idle",
      behaviorTimer: 2.2,
      mood: "curious",
      targetObjectId: null,
      lastInteractionAt: -999,
      surprise: 0,
      camouflage: 0,
      glow: 0.45,
      arms: createArms(seed),
      needs: {
        energy: 0.78,
        curiosity: 0.64,
        comfort: 0.7,
        play: 0.58,
        social: 0.42,
        bond: 0.35
      },
      memory: {
        discovered: [],
        favoriteObjectId: null,
        visits: {},
        playerInteractions: 0
      }
    },
    objects,
    effects: [],
    invitation: null,
    lastSaveAt: 0
  };
}

function findObject(state, id) {
  return state.objects.find((item) => item.id === id) ?? null;
}

function nearestObject(state, predicate = () => true) {
  let best = null;
  let bestDistance = Infinity;
  for (const object of state.objects) {
    if (!predicate(object)) continue;
    const d = Math.hypot(object.x - state.cat.x, object.y - state.cat.y);
    if (d < bestDistance) {
      best = object;
      bestDistance = d;
    }
  }
  return best;
}

function randomWorldPoint(state, margin = 180) {
  return {
    x: randomRange(state, margin, WORLD.width - margin),
    y: randomRange(state, 300, WORLD.height - margin)
  };
}

function updateMood(cat) {
  const n = cat.needs;
  if (n.energy < 0.22) return "sleepy";
  if (cat.surprise > 0.25) return "cautious";
  if (n.play > 0.72 && n.energy > 0.45) return "playful";
  if (n.social > 0.68 || cat.behavior === "social") return "social";
  if (n.comfort > 0.8 && n.energy > 0.55) return "content";
  if (n.curiosity > 0.58) return "curious";
  return "calm";
}

function behaviorUtilities(state) {
  const c = state.cat;
  const n = c.needs;
  const recentInvitation = state.invitation && state.time - state.invitation.createdAt < 9;
  const atNightLikeRest = n.energy < 0.34;
  const undiscovered = state.objects.filter((o) => !c.memory.discovered.includes(o.id));
  const favorite = c.memory.favoriteObjectId ? findObject(state, c.memory.favoriteObjectId) : null;

  return [
    { value: "social", weight: recentInvitation ? 6 + n.social * 3 + n.bond * 2 : n.social * 0.35 },
    { value: "sleep", weight: atNightLikeRest ? (1 - n.energy) * 6.5 : 0.02 },
    { value: "rest", weight: (1 - n.energy) * 2.8 + (1 - n.comfort) * 1.2 },
    { value: "inspect", weight: n.curiosity * (undiscovered.length ? 3.4 : 1.4) },
    { value: "play", weight: n.play * n.energy * 3.3 },
    { value: "hide", weight: c.surprise * 4 + (1 - n.comfort) * 0.7 },
    { value: "observe", weight: state.observeMode ? 5 : n.comfort * 0.8 + (favorite ? 0.35 : 0) },
    { value: "wander", weight: 1.35 + n.curiosity * 1.2 },
    { value: "idle", weight: 0.75 + n.comfort }
  ];
}

function setTargetForBehavior(state, behavior) {
  const c = state.cat;
  c.behavior = behavior;
  c.targetObjectId = null;

  if (behavior === "social" && state.invitation) {
    c.targetX = clamp(state.invitation.x, 150, WORLD.width - 150);
    c.targetY = clamp(state.invitation.y, 250, WORLD.height - 130);
    c.behaviorTimer = randomRange(state, 3.5, 6.5);
    return;
  }

  if (behavior === "sleep" || behavior === "rest") {
    const grotto = findObject(state, "sleep-grotto");
    c.targetObjectId = grotto.id;
    c.targetX = grotto.x - 20;
    c.targetY = grotto.y - 40;
    c.behaviorTimer = behavior === "sleep" ? randomRange(state, 9, 15) : randomRange(state, 5, 9);
    return;
  }

  if (behavior === "hide") {
    const hide = nearestObject(state, (o) => o.type === "arch" || o.type === "grotto" || o.type === "coral");
    c.targetObjectId = hide?.id ?? null;
    c.targetX = hide?.x ?? c.x;
    c.targetY = hide?.y ?? c.y;
    c.behaviorTimer = randomRange(state, 4.5, 8);
    return;
  }

  if (behavior === "inspect") {
    const undiscovered = state.objects.filter((o) => !c.memory.discovered.includes(o.id));
    const target = undiscovered.length ? choose(state, undiscovered) : choose(state, state.objects);
    c.targetObjectId = target.id;
    c.targetX = target.x + randomRange(state, -35, 35);
    c.targetY = target.y - target.radius * 0.65;
    c.behaviorTimer = randomRange(state, 5, 8);
    return;
  }

  if (behavior === "play") {
    const target = choose(state, state.objects.filter((o) => ["bubblePlant", "chime", "shell", "current"].includes(o.type)));
    c.targetObjectId = target.id;
    c.targetX = target.x + randomRange(state, -45, 45);
    c.targetY = target.y - target.radius * 0.55;
    c.behaviorTimer = randomRange(state, 5.5, 9);
    return;
  }

  if (behavior === "observe") {
    const perch = findObject(state, "observation-stone");
    c.targetObjectId = perch.id;
    c.targetX = perch.x;
    c.targetY = perch.y - 85;
    c.behaviorTimer = randomRange(state, 6.5, 11);
    return;
  }

  if (behavior === "wander") {
    const point = randomWorldPoint(state);
    c.targetX = point.x;
    c.targetY = point.y;
    c.behaviorTimer = randomRange(state, 5, 9);
    return;
  }

  c.targetX = c.x + randomRange(state, -70, 70);
  c.targetY = c.y + randomRange(state, -35, 35);
  c.behaviorTimer = randomRange(state, 2.8, 5.2);
}

function planBehavior(state) {
  const choice = weightedChoice(state, behaviorUtilities(state));
  setTargetForBehavior(state, choice);
  assignArmRoles(state, true);
}

function assignArmRoles(state, force = false) {
  const c = state.cat;
  const speed = Math.hypot(c.vx, c.vy);
  const moving = speed > 20 || distance(c, { x: c.targetX, y: c.targetY }) > 90;
  const chosen = new Set();
  const setArm = (index, role, activity) => {
    const arm = c.arms[index];
    arm.targetRole = role;
    arm.targetActivity = activity;
    chosen.add(index);
  };

  if (c.behavior === "inspect") {
    const lead = c.desiredFacing < 0 ? 1 : 6;
    setArm(lead, "probe", 0.92);
    setArm((lead + (c.desiredFacing < 0 ? 1 : -1) + 8) % 8, "hold", 0.6);
  } else if (c.behavior === "play" || c.behavior === "social") {
    const lead = c.desiredFacing < 0 ? choose(state, [0, 1, 2]) : choose(state, [5, 6, 7]);
    setArm(lead, "probe", 1);
    setArm((lead + 1) % 8, "curl", 0.78);
    setArm((lead + 6) % 8, "hold", 0.7);
  } else if (c.behavior === "sleep") {
    setArm(2, "curl", 0.38);
    setArm(3, "curl", 0.35);
    setArm(4, "curl", 0.36);
    setArm(5, "curl", 0.34);
  } else if (c.behavior === "rest" || c.behavior === "observe") {
    setArm(2, "anchor", 0.42);
    setArm(5, "anchor", 0.44);
    setArm(3, "curl", 0.32);
    setArm(4, "curl", 0.34);
  } else if (c.behavior === "hide") {
    setArm(1, "hold", 0.66);
    setArm(6, "hold", 0.66);
    setArm(2, "curl", 0.52);
    setArm(5, "curl", 0.52);
  } else if (moving) {
    const pushCount = state.settings.reducedMotion ? 1 : 2;
    const candidates = c.desiredFacing < 0 ? [4, 5, 6, 7, 3, 2, 1, 0] : [3, 2, 1, 0, 4, 5, 6, 7];
    for (let i = 0; i < pushCount; i += 1) {
      const index = candidates[(Math.floor(nextRandom(state) * 4) + i * 2) % candidates.length];
      setArm(index, i === 0 ? "push" : "anchor", 0.8 - i * 0.12);
    }
    const trailing = c.desiredFacing < 0 ? [5, 6, 7] : [0, 1, 2];
    for (const index of trailing) setArm(index, "trail", 0.5 + Math.min(0.35, speed / 360));
  }

  if (c.behavior === "idle" && nextRandom(state) < 0.18) {
    setArm(choose(state, [0, 1, 6, 7]), "groom", 0.5);
  }

  for (const arm of c.arms) {
    if (!chosen.has(arm.id)) {
      arm.targetRole = moving ? "trail" : "rest";
      arm.targetActivity = moving ? 0.3 + speed / 800 : 0.18;
    }
    if (force) arm.activity = Math.min(arm.activity, arm.targetActivity);
  }
}

function updateNeeds(state, dt) {
  const c = state.cat;
  const n = c.needs;
  const moving = Math.hypot(c.vx, c.vy) > 30;
  n.energy = clamp(n.energy + (c.behavior === "sleep" ? 0.045 : c.behavior === "rest" ? 0.018 : -(moving ? 0.0085 : 0.0035)) * dt);
  n.curiosity = clamp(n.curiosity + (c.behavior === "inspect" ? -0.03 : 0.0065) * dt);
  n.comfort = clamp(n.comfort + (["rest", "sleep", "observe"].includes(c.behavior) ? 0.018 : c.behavior === "hide" ? 0.012 : -0.0028) * dt);
  n.play = clamp(n.play + (c.behavior === "play" ? -0.045 : 0.007) * dt);
  n.social = clamp(n.social + (c.behavior === "social" ? -0.045 : 0.0045) * dt);
  n.bond = clamp(n.bond + (c.behavior === "social" ? 0.0026 : 0) * dt);
}

function updateTurn(cat, dt) {
  if (cat.turnProgress < 1) {
    cat.turnProgress = clamp(cat.turnProgress + dt / 0.55);
    if (cat.turnProgress >= 0.5) cat.facing = cat.turnTo;
    return;
  }

  if (cat.desiredFacing !== cat.facing) {
    cat.turnFrom = cat.facing;
    cat.turnTo = cat.desiredFacing;
    cat.turnProgress = 0;
  }
}

function updateMovement(state, dt) {
  const c = state.cat;
  const dx = c.targetX - c.x;
  const dy = c.targetY - c.y;
  const d = Math.hypot(dx, dy);
  const dir = normalize(dx, dy);

  if (Math.abs(dx) > 35) c.desiredFacing = dx < 0 ? -1 : 1;
  updateTurn(c, dt);

  const resting = ["sleep", "rest", "observe", "idle", "hide"].includes(c.behavior) && d < 85;
  const baseSpeed = c.behavior === "social" ? 205 : c.behavior === "play" ? 190 : c.behavior === "inspect" ? 150 : 125;
  const speedLimit = state.settings.reducedMotion ? baseSpeed * 0.68 : baseSpeed;
  const desiredSpeed = resting ? 0 : Math.min(speedLimit, d * 1.55);
  const desiredVx = dir.x * desiredSpeed;
  const desiredVy = dir.y * desiredSpeed;
  const response = resting ? 4.7 : 2.8;

  c.ax = (desiredVx - c.vx) * response;
  c.ay = (desiredVy - c.vy) * response;
  c.vx += c.ax * dt;
  c.vy += c.ay * dt;

  const drag = Math.exp(-1.25 * dt);
  c.vx *= drag;
  c.vy *= drag;

  c.x = clamp(c.x + c.vx * dt, 120, WORLD.width - 120);
  c.y = clamp(c.y + c.vy * dt, 250, WORLD.height - 120);

  const speed = Math.hypot(c.vx, c.vy);
  c.lean = mix(c.lean, clamp(c.vx / 240, -1, 1), 1 - Math.exp(-5 * dt));
  c.bodyBob = Math.sin(state.time * (resting ? 1.45 : 2.25)) * (state.settings.reducedMotion ? 2 : resting ? 7 : 10 + speed * 0.018);

  const gazeTarget = state.invitation && state.time - state.invitation.createdAt < 5
    ? state.invitation
    : c.targetObjectId
      ? findObject(state, c.targetObjectId)
      : { x: c.targetX, y: c.targetY };
  const gazeDir = normalize(gazeTarget.x - c.x, gazeTarget.y - c.y);
  c.gazeX = mix(c.gazeX, gazeDir.x, 1 - Math.exp(-4.5 * dt));
  c.gazeY = mix(c.gazeY, gazeDir.y, 1 - Math.exp(-4.5 * dt));
}

function updateBlinkAndEars(state, dt) {
  const c = state.cat;
  c.blinkTimer -= dt;
  if (c.blinkTimer <= 0 && c.blink <= 0) {
    c.blink = 0.001;
    c.blinkTimer = randomRange(state, 2.3, 6.2);
    if (nextRandom(state) < 0.22) c.blinkTimer = 0.22;
  }
  if (c.blink > 0) {
    c.blink += dt * 4.8;
    if (c.blink >= 1) c.blink = 0;
  }

  if (nextRandom(state) < dt * 0.08 && c.earTwitch <= 0) c.earTwitch = 0.001;
  if (c.earTwitch > 0) {
    c.earTwitch += dt * 2.9;
    if (c.earTwitch >= 1) c.earTwitch = 0;
  }
}

function updateArms(state, dt) {
  const c = state.cat;
  if (nextRandom(state) < dt * 0.28) assignArmRoles(state);

  for (const arm of c.arms) {
    arm.activity = mix(arm.activity, clamp(arm.targetActivity), 1 - Math.exp(-2.8 * dt));
    if (arm.role !== arm.targetRole && Math.abs(arm.activity - arm.targetActivity) < 0.12) arm.role = arm.targetRole;

    const roleSpeed = arm.role === "probe" ? 1.4 : arm.role === "push" ? 1.75 : arm.role === "groom" ? 1.15 : 0.75;
    arm.phase = (arm.phase + dt * roleSpeed * (0.7 + arm.activity)) % TAU;

    const roleReach = {
      rest: 0.05,
      trail: 0.28,
      probe: 0.82,
      anchor: 0.42,
      push: 0.62,
      curl: 0.12,
      hold: 0.55,
      groom: 0.48
    }[arm.role];
    const roleCurl = {
      rest: 0.24,
      trail: 0.12,
      probe: 0.08,
      anchor: 0.14,
      push: 0.1,
      curl: 0.86,
      hold: 0.22,
      groom: 0.58
    }[arm.role];
    const roleContact = ["anchor", "push", "hold"].includes(arm.role) ? 1 : 0;

    arm.reach = mix(arm.reach, roleReach, 1 - Math.exp(-3 * dt));
    arm.curl = mix(arm.curl, roleCurl, 1 - Math.exp(-2.5 * dt));
    arm.contact = mix(arm.contact, roleContact, 1 - Math.exp(-4 * dt));
  }
}

function processObjectArrival(state) {
  const c = state.cat;
  if (!c.targetObjectId) return;
  const object = findObject(state, c.targetObjectId);
  if (!object) return;
  const d = distance(c, object);
  if (d > object.radius + 75) return;

  if (!c.memory.discovered.includes(object.id)) {
    c.memory.discovered.push(object.id);
    state.effects.push({ type: "discovery", x: object.x, y: object.y - object.radius, life: 1.8, label: object.zone });
  }

  c.memory.visits[object.id] = (c.memory.visits[object.id] ?? 0) + 1;
  const currentFavorite = c.memory.favoriteObjectId;
  if (!currentFavorite || (c.memory.visits[object.id] ?? 0) > (c.memory.visits[currentFavorite] ?? 0)) {
    c.memory.favoriteObjectId = object.id;
  }

  if (object.type === "bubblePlant" && c.behavior === "play") {
    spawnBubbles(state, object.x, object.y - 40, 9);
    c.needs.play = clamp(c.needs.play - 0.14);
  }
  if (object.type === "chime" && c.behavior === "play") {
    state.effects.push({ type: "ring", x: object.x, y: object.y, life: 1.4 });
    c.needs.play = clamp(c.needs.play - 0.1);
  }
  if (object.type === "grotto" && ["sleep", "rest"].includes(c.behavior)) {
    c.camouflage = mix(c.camouflage, 0.45, 0.08);
  }
}

function spawnBubbles(state, x, y, count = 7) {
  for (let i = 0; i < count; i += 1) {
    state.effects.push({
      type: "bubble",
      x: x + randomRange(state, -40, 40),
      y: y + randomRange(state, -20, 30),
      vx: randomRange(state, -15, 15),
      vy: randomRange(state, -72, -38),
      radius: randomRange(state, 5, 15),
      life: randomRange(state, 1.8, 3.3)
    });
  }
}

function updateEffects(state, dt) {
  for (const effect of state.effects) {
    effect.life -= dt;
    if (effect.type === "bubble") {
      effect.x += effect.vx * dt;
      effect.y += effect.vy * dt;
      effect.vx += Math.sin(state.time * 2 + effect.radius) * 2.2 * dt;
    }
  }
  state.effects = state.effects.filter((effect) => effect.life > 0);
}

function updateBehavior(state, dt) {
  const c = state.cat;
  c.behaviorTimer -= dt;
  c.surprise = Math.max(0, c.surprise - dt * 0.22);
  const camouflageTarget = c.behavior === "hide" || c.behavior === "sleep" ? 0.52 : 0;
  c.camouflage = mix(c.camouflage, camouflageTarget, 1 - Math.exp(-1.4 * dt));
  const glowTarget = c.behavior === "sleep" ? 0.18 : c.mood === "playful" ? 0.74 : 0.43;
  c.glow = mix(c.glow, glowTarget, 1 - Math.exp(-1.8 * dt));

  if (state.invitation && state.time - state.invitation.createdAt > 10) state.invitation = null;
  if (c.behaviorTimer <= 0) planBehavior(state);
  processObjectArrival(state);
  c.mood = updateMood(c);
}

export function stepSimulation(state, dt, input = null) {
  if (!Number.isFinite(dt) || dt <= 0) return state;
  const cappedDt = Math.min(dt, 0.05);
  if (state.paused) return state;

  state.time += cappedDt;
  updateNeeds(state, cappedDt);
  updateBehavior(state, cappedDt);
  updateMovement(state, cappedDt);
  updateBlinkAndEars(state, cappedDt);
  updateArms(state, cappedDt);
  updateEffects(state, cappedDt);

  if (input?.pointer) {
    const dx = input.pointer.x - state.cat.x;
    const dy = input.pointer.y - state.cat.y;
    const dir = normalize(dx, dy);
    state.cat.gazeX = mix(state.cat.gazeX, dir.x, 0.08);
    state.cat.gazeY = mix(state.cat.gazeY, dir.y, 0.08);
  }

  return state;
}

export function applyPlayerAction(state, action, payload = {}) {
  const c = state.cat;
  if (action === "invite") {
    const x = clamp(payload.x ?? c.x + c.facing * 220, 120, WORLD.width - 120);
    const y = clamp(payload.y ?? c.y, 250, WORLD.height - 120);
    state.invitation = { x, y, createdAt: state.time, kind: "invite" };
    c.needs.social = clamp(c.needs.social + 0.18);
    c.memory.playerInteractions += 1;
    c.needs.bond = clamp(c.needs.bond + 0.006);
    setTargetForBehavior(state, "social");
    state.effects.push({ type: "invitation", x, y, life: 1.9 });
    return "Catopuss noticed your invitation.";
  }

  if (action === "bubbles") {
    const x = payload.x ?? c.x + c.facing * 130;
    const y = payload.y ?? c.y + 30;
    spawnBubbles(state, x, y, 12);
    c.needs.play = clamp(c.needs.play + 0.16);
    c.needs.curiosity = clamp(c.needs.curiosity + 0.08);
    state.invitation = { x, y, createdAt: state.time, kind: "bubbles" };
    setTargetForBehavior(state, "play");
    return "A bubble bloom opened in the reef.";
  }

  if (action === "chime") {
    const target = findObject(state, "reef-chime");
    state.effects.push({ type: "ring", x: target.x, y: target.y, life: 2 });
    state.invitation = { x: target.x, y: target.y, createdAt: state.time, kind: "chime" };
    c.needs.curiosity = clamp(c.needs.curiosity + 0.1);
    setTargetForBehavior(state, "inspect");
    c.targetObjectId = target.id;
    c.targetX = target.x;
    c.targetY = target.y - 70;
    return "The reef chime carried through the water.";
  }

  if (action === "observe") {
    state.observeMode = !state.observeMode;
    if (state.observeMode) setTargetForBehavior(state, "observe");
    return state.observeMode ? "Observation mode enabled." : "Observation mode disabled.";
  }

  if (action === "rest") {
    c.needs.energy = clamp(c.needs.energy - 0.1);
    setTargetForBehavior(state, "rest");
    return "Catopuss is considering a quiet resting place.";
  }

  if (action === "surprise") {
    c.surprise = 1;
    c.behavior = "surprised";
    c.behaviorTimer = 2.2;
    assignArmRoles(state, true);
    return "Catopuss startled, then began to settle.";
  }

  return "";
}

export function worldPointFromScreen(screenX, screenY, camera, viewport) {
  return {
    x: (screenX - viewport.width / 2) / camera.zoom + camera.x,
    y: (screenY - viewport.height / 2) / camera.zoom + camera.y
  };
}

export function snapshotState(state) {
  return {
    version: state.version,
    savedAt: Date.now(),
    rng: state.rng,
    time: state.time,
    observeMode: state.observeMode,
    settings: { ...state.settings },
    cat: {
      x: state.cat.x,
      y: state.cat.y,
      facing: state.cat.facing,
      behavior: state.cat.behavior,
      mood: state.cat.mood,
      needs: { ...state.cat.needs },
      memory: {
        discovered: [...state.cat.memory.discovered],
        favoriteObjectId: state.cat.memory.favoriteObjectId,
        visits: { ...state.cat.memory.visits },
        playerInteractions: state.cat.memory.playerInteractions
      }
    }
  };
}

export function restoreState(saved, seedText = "catopuss-living-reef") {
  const fresh = createInitialState(seedText);
  if (!saved || saved.version !== 1 || !saved.cat) return fresh;
  const c = fresh.cat;
  c.x = Number.isFinite(saved.cat.x) ? clamp(saved.cat.x, 120, WORLD.width - 120) : c.x;
  c.y = Number.isFinite(saved.cat.y) ? clamp(saved.cat.y, 250, WORLD.height - 120) : c.y;
  c.targetX = c.x;
  c.targetY = c.y;
  c.facing = saved.cat.facing === -1 ? -1 : 1;
  c.desiredFacing = c.facing;
  c.turnFrom = c.facing;
  c.turnTo = c.facing;
  c.turnProgress = 1;
  c.needs = { ...c.needs, ...(saved.cat.needs ?? {}) };
  for (const key of Object.keys(c.needs)) c.needs[key] = clamp(Number(c.needs[key]) || 0);
  c.memory = {
    discovered: Array.isArray(saved.cat.memory?.discovered) ? saved.cat.memory.discovered.filter((id) => fresh.objects.some((o) => o.id === id)) : [],
    favoriteObjectId: fresh.objects.some((o) => o.id === saved.cat.memory?.favoriteObjectId) ? saved.cat.memory.favoriteObjectId : null,
    visits: typeof saved.cat.memory?.visits === "object" && saved.cat.memory.visits ? { ...saved.cat.memory.visits } : {},
    playerInteractions: Number(saved.cat.memory?.playerInteractions) || 0
  };
  fresh.settings = { ...fresh.settings, ...(saved.settings ?? {}) };
  fresh.observeMode = Boolean(saved.observeMode);
  fresh.rng = Number.isInteger(saved.rng) ? saved.rng >>> 0 : fresh.rng;
  fresh.time = Number.isFinite(saved.time) ? Math.max(0, saved.time) : 0;
  setTargetForBehavior(fresh, fresh.observeMode ? "observe" : "idle");
  return fresh;
}

export function getStatus(state) {
  return {
    mood: MOOD_LABELS[state.cat.mood] ?? "Calm",
    behavior: BEHAVIOR_LABELS[state.cat.behavior] ?? "Living in the reef",
    needs: { ...state.cat.needs },
    discoveries: state.cat.memory.discovered.length,
    totalObjects: state.objects.length,
    favoriteObjectId: state.cat.memory.favoriteObjectId
  };
}

export const internal = Object.freeze({ clamp, smoothstep, ARM_ROLES, length });
