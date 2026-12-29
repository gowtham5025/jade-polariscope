const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const levelEl = document.getElementById("level-value");
const scoreEl = document.getElementById("score-value");
const streakEl = document.getElementById("streak-value");
const integrityEl = document.getElementById("integrity-value");
const pauseBtn = document.getElementById("pause-btn");
const muteBtn = document.getElementById("mute-btn");
const btnLeft = document.getElementById("btn-left");
const btnJump = document.getElementById("btn-jump");
const btnRight = document.getElementById("btn-right");

const overlayEl = document.getElementById("overlay");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayDescEl = document.getElementById("overlay-desc");
const primaryBtn = document.getElementById("primary-btn");
const secondaryBtn = document.getElementById("secondary-btn");
const titleBtn = document.getElementById("title-btn");
const levelGridEl = document.getElementById("level-select-grid");

const STATES = {
  TITLE: "title",
  LEVEL_SELECT: "levelSelect",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETE: "levelComplete",
  GAME_OVER: "gameOver",
};

const SAVE_KEY = "jade-polariscope-save";

function loadProgress() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { unlockedLevel: 1, muted: false };
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { unlockedLevel: 1, muted: false };
  }
}

function saveProgress() {
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ unlockedLevel: state.unlockedLevel, muted: state.muted })
    );
  } catch {
    // Continue without errors if localStorage is unavailable
  }
}

let audioCtx = null;

function playTone(freq, duration = 0.12, type = "sine", gainVal = 0.08) {
  if (state.muted) return;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

const LEVELS = [
  {
    name: "Courtyard Gate",
    spawn: { x: 0.12, y: 0.85 },
    platforms: [
      { x: 0.25, y: 0.74, w: 0.22 },
      { x: 0.56, y: 0.62, w: 0.22 },
    ],
    bridges: [{ x: 0.42, y: 0.68, w: 0.16 }],
    nodes: [
      { x: 0.36, y: 0.65 },
      { x: 0.67, y: 0.53 },
    ],
    goal: { x: 0.86, y: 0.84 },
  },
  {
    name: "Lotus Crossing",
    spawn: { x: 0.1, y: 0.85 },
    platforms: [
      { x: 0.18, y: 0.72, w: 0.16 },
      { x: 0.68, y: 0.56, w: 0.2 },
    ],
    bridges: [
      { x: 0.38, y: 0.64, w: 0.14 },
      { x: 0.54, y: 0.58, w: 0.12 },
    ],
    nodes: [
      { x: 0.26, y: 0.63 },
      { x: 0.45, y: 0.55 },
      { x: 0.78, y: 0.47 },
    ],
    goal: { x: 0.88, y: 0.47 },
  },
  {
    name: "Jade Steps",
    spawn: { x: 0.1, y: 0.85 },
    platforms: [
      { x: 0.2, y: 0.75, w: 0.14 },
      { x: 0.42, y: 0.61, w: 0.14 },
      { x: 0.64, y: 0.47, w: 0.16 },
    ],
    bridges: [{ x: 0.32, y: 0.68, w: 0.12 }],
    nodes: [
      { x: 0.27, y: 0.66 },
      { x: 0.49, y: 0.52 },
      { x: 0.72, y: 0.38 },
    ],
    goal: { x: 0.88, y: 0.84 },
  },
  {
    name: "Twin Bridges",
    spawn: { x: 0.5, y: 0.85 },
    platforms: [
      { x: 0.08, y: 0.62, w: 0.18 },
      { x: 0.74, y: 0.62, w: 0.18 },
      { x: 0.4, y: 0.44, w: 0.2 },
    ],
    bridges: [
      { x: 0.26, y: 0.54, w: 0.14 },
      { x: 0.6, y: 0.54, w: 0.14 },
    ],
    nodes: [
      { x: 0.17, y: 0.53 },
      { x: 0.83, y: 0.53 },
      { x: 0.5, y: 0.35 },
    ],
    goal: { x: 0.5, y: 0.35 },
  },
  {
    name: "Imperial Crown",
    spawn: { x: 0.1, y: 0.85 },
    platforms: [
      { x: 0.16, y: 0.73, w: 0.14 },
      { x: 0.7, y: 0.73, w: 0.14 },
      { x: 0.42, y: 0.42, w: 0.16 },
    ],
    bridges: [
      { x: 0.31, y: 0.58, w: 0.13 },
      { x: 0.56, y: 0.58, w: 0.13 },
    ],
    nodes: [
      { x: 0.23, y: 0.64 },
      { x: 0.37, y: 0.49 },
      { x: 0.63, y: 0.49 },
      { x: 0.77, y: 0.64 },
    ],
    goal: { x: 0.5, y: 0.33 },
  },
];

const state = {
  screen: STATES.TITLE,
  unlockedLevel: 1,
  muted: false,
  width: 0,
  height: 0,
  dpr: 1,
  lensAngle: 0,
  targetAngle: 0,
  level: 1,
  nodes: [],
  goal: { x: 0, y: 0 },
  score: 0,
  streak: 1,
  integrity: 3,
  spawnTimer: 0,
  spawnInterval: 1.7,
  waves: [],
  particles: [],
  checkpoint: { x: 0, y: 0 },
  resetNotice: { text: "", timer: 0 },
  wind: {
    timer: 0,
    phase: "calm", // "calm" | "warning" | "gust"
    dir: 1,
  },
  token: {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    homeX: 0,
    homeY: 0,
    collected: false,
  },
  counterweight: {
    active: false,
    x: 0,
    y: 0,
    w: 0,
    timer: 0,
    phase: "resting", // "resting" | "warning" | "repositioned" | "returning"
  },
  player: {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 16,
    onGround: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    facing: 1,
  },
  keys: new Set(),
  lastTime: 0,
};

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = Math.max(300, Math.floor(rect.width));
  state.height = Math.max(260, Math.floor(rect.height));
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  if (state.nodes.length > 0) {
    const lvl = getLevelData();
    state.nodes.forEach((n, idx) => {
      n.x = lvl.nodes[idx].x * state.width;
      n.y = lvl.nodes[idx].y * state.height;
    });
    state.goal.x = lvl.goal.x * state.width;
    state.goal.y = lvl.goal.y * state.height;
  }
}

