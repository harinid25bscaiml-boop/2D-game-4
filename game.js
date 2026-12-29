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

    // Background stars
    for (const s of bgStars) {
      const alpha = 0.35 + 0.45 * Math.sin(elapsed * s.speed + s.phase);
      ctx.fillStyle = `rgba(220, 235, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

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
