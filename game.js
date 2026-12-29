(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI Elements
  const hud = document.getElementById("hud");
  const menuOverlay = document.getElementById("menuOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const scoreValue = document.getElementById("scoreValue");
  const levelValue = document.getElementById("levelValue");
  const linksValue = document.getElementById("linksValue");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartBtn = document.getElementById("restartBtn");

  // Game State
  const STATE = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
  };

  let gameState = STATE.MENU;
  let width = 0;
  let height = 0;
  let lastTime = 0;
  let elapsed = 0;

  let score = 0;
  let level = 1;

  // Entities
  let bgStars = [];
  let nodes = [];
  let edges = []; // { a: index, b: index }
  let motes = [];
  let particles = [];

  // Interaction
  const pointer = { x: 0, y: 0, down: false };
  let activeNodeIndex = null;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    initBackgroundStars();
  }

  function initBackgroundStars() {
    const count = Math.floor((width * height) / 9000);
    bgStars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.6 + 0.4,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 1.5 + 0.5,
    }));
  }

  function spawnConstellation(lvl) {
    nodes = [];
    edges = [];
    activeNodeIndex = null;

    const nodeCount = Math.min(4 + lvl, 10);
    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.min(width, height) * 0.34;

    for (let i = 0; i < nodeCount; i++) {
      const angle = (i / nodeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const dist = maxRadius * (0.45 + Math.random() * 0.55);
      nodes.push({
        x: centerX + Math.cos(angle) * dist,
        y: centerY + Math.sin(angle) * dist,
        r: 9,
        pulse: Math.random() * Math.PI * 2,
        connected: false,
      });
    }

    spawnMotes(3 + Math.floor(lvl / 2));
    updateHUD();
  }

  function spawnMotes(count) {
    motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * (width - 120) + 60,
        y: Math.random() * (height - 120) + 60,
        vx: (Math.random() - 0.5) * 45,
        vy: (Math.random() - 0.5) * 45,
        r: 5,
      });
    }
  }

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color,
      });
    }
  }

  function getTargetLinks() {
    return nodes.length;
  }

  function edgeExists(a, b) {
    return edges.some(
      (e) => (e.a === a && e.b === b) || (e.a === b && e.b === a)
    );
  }

  function findNodeAt(x, y) {
    for (let i = 0; i < nodes.length; i++) {
      const dx = nodes[i].x - x;
      const dy = nodes[i].y - y;
      if (Math.hypot(dx, dy) <= nodes[i].r + 14) {
        return i;
      }
    }
    return null;
  }

  function connectNodes(a, b) {
    if (a === null || b === null || a === b || edgeExists(a, b)) return;
    edges.push({ a, b });
    nodes[a].connected = true;
    nodes[b].connected = true;
    score += 50;
    spawnBurst(nodes[b].x, nodes[b].y, "#5ce1e6", 12);
    updateHUD();

    if (edges.length >= getTargetLinks()) {
      score += 150 * level;
      level += 1;
      spawnBurst(width / 2, height / 2, "#ffd166", 28);
      spawnConstellation(level);
    }
  }

  function updateHUD() {
    scoreValue.textContent = score;
    levelValue.textContent = level;
    linksValue.textContent = `${edges.length} / ${getTargetLinks()}`;
  }

  function startGame() {
    score = 0;
    level = 1;
    particles = [];
    spawnConstellation(level);
    gameState = STATE.PLAYING;
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
  }

  function togglePause() {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      pauseOverlay.classList.remove("hidden");
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      pauseOverlay.classList.add("hidden");
    }
  }

  // Input Listeners
  canvas.addEventListener("pointerdown", (e) => {
    if (gameState !== STATE.PLAYING) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.down = true;

    const hit = findNodeAt(pointer.x, pointer.y);
    if (hit !== null) {
      if (activeNodeIndex !== null && activeNodeIndex !== hit) {
        connectNodes(activeNodeIndex, hit);
      }
      activeNodeIndex = hit;
    } else {
      activeNodeIndex = null;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (gameState !== STATE.PLAYING) return;

    // Collect lumen motes on hover
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      if (Math.hypot(m.x - pointer.x, m.y - pointer.y) < m.r + 18) {
        score += 25;
        spawnBurst(m.x, m.y, "#ffd166", 10);
        motes.splice(i, 1);
        updateHUD();
      }
    }

    if (pointer.down && activeNodeIndex !== null) {
      const hit = findNodeAt(pointer.x, pointer.y);
      if (hit !== null && hit !== activeNodeIndex) {
        connectNodes(activeNodeIndex, hit);
        activeNodeIndex = hit;
      }
    }
  });

  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (gameState !== STATE.MENU) togglePause();
    }
  });

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  resumeBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", startGame);
  window.addEventListener("resize", resize);

  // Update & Render
  function update(dt) {
    elapsed += dt;

    if (gameState !== STATE.PLAYING) return;

    // Update motes
    for (const m of motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 40 || m.x > width - 40) m.vx *= -1;
      if (m.y < 60 || m.y > height - 40) m.vy *= -1;
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.8;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawLabBackdrop() {
    // Deep laboratory gradient
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.1,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.85
    );
    bgGrad.addColorStop(0, "#0d1b2a");
    bgGrad.addColorStop(0.55, "#070f1c");
    bgGrad.addColorStop(1, "#03060d");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle blueprint / laboratory grid
    ctx.save();
    ctx.strokeStyle = "rgba(92, 225, 230, 0.04)";
    ctx.lineWidth = 1;
    const gridSize = 48;
    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVacuumTube(x, y, w, h, phase) {
    ctx.save();
    ctx.translate(x, y);

    // Brass base socket
    const baseGrad = ctx.createLinearGradient(-w * 0.55, 0, w * 0.55, 0);
    baseGrad.addColorStop(0, "#3a2c1a");
    baseGrad.addColorStop(0.5, "#8c6d3f");
    baseGrad.addColorStop(1, "#2b2012");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-w * 0.55, h * 0.35, w * 1.1, h * 0.22);

    // Glass envelope
    ctx.beginPath();
    ctx.roundRect(-w * 0.45, -h * 0.45, w * 0.9, h * 0.82, [w * 0.45, w * 0.45, 6, 6]);
    ctx.fillStyle = "rgba(20, 38, 62, 0.45)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(160, 215, 255, 0.28)";
    ctx.stroke();

    // Inner glowing filament
    const flicker = 0.78 + 0.22 * Math.sin(elapsed * 7 + phase);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.9);
    glow.addColorStop(0, `rgba(255, 175, 75, ${0.55 * flicker})`);
    glow.addColorStop(0.5, `rgba(255, 110, 40, ${0.2 * flicker})`);
    glow.addColorStop(1, "rgba(255, 110, 40, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Filament coil
    ctx.strokeStyle = `rgba(255, 210, 120, ${0.9 * flicker})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.14, h * 0.22);
    ctx.lineTo(-w * 0.14, -h * 0.15);
    ctx.lineTo(0, -h * 0.24);
    ctx.lineTo(w * 0.14, -h * 0.15);
    ctx.lineTo(w * 0.14, h * 0.22);
    ctx.stroke();

    // Glass specular highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, -h * 0.3);
    ctx.lineTo(-w * 0.28, h * 0.2);
    ctx.stroke();

    ctx.restore();
  }

  function drawOscilloscope(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y);

    // Casing
    ctx.fillStyle = "rgba(12, 22, 38, 0.8)";
    ctx.strokeStyle = "rgba(92, 225, 230, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 10);
    ctx.fill();
    ctx.stroke();

    // Screen
    const pad = 10;
    const sw = w - pad * 2;
    const sh = h - pad * 2;
    ctx.fillStyle = "rgba(4, 14, 22, 0.9)";
    ctx.fillRect(pad, pad, sw, sh);

    // Live sine wave
    ctx.strokeStyle = "rgba(92, 225, 230, 0.75)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= sw; i += 3) {
      const t = (i / sw) * Math.PI * 4 + elapsed * 3.2;
      const py = pad + sh * 0.5 + Math.sin(t) * (sh * 0.28) * Math.cos(elapsed * 0.7);
      if (i === 0) ctx.moveTo(pad + i, py);
      else ctx.lineTo(pad + i, py);
    }
    ctx.stroke();

    ctx.restore();
  }

  function drawGauge(x, y, r, phase) {
    ctx.save();
    ctx.translate(x, y);

    // Brass rim
    ctx.fillStyle = "rgba(14, 22, 38, 0.85)";
    ctx.strokeStyle = "rgba(190, 150, 85, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tick marks
    ctx.strokeStyle = "rgba(220, 235, 255, 0.35)";
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const a = (i / 4) * (Math.PI * 0.75) - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r * 0.7), Math.sin(a) * (r * 0.7));
      ctx.lineTo(Math.cos(a) * (r * 0.88), Math.sin(a) * (r * 0.88));
      ctx.stroke();
    }

    // Oscillating needle
    const needleAngle = -Math.PI / 2 + Math.sin(elapsed * 1.4 + phase) * 0.9;
    ctx.strokeStyle = "#ff9e44";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needleAngle) * (r * 0.72), Math.sin(needleAngle) * (r * 0.72));
    ctx.stroke();

    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawLabEquipment() {
    // Bottom console shelf
    const shelfY = height - 26;
    ctx.fillStyle = "rgba(15, 24, 42, 0.75)";
    ctx.fillRect(0, shelfY, width, 26);
    ctx.strokeStyle = "rgba(92, 225, 230, 0.18)";
    ctx.beginPath();
    ctx.moveTo(0, shelfY);
    ctx.lineTo(width, shelfY);
    ctx.stroke();

    // Vacuum tubes along left & right consoles
    drawVacuumTube(56, height - 68, 34, 68, 0.2);
    drawVacuumTube(104, height - 62, 28, 56, 1.7);
    drawVacuumTube(width - 56, height - 68, 34, 68, 2.9);
    drawVacuumTube(width - 104, height - 62, 28, 56, 4.1);

    // Oscilloscope & pressure gauges
    if (width > 560) {
      drawOscilloscope(148, height - 96, 140, 66);
      drawGauge(width - 165, height - 64, 24, 0.5);
      drawGauge(width - 222, height - 64, 20, 2.1);
    }
  }

  function drawPlanisphereRings() {
    const cx = width / 2;
    const cy = height / 2;
    const baseR = Math.min(width, height) * 0.36;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "rgba(92, 225, 230, 0.12)";
    ctx.lineWidth = 1;

    for (let i = 1; i <= 3; i++) {
      ctx.save();
      ctx.rotate(elapsed * 0.04 * (i % 2 === 0 ? -1 : 1));
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, baseR * (0.45 + i * 0.22), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    drawLabBackdrop();

    // Glowing background stars
    for (const s of bgStars) {
      const alpha = 0.35 + 0.45 * Math.sin(elapsed * s.speed + s.phase);
      ctx.fillStyle = `rgba(220, 235, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawLabEquipment();
    drawPlanisphereRings();

    if (gameState === STATE.MENU) return;

    // Active drag filament
    if (activeNodeIndex !== null && nodes[activeNodeIndex]) {
      const src = nodes[activeNodeIndex];
      ctx.strokeStyle = "rgba(92, 225, 230, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Completed filaments
    for (const e of edges) {
      const a = nodes[e.a];
      const b = nodes[e.b];
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#5ce1e6";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Lumen motes
    for (const m of motes) {
      ctx.fillStyle = "#ffd166";
      ctx.shadowColor = "#ffd166";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Constellation star nodes
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const pulse = 1 + 0.18 * Math.sin(elapsed * 3 + n.pulse);
      const isSelected = i === activeNodeIndex;

      ctx.fillStyle = isSelected ? "#ffd166" : n.connected ? "#5ce1e6" : "#ffffff";
      ctx.shadowColor = isSelected ? "#ffd166" : "#5ce1e6";
      ctx.shadowBlur = isSelected ? 18 : 10;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resize();
  requestAnimationFrame((t) => {
    lastTime = t;
    loop(t);
  });
})();