function normalizeAngle(angle) {
  let a = angle % Math.PI;
  if (a < 0) a += Math.PI;
  return a;
}

function angleDiff(a, b) {
  const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(diff, Math.PI - diff);
}

function getLevelData() {
  return LEVELS[Math.min(state.level - 1, LEVELS.length - 1)];
}

function updateHud() {
  const lvl = getLevelData();
  levelEl.textContent = `${state.level}: ${lvl.name}`;
  scoreEl.textContent = String(state.score);
  streakEl.textContent = `x${state.streak}`;
  integrityEl.textContent = String(state.integrity);
  pauseBtn.disabled = state.screen !== STATES.PLAYING && state.screen !== STATES.PAUSED;
  pauseBtn.textContent = state.screen === STATES.PAUSED ? "Resume" : "Pause";
}

function resetRun(level = 1, keepScore = false) {
  state.level = Math.max(1, Math.min(LEVELS.length, level));
  if (!keepScore) {
    state.score = 0;
    state.streak = 1;
    state.integrity = 3;
  }
  state.spawnTimer = 0.6;
  state.spawnInterval = Math.max(0.8, 1.8 - (state.level - 1) * 0.16);
  state.waves = [];
  state.particles = [];

  const lvl = getLevelData();
  state.nodes = lvl.nodes.map((n) => ({
    x: n.x * state.width,
    y: n.y * state.height,
    collected: false,
  }));
  state.goal = {
    x: lvl.goal.x * state.width,
    y: lvl.goal.y * state.height,
  };

  state.player.x = lvl.spawn.x * state.width;
  state.player.y = lvl.spawn.y * state.height - state.player.radius;
  state.checkpoint = { x: state.player.x, y: state.player.y };
  state.resetNotice = { text: "", timer: 0 };
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.onGround = false;
  state.player.coyoteTimer = 0;
  state.player.jumpBuffer = 0;

  state.wind.timer = 0;
  state.wind.phase = "calm";
  state.wind.dir = 1;
  state.token.active = state.level === 2;
  state.token.homeX = 0.26 * state.width;
  state.token.homeY = 0.68 * state.height;
  state.token.x = state.token.homeX;
  state.token.y = state.token.homeY;
  state.token.vx = 0;
  state.token.vy = 0;
  state.token.collected = false;

  state.counterweight.active = state.level === 3;
  state.counterweight.x = 0.54 * state.width;
  state.counterweight.y = 0.55 * state.height;
  state.counterweight.w = 0.12 * state.width;
  state.counterweight.timer = 0;
  state.counterweight.phase = "resting";
}

