const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const levelEl = document.getElementById("level-value");
const scoreEl = document.getElementById("score-value");
const streakEl = document.getElementById("streak-value");
const integrityEl = document.getElementById("integrity-value");
const pauseBtn = document.getElementById("pause-btn");

const overlayEl = document.getElementById("overlay");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayDescEl = document.getElementById("overlay-desc");
const primaryBtn = document.getElementById("primary-btn");
const secondaryBtn = document.getElementById("secondary-btn");
const titleBtn = document.getElementById("title-btn");

const STATES = {
  TITLE: "title",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETE: "levelComplete",
  GAME_OVER: "gameOver",
};

const WAVES_PER_LEVEL = 10;

const state = {
  screen: STATES.TITLE,
  width: 0,
  height: 0,
  dpr: 1,
  lensAngle: 0,
  targetAngle: 0,
  level: 1,
  wavesCleared: 0,
  score: 0,
  streak: 1,
  integrity: 3,
  spawnTimer: 0,
  spawnInterval: 1.7,
  waves: [],
  particles: [],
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

function updateHud() {
  levelEl.textContent = String(state.level);
  scoreEl.textContent = String(state.score);
  streakEl.textContent = `x${state.streak}`;
  integrityEl.textContent = String(state.integrity);
  pauseBtn.disabled = state.screen !== STATES.PLAYING && state.screen !== STATES.PAUSED;
  pauseBtn.textContent = state.screen === STATES.PAUSED ? "Resume" : "Pause";
}

function resetRun(level = 1, keepScore = false) {
  state.level = level;
  state.wavesCleared = 0;
  if (!keepScore) {
    state.score = 0;
    state.streak = 1;
    state.integrity = 3;
  }
  state.spawnTimer = 0.4;
  state.spawnInterval = Math.max(0.65, 1.7 - (level - 1) * 0.16);
  state.waves = [];
  state.particles = [];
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

  if (nextScreen === STATES.TITLE) {
    overlayTitleEl.textContent = "Jade Polariscope";
    overlayDescEl.textContent =
      "Rotate the jade polarizing lens to match incoming light waves before they reach the core.";
    primaryBtn.textContent = "Start Calibration";
    primaryBtn.onclick = () => {
      resetRun(1, false);
      setState(STATES.PLAYING);
    };
  } else if (nextScreen === STATES.PAUSED) {
    overlayTitleEl.textContent = "Calibration Paused";
    overlayDescEl.textContent = `Level ${state.level} — ${state.wavesCleared}/${WAVES_PER_LEVEL} waves aligned.`;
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
    overlayTitleEl.textContent = `Level ${state.level} Complete`;
    overlayDescEl.textContent = `Score: ${state.score}. Ready for Level ${state.level + 1}?`;
    primaryBtn.textContent = "Next Level";
    primaryBtn.onclick = () => {
      resetRun(state.level + 1, true);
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

function update(dt) {
  if (state.screen !== STATES.PLAYING) return;

  const rotateSpeed = 3.2;
  if (state.keys.has("ArrowLeft") || state.keys.has("KeyA")) {
    state.targetAngle -= rotateSpeed * dt;
  }
  if (state.keys.has("ArrowRight") || state.keys.has("KeyD")) {
    state.targetAngle += rotateSpeed * dt;
  }

  state.lensAngle += (state.targetAngle - state.lensAngle) * Math.min(1, dt * 16);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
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
        state.wavesCleared += 1;
        emitBurst(w.x, w.y, "#4ce0b3", 12);
        state.waves.splice(i, 1);

        if (state.wavesCleared >= WAVES_PER_LEVEL) {
          updateHud();
          setState(STATES.LEVEL_COMPLETE);
          return;
        }
      } else {
        state.integrity -= 1;
        state.streak = 1;
        emitBurst(w.x, w.y, "#ff6b6b", 14);
        state.waves.splice(i, 1);

        if (state.integrity <= 0) {
          updateHud();
          setState(STATES.GAME_OVER);
          return;
        }
      }
      updateHud();
    }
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

function draw() {
  const { width, height } = state;
  const cx = width / 2;
  const cy = height / 2;
  const ringRadius = Math.min(width, height) * 0.16;

  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(76, 224, 179, 0.08)";
  ctx.lineWidth = 1;
  for (let r = ringRadius; r < Math.max(width, height); r += ringRadius * 0.9) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const w of state.waves) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.polarization);

    ctx.fillStyle = `hsla(${w.hue}, 82%, 62%, 0.22)`;
    ctx.beginPath();
    ctx.arc(0, 0, w.radius + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `hsl(${w.hue}, 88%, 68%)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w.radius, 0);
    ctx.lineTo(w.radius, 0);
    ctx.stroke();

    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.lensAngle);

  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, ringRadius);
  grad.addColorStop(0, "rgba(76, 224, 179, 0.35)");
  grad.addColorStop(1, "rgba(18, 73, 58, 0.2)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#4ce0b3";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#e8f7f2";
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
  if (e.code === "Escape" || e.code === "KeyP") {
    togglePause();
    return;
  }
  state.keys.add(e.code);
});
window.addEventListener("keyup", (e) => state.keys.delete(e.code));

pauseBtn.addEventListener("click", togglePause);

canvas.addEventListener("pointermove", (e) => {
  if (state.screen === STATES.PLAYING) pointToAngle(e.clientX, e.clientY);
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.screen === STATES.PLAYING) pointToAngle(e.clientX, e.clientY);
});

resizeCanvas();
setState(STATES.TITLE);
requestAnimationFrame(loop);
