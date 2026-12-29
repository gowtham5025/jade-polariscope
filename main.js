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
  state.player.x = state.width / 2;
  state.player.y = state.height - 28 - state.player.radius;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.onGround = true;
  state.player.coyoteTimer = 0;
  state.player.jumpBuffer = 0;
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
  if (p.y + p.radius >= groundY) {
    p.y = groundY - p.radius;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }
}

function update(dt) {
  if (state.screen !== STATES.PLAYING) return;

  updatePlayer(dt);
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

canvas.addEventListener("pointermove", (e) => {
  if (state.screen === STATES.PLAYING) pointToAngle(e.clientX, e.clientY);
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.screen === STATES.PLAYING) pointToAngle(e.clientX, e.clientY);
});

resizeCanvas();
setState(STATES.TITLE);
requestAnimationFrame(loop);