function setState(nextScreen) {
  state.screen = nextScreen;
  state.keys.clear();

  if (nextScreen === STATES.PLAYING) {
    overlayEl.classList.add("hidden");
    updateHud();
    return;
  }

  overlayEl.classList.remove("hidden");
  secondaryBtn.classList.add("hidden");
  titleBtn.classList.add("hidden");
  levelGridEl.classList.add("hidden");

  if (nextScreen === STATES.TITLE) {
    overlayTitleEl.textContent = "Jade Polariscope";
    overlayDescEl.textContent =
      "Rotate the jade polarizing lens to match incoming light waves before they reach the core.";
    primaryBtn.textContent = "Start Calibration";
    primaryBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.PLAYING);
    };
    secondaryBtn.textContent = "Level Select";
    secondaryBtn.classList.remove("hidden");
    secondaryBtn.onclick = () => setState(STATES.LEVEL_SELECT);
  } else if (nextScreen === STATES.LEVEL_SELECT) {
    overlayTitleEl.textContent = "Select Level";
    overlayDescEl.textContent = "Complete levels in order to unlock the next terrace.";
    levelGridEl.innerHTML = "";
    levelGridEl.classList.remove("hidden");
    LEVELS.forEach((lvl, idx) => {
      const num = idx + 1;
      const unlocked = num <= state.unlockedLevel;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-btn";
      btn.disabled = !unlocked;
      btn.innerHTML = `<span>${num}. ${lvl.name}</span><span>${unlocked ? "Play" : "Locked"}</span>`;
      btn.onclick = () => {
        resetRun(num, false);
        setState(STATES.PLAYING);
      };
      levelGridEl.appendChild(btn);
    });
    primaryBtn.textContent = "Back to Title";
    primaryBtn.onclick = () => setState(STATES.TITLE);
    secondaryBtn.textContent = "Reset Progress";
    secondaryBtn.classList.remove("hidden");
    secondaryBtn.onclick = () => {
      state.unlockedLevel = 1;
      saveProgress();
      setState(STATES.LEVEL_SELECT);
    };
  } else if (nextScreen === STATES.PAUSED) {
    const remaining = state.nodes.filter((n) => !n.collected).length;
    overlayTitleEl.textContent = "Calibration Paused";
    overlayDescEl.textContent = `Level ${state.level} (${getLevelData().name}) — ${remaining} nodes remaining.`;
    primaryBtn.textContent = "Resume";
    primaryBtn.onclick = () => setState(STATES.PLAYING);

    secondaryBtn.textContent = "Restart";
    secondaryBtn.classList.remove("hidden");
    secondaryBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.PLAYING);
    };

    titleBtn.classList.remove("hidden");
    titleBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.TITLE);
    };
  } else if (nextScreen === STATES.LEVEL_COMPLETE) {
    if (state.level >= state.unlockedLevel && state.level < LEVELS.length) {
      state.unlockedLevel = state.level + 1;
      saveProgress();
    }
    const isFinal = state.level >= LEVELS.length;
    overlayTitleEl.textContent = isFinal ? "All 5 Levels Complete!" : `Level ${state.level} Complete`;
    overlayDescEl.textContent = isFinal
      ? `Imperial Terrace mastered! Final Score: ${state.score}.`
      : `Score: ${state.score}. Ready for Level ${state.level + 1}: ${LEVELS[state.level].name}?`;
    primaryBtn.textContent = isFinal ? "Play Again" : "Next Level";
    primaryBtn.onclick = () => {
      resetRun(isFinal ? 1 : state.level + 1, !isFinal);
      setState(STATES.PLAYING);
    };

    secondaryBtn.textContent = "Restart";
    secondaryBtn.classList.remove("hidden");
    secondaryBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.PLAYING);
    };

    titleBtn.classList.remove("hidden");
    titleBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.TITLE);
    };
  } else if (nextScreen === STATES.GAME_OVER) {
    overlayTitleEl.textContent = "Calibration Lost";
    overlayDescEl.textContent = `Final Score: ${state.score} (Reached Level ${state.level}).`;
    primaryBtn.textContent = "Restart";
    primaryBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.PLAYING);
    };

    titleBtn.classList.remove("hidden");
    titleBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.TITLE);
    };
  }

  updateHud();
}

function spawnWave() {
  const cx = state.width / 2;
  const cy = state.height / 2;
  const spawnRadius = Math.hypot(cx, cy) + 24;
  const approachAngle = Math.random() * Math.PI * 2;
  const polarization = Math.random() * Math.PI;
  const speed = 105 + (state.level - 1) * 22 + Math.min(90, state.score * 0.25);

  state.waves.push({
    x: cx + Math.cos(approachAngle) * spawnRadius,
    y: cy + Math.sin(approachAngle) * spawnRadius,
    vx: -Math.cos(approachAngle) * speed,
    vy: -Math.sin(approachAngle) * speed,
    polarization,
    radius: 13,
    hue: 158 + (Math.random() * 28 - 14),
  });
}

function emitBurst(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const spd = 45 + Math.random() * 110;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      color,
    });
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const moveLeft = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
  const moveRight = state.keys.has("ArrowRight") || state.keys.has("KeyD");
  const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

  const accel = 1800;
  const maxSpeed = 290;
  const friction = 14;

  if (dir !== 0) {
    p.vx += dir * accel * dt;
    p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
    p.facing = dir;
  } else {
    p.vx -= p.vx * Math.min(1, friction * dt);
    if (Math.abs(p.vx) < 4) p.vx = 0;
  }

  p.coyoteTimer = p.onGround ? 0.12 : Math.max(0, p.coyoteTimer - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
    p.vy = -520;
    p.onGround = false;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    playTone(330, 0.1, "sine", 0.06);
  }

  p.vy += 1350 * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Prevent leaving the play area
  const minX = p.radius + 6;
  const maxX = state.width - p.radius - 6;
  if (p.x < minX) {
    p.x = minX;
    p.vx = 0;
  } else if (p.x > maxX) {
    p.x = maxX;
    p.vx = 0;
  }

  // Solid ground collision
  const groundY = state.height - 28;
  p.onGround = false;
  if (p.y + p.radius >= groundY) {
    p.y = groundY - p.radius;
    p.vy = 0;
    p.onGround = true;
  }

  // Reusable platform & bridge tile top collision
  const lvl = getLevelData();
  const surfaces = [...lvl.platforms, ...lvl.bridges];
  for (const s of surfaces) {
    const sx = s.x * state.width;
    const sy = s.y * state.height;
    const sw = s.w * state.width;
    if (p.vy >= 0 && p.x + p.radius * 0.6 > sx && p.x - p.radius * 0.6 < sx + sw) {
      const prevBottom = p.y + p.radius - p.vy * dt;
      if (prevBottom <= sy + 6 && p.y + p.radius >= sy) {
        p.y = sy - p.radius;
        p.vy = 0;
        p.onGround = true;
      }
    }
  }

  // Collect polariscope nodes
  for (const n of state.nodes) {
    if (!n.collected && Math.hypot(p.x - n.x, p.y - n.y) <= p.radius + 14) {
      n.collected = true;
      state.score += 25;
      state.checkpoint = { x: p.x, y: p.y };
      emitBurst(n.x, n.y, "#4ce0b3", 12);
      playTone(587.33, 0.16, "triangle", 0.08);
      updateHud();
    }
  }

  // Reach goal once all nodes are collected
  const allCollected = state.nodes.every((n) => n.collected);
  if (allCollected && Math.hypot(p.x - state.goal.x, p.y - state.goal.y) <= p.radius + 18) {
    emitBurst(state.goal.x, state.goal.y, "#ffd166", 18);
    playTone(523.25, 0.14, "sine", 0.08);
    setTimeout(() => playTone(659.25, 0.14, "sine", 0.08), 90);
    setTimeout(() => playTone(783.99, 0.22, "sine", 0.09), 180);
    setState(STATES.LEVEL_COMPLETE);
  }
}

function updateWindAndToken(dt) {
  if (state.level !== 2 && state.level !== 5) return;

  const w = state.wind;
  w.timer += dt;
  if (w.phase === "calm" && w.timer >= 3.5) {
    w.phase = "warning";
    w.timer = 0;
  } else if (w.phase === "warning" && w.timer >= 1.5) {
    w.phase = "gust";
    w.timer = 0;
  } else if (w.phase === "gust" && w.timer >= 2.0) {
    w.phase = "calm";
    w.timer = 0;
  }

  if (w.phase === "gust") {
    state.player.vx += w.dir * 220 * dt;
  }

  const t = state.token;
  if (!t.active || t.collected) return;

  if (w.phase === "gust") {
    t.vx += w.dir * 160 * dt;
  } else {
    t.vx -= t.vx * Math.min(1, 6 * dt);
  }
  t.vy += 420 * dt;
  t.x += t.vx * dt;
  t.y += t.vy * dt;

  // Recoverable if it moves off a ledge or hits the ground
  const groundY = state.height - 28;
  if (t.y >= groundY - 10 || t.x < 24 || t.x > state.width - 24) {
    t.x = t.homeX;
    t.y = t.homeY;
    t.vx = 0;
    t.vy = 0;
    emitBurst(t.x, t.y, "#ffd166", 6);
  }

  if (Math.hypot(state.player.x - t.x, state.player.y - t.y) <= state.player.radius + 14) {
    t.collected = true;
    state.score += 30;
    emitBurst(t.x, t.y, "#ffd166", 12);
    updateHud();
  }
}

function updateCounterweight(dt) {
  if (state.level !== 3 || !state.counterweight.active) return;
  const cw = state.counterweight;
  cw.timer += dt;

  const topY = 0.52 * state.height;
  const lowY = 0.68 * state.height;

  if (cw.phase === "resting" && cw.timer >= 3.0) {
    cw.phase = "warning";
    cw.timer = 0;
  } else if (cw.phase === "warning" && cw.timer >= 1.5) {
    cw.phase = "repositioned";
    cw.timer = 0;
  } else if (cw.phase === "repositioned" && cw.timer >= 2.5) {
    cw.phase = "returning";
    cw.timer = 0;
  } else if (cw.phase === "returning" && cw.timer >= 1.5) {
    cw.phase = "resting";
    cw.timer = 0;
  }

  const targetY = cw.phase === "repositioned" ? lowY : topY;
  cw.y += (targetY - cw.y) * Math.min(1, dt * 4);
}

function update(dt) {
  if (state.screen !== STATES.PLAYING) return;

  updatePlayer(dt);
  updateWindAndToken(dt);
  updateCounterweight(dt);
  state.lensAngle += (state.targetAngle - state.lensAngle) * Math.min(1, dt * 16);

  state.spawnTimer -= dt;
  if (state.level > 1 && state.spawnTimer <= 0) {
    spawnWave();
    state.spawnTimer = state.spawnInterval;
  }

  const cx = state.width / 2;
  const cy = state.height / 2;
  const ringRadius = Math.min(state.width, state.height) * 0.16;
  const tolerance = 0.34;

  for (let i = state.waves.length - 1; i >= 0; i -= 1) {
    const w = state.waves[i];
    w.x += w.vx * dt;
    w.y += w.vy * dt;

    const dist = Math.hypot(w.x - cx, w.y - cy);
    if (dist <= ringRadius) {
      const diff = angleDiff(state.lensAngle, w.polarization);
      if (diff <= tolerance) {
        state.score += 10 * state.streak;
        state.streak = Math.min(8, state.streak + 1);
        emitBurst(w.x, w.y, "#4ce0b3", 12);
        state.waves.splice(i, 1);
      } else {
        state.integrity -= 1;
        state.streak = 1;
        emitBurst(w.x, w.y, "#ff6b6b", 14);
        state.waves.splice(i, 1);

        // Fair reset to latest checkpoint with short explanation & hint
        state.player.x = state.checkpoint.x;
        state.player.y = state.checkpoint.y;
        state.player.vx = 0;
        state.player.vy = 0;
        state.resetNotice = {
          text: "Misaligned wave! Reset to checkpoint — Hint: Match the gold line angle.",
          timer: 3.0,
        };
        playTone(196, 0.18, "triangle", 0.07);

        if (state.integrity <= 0) {
          updateHud();
          setState(STATES.GAME_OVER);
          return;
        }
      }
      updateHud();
    }
  }

  if (state.resetNotice.timer > 0) {
    state.resetNotice.timer = Math.max(0, state.resetNotice.timer - dt);
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }
}

function drawTerraceGarden(cx, cy, ringRadius, time) {
  const { width, height } = state;

  // Warm stone terrace base
  const stoneGrad = ctx.createRadialGradient(cx, cy, ringRadius * 0.6, cx, cy, Math.max(width, height) * 0.75);
  stoneGrad.addColorStop(0, "#242b28");
  stoneGrad.addColorStop(0.55, "#1b211e");
  stoneGrad.addColorStop(1, "#121715");
  ctx.fillStyle = stoneGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm stone tile grid
  const tileSize = 56;
  ctx.strokeStyle = "rgba(214, 198, 165, 0.06)";
  ctx.lineWidth = 1;
  for (let x = (width % tileSize) / 2; x < width; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = (height % tileSize) / 2; y < height; y += tileSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Jade reflecting pond around the central pavilion
  const pondRadius = ringRadius * 2.15;
  const pondGrad = ctx.createRadialGradient(cx, cy, ringRadius * 0.9, cx, cy, pondRadius);
  pondGrad.addColorStop(0, "rgba(22, 92, 74, 0.55)");
  pondGrad.addColorStop(1, "rgba(13, 56, 45, 0.35)");
  ctx.fillStyle = pondGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, pondRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(214, 198, 165, 0.28)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, pondRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Gentle water ripple
  const rippleR = ringRadius + ((time * 18) % (pondRadius - ringRadius));
  const rippleAlpha = 1 - (rippleR - ringRadius) / (pondRadius - ringRadius);
  ctx.strokeStyle = `rgba(116, 235, 196, ${rippleAlpha * 0.16})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
  ctx.stroke();

  // Transparent jade bridge tiles on cardinal axes
  const tileW = 26;
  const tileL = 18;
  const bridgeSteps = [ringRadius * 1.32, ringRadius * 1.68, ringRadius * 2.02];
  for (let dir = 0; dir < 4; dir += 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((Math.PI / 2) * dir);
    for (const dist of bridgeSteps) {
      ctx.fillStyle = "rgba(116, 235, 196, 0.16)";
      ctx.strokeStyle = "rgba(214, 198, 165, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(dist - tileL / 2, -tileW / 2, tileL, tileW, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Swaying corner & pond-edge plants
  if (state.level >= 4) {
    // Imperial Moon Gate arch behind the central polariscope
    ctx.save();
    ctx.strokeStyle = "rgba(255, 209, 102, 0.22)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius * 1.45, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();

    // Drifting jade-gold firefly motes
    for (let m = 0; m < 8; m += 1) {
      const mx = cx + Math.cos(time * 0.7 + m * 1.1) * (ringRadius * 1.8);
      const my = cy + Math.sin(time * 0.9 + m * 1.7) * (ringRadius * 1.2);
      ctx.fillStyle = m % 2 === 0 ? "rgba(76, 224, 179, 0.45)" : "rgba(255, 209, 102, 0.45)";
      ctx.beginPath();
      ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const sway = Math.sin(time * 1.6) * 0.08;
  const plantSpots = [
    [36, 36],
    [width - 36, 36],
    [36, height - 36],
    [width - 36, height - 36],
  ];
  for (const [px, py] of plantSpots) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(sway);
    // Stone planter
    ctx.fillStyle = "#3a352d";
    ctx.strokeStyle = "rgba(214, 198, 165, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Botanical leaves
    for (let l = 0; l < 5; l += 1) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * l) / 5 + sway * 0.5);
      ctx.fillStyle = l % 2 === 0 ? "#2f8f6b" : "#44b386";
      ctx.beginPath();
      ctx.ellipse(10, 0, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawLevelElements(time) {
  const lvl = getLevelData();

  // Warm stone platforms
  for (const pl of lvl.platforms) {
    const x = pl.x * state.width;
    const y = pl.y * state.height;
    const w = pl.w * state.width;
    ctx.fillStyle = "#3a352d";
    ctx.strokeStyle = "rgba(214, 198, 165, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 14, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Transparent jade bridge tiles
  for (const br of lvl.bridges) {
    const x = br.x * state.width;
    const y = br.y * state.height;
    const w = br.w * state.width;
    ctx.fillStyle = "rgba(116, 235, 196, 0.22)";
    ctx.strokeStyle = "rgba(76, 224, 179, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 12, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Polariscope nodes
  for (const n of state.nodes) {
    if (n.collected) continue;
    const pulse = 1 + Math.sin(time * 4) * 0.12;
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "rgba(76, 224, 179, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4ce0b3";
    ctx.strokeStyle = "#f4fffb";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Goal portal
  const unlocked = state.nodes.every((n) => n.collected);
  ctx.save();
  ctx.translate(state.goal.x, state.goal.y);
  ctx.fillStyle = unlocked ? "rgba(255, 209, 102, 0.28)" : "rgba(143, 184, 170, 0.12)";
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unlocked ? "#ffd166" : "rgba(143, 184, 170, 0.45)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer() {
  const p = state.player;
  const groundY = state.height - 28;

  // Solid terrace ground strip
  ctx.fillStyle = "#2b302c";
  ctx.fillRect(0, groundY, state.width, 28);
  ctx.strokeStyle = "rgba(214, 198, 165, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(state.width, groundY);
  ctx.stroke();

  // Friendly jade-cloaked character
  ctx.save();
  ctx.translate(p.x, p.y);

  // Soft shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, groundY - p.y, p.radius * 0.85, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = "#4ce0b3";
  ctx.strokeStyle = "#f4fffb";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Friendly eyes
  const eyeOffsetX = p.facing * 4;
  ctx.fillStyle = "#071311";
  ctx.beginPath();
  ctx.arc(eyeOffsetX - 3.5, -2, 2.2, 0, Math.PI * 2);
  ctx.arc(eyeOffsetX + 3.5, -2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function draw() {
  const { width, height } = state;
  const cx = width / 2;
  const cy = height / 2;
  const ringRadius = Math.min(width, height) * 0.16;
  const time = state.lastTime / 1000;

  ctx.clearRect(0, 0, width, height);
  drawTerraceGarden(cx, cy, ringRadius, time);
  drawLevelElements(time);

  // Incoming polarized light waves (high-contrast amber/gold & jade)
  for (const w of state.waves) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.polarization);

    ctx.fillStyle = "rgba(255, 209, 102, 0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, w.radius + 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-w.radius, 0);
    ctx.lineTo(w.radius, 0);
    ctx.stroke();

    ctx.fillStyle = "#fff5d6";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Central Jade Polariscope on warm stone pedestal
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.lensAngle);

  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, ringRadius);
  grad.addColorStop(0, "rgba(76, 224, 179, 0.42)");
  grad.addColorStop(1, "rgba(18, 73, 58, 0.28)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#4ce0b3";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#f4fffb";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-ringRadius + 8, 0);
  ctx.lineTo(ringRadius - 8, 0);
  ctx.stroke();

  ctx.restore();

  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Clear text & visual alignment feedback (with step-by-step tutorial prompts on Level 1)
  const lvl = getLevelData();
  const anyActive = lvl.bridges.some((b) => angleDiff(state.lensAngle, b.targetAngle ?? 0) <= 0.34);
  if (state.level === 1) {
    const n1 = state.nodes[0]?.collected;
    const n2 = state.nodes[1]?.collected;
    let prompt = "Step 1: Move (A/D or ←/→) & Jump (Space/↑) to the first node";
    let color = "#e8f7f2";
    if (n1 && !n2 && !anyActive) {
      prompt = "Step 2: Aim mouse to match the gold bridge stress line";
      color = "#ffd166";
    } else if (n1 && !n2 && anyActive) {
      prompt = "Step 3: Cross the jade bridge & collect the second node";
      color = "#4ce0b3";
    } else if (n1 && n2) {
      prompt = "Step 4: Reach the gold Goal portal to complete Level 1!";
      color = "#ffd166";
    }
    ctx.save();
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(prompt, cx, 24);
    ctx.restore();
  } else if (lvl.bridges.length > 0) {
    ctx.save();
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = anyActive ? "#4ce0b3" : "#ffd166";
    ctx.fillText(
      anyActive ? "Alignment Matched — Bridge Solid" : "Misaligned — Match Gold Stress Line",
      cx,
      24
    );
    ctx.restore();
  }

  if (state.level === 2 && state.token.active && !state.token.collected) {
    const t = state.token;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = "rgba(255, 209, 102, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.strokeStyle = "#f4fffb";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if ((state.level === 2 || state.level === 5) && state.wind.phase !== "calm") {
    ctx.save();
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = state.wind.phase === "warning" ? "#ffd166" : "#74ebc4";
    ctx.fillText(
      state.wind.phase === "warning" ? "Wind Gust Incoming →" : "Gentle Wind Gust →",
      cx,
      44
    );
    ctx.restore();
  }

  if (state.level === 3 && state.counterweight.active) {
    const cw = state.counterweight;
    const shake = cw.phase === "warning" ? Math.sin(time * 28) * 1.5 : 0;
    ctx.save();
    ctx.fillStyle = cw.phase === "repositioned" ? "#44524b" : "#3a352d";
    ctx.strokeStyle = cw.phase === "warning" ? "#ffd166" : "rgba(214, 198, 165, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cw.x + shake, cw.y, cw.w, 16, 5);
    ctx.fill();
    ctx.stroke();

    // Cracking line indicator
    ctx.strokeStyle = cw.phase === "warning" ? "#ffd166" : "rgba(214, 198, 165, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cw.x + cw.w * 0.35, cw.y + 3);
    ctx.lineTo(cw.x + cw.w * 0.5, cw.y + 9);
    ctx.lineTo(cw.x + cw.w * 0.65, cw.y + 13);
    ctx.stroke();
    ctx.restore();
  }

  if (state.resetNotice.timer > 0) {
    ctx.save();
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff9f9f";
    ctx.fillText(state.resetNotice.text, cx, 64);
    ctx.restore();
  }

  // Visible Jade Checkpoint Lantern
  ctx.save();
  ctx.translate(state.checkpoint.x, state.checkpoint.y);
  ctx.fillStyle = "rgba(76, 224, 179, 0.18)";
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(76, 224, 179, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawPlayer();
}

function loop(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
  state.lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function pointToAngle(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left - state.width / 2;
  const y = clientY - rect.top - state.height / 2;
  state.targetAngle = Math.atan2(y, x);
}

function togglePause() {
  if (state.screen === STATES.PLAYING) {
    setState(STATES.PAUSED);
  } else if (state.screen === STATES.PAUSED) {
    setState(STATES.PLAYING);
  }
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === "Escape" || e.code === "KeyP") {
    togglePause();
    return;
  }
  if ((e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") && !e.repeat) {
    state.player.jumpBuffer = 0.12;
  }
  state.keys.add(e.code);
});
window.addEventListener("keyup", (e) => state.keys.delete(e.code));
window.addEventListener("blur", () => state.keys.clear());

pauseBtn.addEventListener("click", togglePause);

function toggleMute() {
  state.muted = !state.muted;
  muteBtn.textContent = state.muted ? "Sound: Off" : "Sound: On";
  muteBtn.setAttribute("aria-pressed", String(state.muted));
  saveProgress();
}
muteBtn.addEventListener("click", toggleMute);

function bindHoldButton(btn, keyCode) {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    state.keys.add(keyCode);
  });
  const release = () => state.keys.delete(keyCode);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointerleave", release);
  btn.addEventListener("pointercancel", release);
}

bindHoldButton(btnLeft, "ArrowLeft");
bindHoldButton(btnRight, "ArrowRight");
btnJump.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  state.player.jumpBuffer = 0.12;
});

canvas.addEventListener("pointermove", (e) => {
  if (state.screen === STATES.PLAYING) pointToAngle(e.clientX, e.clientY);
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.screen === STATES.PLAYING) pointToAngle(e.clientX, e.clientY);
});

const saved = loadProgress();
state.unlockedLevel = saved.unlockedLevel;
state.muted = saved.muted;
muteBtn.textContent = state.muted ? "Sound: Off" : "Sound: On";
muteBtn.setAttribute("aria-pressed", String(state.muted));

resizeCanvas();
resetRun(1, false);
setState(STATES.TITLE);
requestAnimationFrame(loop);
