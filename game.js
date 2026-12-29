(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI Elements
  const hud = document.getElementById("hud");
  const menuOverlay = document.getElementById("menuOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const winOverlay = document.getElementById("winOverlay");
  const loseOverlay = document.getElementById("loseOverlay");
  const winTitle = document.getElementById("winTitle");
  const winScoreText = document.getElementById("winScoreText");
  const loseReason = document.getElementById("loseReason");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const winRestartBtn = document.getElementById("winRestartBtn");
  const loseRestartBtn = document.getElementById("loseRestartBtn");
  const scoreValue = document.getElementById("scoreValue");
  const levelValue = document.getElementById("levelValue");
  const linksValue = document.getElementById("linksValue");
  const movesValue = document.getElementById("movesValue");
  const timerValue = document.getElementById("timerValue");
  const heatFill = document.getElementById("heatFill");
  const heatWarning = document.getElementById("heatWarning");
  const tutorialBanner = document.getElementById("tutorialBanner");
  const tutorialText = document.getElementById("tutorialText");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartBtn = document.getElementById("restartBtn");

  // Game State
  const STATE = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    WIN: "WIN",
    LOSE: "LOSE",
  };

  let gameState = STATE.MENU;
  let width = 0;
  let height = 0;
  let lastTime = 0;
  let elapsed = 0;

  let score = 0;
  let level = 1;
  let movesLeft = 20;
  let levelTimeLeft = null; // Phase 18: countdown timer (null on tutorial Level 1)

  // Phase 13 & 14: Overheating glass anodes & warning system
  const MAX_HEAT = 100;
  let heat = 0;
  let heatGlow = 0;
  let shakeTime = 0;

  // Entities
  let bgStars = [];
  let nodes = [];
  let edges = []; // { a: index, b: index }
  let lanes = []; // Phase 17: separate puzzle lanes for Level 2
  let motes = [];
  let particles = [];

  // Interaction
  const pointer = { x: 0, y: 0, down: false };
  let activeNodeIndex = null;
  let starWheelAngle = 0;
  let isDraggingWheel = false;
  let wheelDragStartAngle = 0;
  let wheelStartAngle = 0;
  let patternMatched = false;
  let matchHoldTime = 0;
  let portalOpen = 0;
  let anodeHeat = 0; // 0 (cool) to 1 (overheated)
  let tutorialCompleteTimer = 0;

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

  const STAR_PATTERNS = [
    {
      name: "Triangulum",
      color: "#7df9ff",
      targetAngle: 0.0,
      points: [
        [0.0, -0.58],
        [-0.55, 0.42],
        [0.55, 0.42],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 0],
      ],
    },
    {
      name: "Cassiopeia",
      color: "#5ce1e6",
      targetAngle: 0.45,
      points: [
        [-0.75, -0.25],
        [-0.35, 0.3],
        [0.0, -0.15],
        [0.38, 0.35],
        [0.75, -0.2],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
      ],
    },
    {
      name: "Lyra",
      color: "#ffd166",
      targetAngle: 1.25,
      points: [
        [0.0, -0.75],
        [-0.3, -0.35],
        [0.28, -0.32],
        [-0.35, 0.45],
        [0.32, 0.48],
      ],
      edges: [
        [0, 1],
        [0, 2],
        [1, 2],
        [1, 3],
        [2, 4],
        [3, 4],
      ],
    },
    {
      name: "Cygnus",
      color: "#7df9ff",
      targetAngle: 2.1,
      points: [
        [0.0, -0.78],
        [0.0, -0.15],
        [0.0, 0.72],
        [-0.72, -0.1],
        [0.72, -0.1],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [3, 1],
        [1, 4],
      ],
    },
    {
      name: "Orion",
      color: "#a5b4fc",
      targetAngle: 3.6,
      points: [
        [-0.45, -0.72],
        [0.45, -0.68],
        [-0.22, -0.05],
        [0.0, 0.0],
        [0.22, 0.05],
        [-0.42, 0.72],
        [0.45, 0.68],
      ],
      edges: [
        [0, 1],
        [0, 2],
        [1, 4],
        [2, 3],
        [3, 4],
        [2, 5],
        [4, 6],
        [5, 6],
      ],
    },
    {
      name: "Draco",
      color: "#6ee7b7",
      targetAngle: 4.85,
      points: [
        [-0.7, -0.5],
        [-0.45, -0.15],
        [-0.1, -0.4],
        [0.25, 0.05],
        [0.55, -0.25],
        [0.72, 0.25],
        [0.35, 0.62],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [6, 3],
      ],
    },
  ];

  function drawHiddenConstellationHint(cx, cy, maxRadius) {
    if (lanes.length > 0) {
      // Phase 17: Draw subtle lane frames and target constellation hints
      ctx.save();
      for (const lane of lanes) {
        ctx.strokeStyle = lane.color;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(lane.cx, lane.cy, lane.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.72;
        ctx.fillStyle = lane.color;
        ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(lane.label, lane.cx, lane.cy - lane.r - 12);

        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        for (const [a, b] of lane.edges) {
          const p1 = nodes[a];
          const p2 = nodes[b];
          if (!p1 || !p2) continue;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      ctx.restore();
      return;
    }
    if (level > STAR_PATTERNS.length) return;
    const pattern = STAR_PATTERNS[level - 1];
    const diff = Math.abs(Math.atan2(Math.sin(starWheelAngle - pattern.targetAngle), Math.cos(starWheelAngle - pattern.targetAngle)));
    const proximity = Math.max(0, 1 - diff / 1.2);
    const alpha = 0.06 + proximity * 0.42;

    ctx.save();
    ctx.strokeStyle = pattern.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.5 + proximity * 1.2;
    ctx.setLineDash([4, 6]);
    for (const [a, b] of pattern.edges) {
      const p1 = pattern.points[a];
      const p2 = pattern.points[b];
      ctx.beginPath();
      ctx.moveTo(cx + p1[0] * maxRadius, cy + p1[1] * maxRadius);
      ctx.lineTo(cx + p2[0] * maxRadius, cy + p2[1] * maxRadius);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function spawnConstellation(lvl) {
    nodes = [];
    edges = [];
    lanes = [];
    activeNodeIndex = null;
    patternMatched = false;
    matchHoldTime = 0;
    tutorialCompleteTimer = 0;
    portalOpen = 0;
    heat = 0;
    heatGlow = 0;
    shakeTime = 0;
    movesLeft = lvl === 2 ? 14 : Math.max(12, 22 - lvl * 2);
    levelTimeLeft = lvl === 1 ? null : lvl === 2 ? 60 : Math.max(45, 90 - lvl * 8);

    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.min(width, height) * 0.23;

    if (lvl === 2) {
      // Phase 17 & 18: Two challenging target constellations in separate puzzle lanes
      const laneOffset = Math.min(width * 0.22, Math.max(150, maxRadius * 1.15));
      const laneRadius = maxRadius * 0.68;
      const laneConfigs = [
        { pattern: STAR_PATTERNS[4], cx: centerX - laneOffset, cy: centerY, label: "LANE A" },
        { pattern: STAR_PATTERNS[5], cx: centerX + laneOffset, cy: centerY, label: "LANE B" },
      ];
      laneConfigs.forEach((cfg, laneIdx) => {
        const startIdx = nodes.length;
        lanes.push({
          label: `${cfg.label} · ${cfg.pattern.name.toUpperCase()}`,
          cx: cfg.cx,
          cy: cfg.cy,
          r: laneRadius * 1.12,
          color: cfg.pattern.color,
          startIdx,
          edges: cfg.pattern.edges.map(([a, b]) => [startIdx + a, startIdx + b]),
        });
        for (const [nx, ny] of cfg.pattern.points) {
          nodes.push({
            x: cfg.cx + nx * laneRadius,
            y: cfg.cy + ny * laneRadius,
            r: 8,
            pulse: Math.random() * Math.PI * 2,
            connected: false,
            color: cfg.pattern.color,
            lane: laneIdx,
          });
        }
      });
    } else if (lvl <= STAR_PATTERNS.length) {
      const pattern = STAR_PATTERNS[lvl - 1];
      for (const [nx, ny] of pattern.points) {
        nodes.push({
          x: centerX + nx * maxRadius,
          y: centerY + ny * maxRadius,
          r: 9,
          pulse: Math.random() * Math.PI * 2,
          connected: false,
          color: pattern.color,
        });
      }
    } else {
      const nodeCount = Math.min(4 + lvl, 10);
      for (let i = 0; i < nodeCount; i++) {
        const angle = (i / nodeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const dist = maxRadius * (0.45 + Math.random() * 0.55);
        nodes.push({
          x: centerX + Math.cos(angle) * dist,
          y: centerY + Math.sin(angle) * dist,
          r: 9,
          pulse: Math.random() * Math.PI * 2,
          connected: false,
          color: "#5ce1e6",
        });
      }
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
    if (lanes.length > 0) {
      return lanes.reduce((sum, lane) => sum + lane.edges.length, 0);
    }
    if (level <= STAR_PATTERNS.length) {
      return STAR_PATTERNS[level - 1].edges.length;
    }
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

  function isValidPatternEdge(a, b) {
    if (lanes.length > 0) {
      return lanes.some((lane) =>
        lane.edges.some(([pa, pb]) => (pa === a && pb === b) || (pa === b && pb === a))
      );
    }
    if (level > STAR_PATTERNS.length) return true;
    return STAR_PATTERNS[level - 1].edges.some(
      ([pa, pb]) => (pa === a && pb === b) || (pa === b && pb === a)
    );
  }

  function showWinScreen() {
    gameState = STATE.WIN;
    if (winTitle) winTitle.textContent = `LEVEL ${level} CLEARED`;
    if (winScoreText) winScoreText.textContent = `Score: ${score}`;
    if (winOverlay) winOverlay.classList.remove("hidden");
  }

  function showLoseScreen(reason) {
    gameState = STATE.LOSE;
    if (loseReason) loseReason.textContent = `${reason} · Score: ${score}`;
    if (loseOverlay) loseOverlay.classList.remove("hidden");
  }

  function goToNextLevel() {
    level += 1;
    if (winOverlay) winOverlay.classList.add("hidden");
    spawnConstellation(level);
    gameState = STATE.PLAYING;
    updateHUD();
  }

  function addHeat(amount) {
    heat = Math.min(MAX_HEAT, heat + amount);
    shakeTime = Math.max(shakeTime, 0.22);
    updateHUD();
    if (heat >= MAX_HEAT) {
      if (level === 1) {
        heat = MAX_HEAT * 0.5;
        updateHUD();
        return;
      }
      spawnBurst(width / 2, height / 2, "#ff3b30", 36);
      showLoseScreen("Glass anodes overheated!");
    }
  }

  function coolAnodes(amount) {
    heat = Math.max(0, heat - amount);
    updateHUD();
  }

  function connectNodes(a, b) {
    if (a === null || b === null || a === b || edgeExists(a, b)) return;
    if (!isValidPatternEdge(a, b)) {
      spawnBurst(nodes[b].x, nodes[b].y, "#ff5a36", 16);
      addHeat(25);
      return;
    }
    edges.push({ a, b });
    nodes[a].connected = true;
    nodes[b].connected = true;
    score += 50;
    coolAnodes(10);
    spawnBurst(nodes[b].x, nodes[b].y, "#5ce1e6", 12);
    updateHUD();

    if (edges.length >= getTargetLinks()) {
      score += 150 * level;
      spawnBurst(width / 2, height / 2, "#ffd166", 28);
      showWinScreen();
    }
  }

  function consumeMove() {
    if (gameState !== STATE.PLAYING) return;
    if (level === 1) {
      updateHUD();
      return;
    }
    // Check if the player's move is incorrect (far from targetAngle)
    if (!patternMatched && level <= STAR_PATTERNS.length) {
      const pattern = STAR_PATTERNS[level - 1];
      const diff = Math.abs(
        Math.atan2(
          Math.sin(starWheelAngle - pattern.targetAngle),
          Math.cos(starWheelAngle - pattern.targetAngle)
        )
      );
      if (diff >= 0.25) {
        addHeat(16);
      } else {
        coolAnodes(8);
      }
    }
    if (gameState !== STATE.PLAYING) return;
    movesLeft = Math.max(0, movesLeft - 1);
    updateHUD();
    if (movesLeft === 0) {
      showLoseScreen("Out of moves!");
    }
  }

  function updateHUD() {
    scoreValue.textContent = score;
    levelValue.textContent = level;
    linksValue.textContent = `${edges.length} / ${getTargetLinks()}`;
    if (movesValue) movesValue.textContent = level === 1 ? "∞" : movesLeft;
    if (timerValue) {
      if (levelTimeLeft === null) {
        timerValue.textContent = "∞";
        timerValue.classList.remove("low-time");
      } else {
        const secs = Math.max(0, Math.ceil(levelTimeLeft));
        timerValue.textContent = `${secs}s`;
        timerValue.classList.toggle("low-time", secs <= 15);
      }
    }
    if (tutorialBanner) {
      const showTutorial = gameState === STATE.PLAYING && level === 1;
      tutorialBanner.classList.toggle("hidden", !showTutorial);
      if (showTutorial && tutorialText) {
        const remaining = Math.max(0, getTargetLinks() - edges.length);
        tutorialText.textContent =
          remaining > 0
            ? `Connect the highlighted stars (${remaining} left) following the dashed guide line · ∞ moves`
            : "Triangulum complete! Advancing to the next constellation…";
      }
    }
    if (heatFill) {
      const pct = Math.round((heat / MAX_HEAT) * 100);
      heatFill.style.width = `${pct}%`;
    }
    if (heatWarning) {
      const ratio = heat / MAX_HEAT;
      if (ratio >= 0.65) {
        heatWarning.classList.remove("hidden");
        if (ratio >= 0.85) {
          heatWarning.textContent = "⚠ CRITICAL HEAT";
          heatWarning.classList.add("critical");
        } else {
          heatWarning.textContent = "⚠ ANODE OVERHEAT";
          heatWarning.classList.remove("critical");
        }
      } else {
        heatWarning.classList.add("hidden");
        heatWarning.classList.remove("critical");
      }
    }
  }

  function startGame() {
    score = 0;
    level = 1;
    starWheelAngle = 0;
    particles = [];
    spawnConstellation(level);
    gameState = STATE.PLAYING;
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    if (winOverlay) winOverlay.classList.add("hidden");
    if (loseOverlay) loseOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    updateHUD();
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
      const cx = width / 2;
      const cy = height / 2;
      const dist = Math.hypot(pointer.x - cx, pointer.y - cy);
      const outerR = Math.min(width, height) * 0.41;
      const innerR = Math.min(width, height) * 0.25;
      if (dist >= innerR && dist <= outerR + 24) {
        isDraggingWheel = true;
        wheelDragStartAngle = Math.atan2(pointer.y - cy, pointer.x - cx);
        wheelStartAngle = starWheelAngle;
      }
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

    if (isDraggingWheel) {
      const cx = width / 2;
      const cy = height / 2;
      const currentAngle = Math.atan2(pointer.y - cy, pointer.x - cx);
      starWheelAngle = wheelStartAngle + (currentAngle - wheelDragStartAngle);
      return;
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
    if (isDraggingWheel) consumeMove();
    pointer.down = false;
    isDraggingWheel = false;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (gameState !== STATE.PLAYING) return;
      e.preventDefault();
      starWheelAngle += e.deltaY * 0.002;
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (gameState === STATE.PLAYING || gameState === STATE.PAUSED) togglePause();
    } else if (gameState === STATE.PLAYING) {
      if (e.key === "q" || e.key === "Q" || e.key === "ArrowLeft") {
        starWheelAngle -= 0.12;
        consumeMove();
      } else if (e.key === "e" || e.key === "E" || e.key === "ArrowRight") {
        starWheelAngle += 0.12;
        consumeMove();
      }
    }
  });

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  resumeBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", startGame);
  if (nextLevelBtn) nextLevelBtn.addEventListener("click", goToNextLevel);
  if (winRestartBtn) winRestartBtn.addEventListener("click", startGame);
  if (loseRestartBtn) loseRestartBtn.addEventListener("click", startGame);
  window.addEventListener("resize", resize);

  // Update & Render
  function update(dt) {
    elapsed += dt;

    if (gameState !== STATE.PLAYING) return;

    // Pattern matching: align star wheel with hidden constellation targetAngle
    if (!patternMatched && level <= STAR_PATTERNS.length) {
      const pattern = STAR_PATTERNS[level - 1];
      const diff = Math.abs(
        Math.atan2(
          Math.sin(starWheelAngle - pattern.targetAngle),
          Math.cos(starWheelAngle - pattern.targetAngle)
        )
      );
      if (diff < 0.14) {
        matchHoldTime += dt;
        if (matchHoldTime >= 0.5) {
          patternMatched = true;
          starWheelAngle = pattern.targetAngle;
          movesLeft += 1; // Refund 1 move for exact constellation match
          score += 150;
          coolAnodes(30);
          spawnBurst(width / 2, height / 2, pattern.color, 28);
          if (level === 1) {
            // Phase 16: Revealing Triangulum completes Level 1
            for (const [a, b] of pattern.edges) {
              if (!edgeExists(a, b)) {
                edges.push({ a, b });
                if (nodes[a]) nodes[a].connected = true;
                if (nodes[b]) nodes[b].connected = true;
              }
            }
            tutorialCompleteTimer = 1.2;
          }
          updateHUD();
        }
      } else {
        matchHoldTime = Math.max(0, matchHoldTime - dt * 1.5);
      }
    }

    // Phase 16: Advance from Level 1 after brief reveal celebration
    if (level === 1 && tutorialCompleteTimer > 0) {
      tutorialCompleteTimer -= dt;
      if (tutorialCompleteTimer <= 0) {
        score += 150 * level;
        spawnBurst(width / 2, height / 2, "#ffd166", 28);
        showWinScreen();
      }
    }

    // Smoothly open/close glowing sky portal
    const targetPortal = patternMatched ? 1 : 0;
    portalOpen += (targetPortal - portalOpen) * Math.min(1, dt * 3.5);

    // Phase 18: Countdown timer on Level 2+
    if (levelTimeLeft !== null) {
      levelTimeLeft -= dt;
      if (levelTimeLeft <= 0) {
        levelTimeLeft = 0;
        spawnBurst(width / 2, height / 2, "#ff3b30", 32);
        showLoseScreen("Time expired!");
        return;
      }
      updateHUD();
    }

    // Passive anode cooling & smooth heat glow
    if (heat > 0) {
      heat = Math.max(0, heat - dt * 1.5);
      updateHUD();
    }
    heatGlow += (heat / MAX_HEAT - heatGlow) * Math.min(1, dt * 6);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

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

    const hRatio = Math.max(0, Math.min(1, heatGlow));

    // Phase 14: Pulsing warning halo when anodes are close to overheating
    if (hRatio >= 0.65) {
      const warnPulse = 0.5 + 0.5 * Math.sin(elapsed * (hRatio >= 0.85 ? 16 : 9));
      ctx.strokeStyle = `rgba(255, 65, 40, ${(0.35 + warnPulse * 0.55).toFixed(2)})`;
      ctx.lineWidth = 2 + warnPulse * 2;
      ctx.beginPath();
      ctx.arc(0, -h * 0.05, w * (0.95 + warnPulse * 0.25), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Brass base socket
    const baseGrad = ctx.createLinearGradient(-w * 0.55, 0, w * 0.55, 0);
    baseGrad.addColorStop(0, "#3a2c1a");
    baseGrad.addColorStop(0.5, "#8c6d3f");
    baseGrad.addColorStop(1, "#2b2012");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-w * 0.55, h * 0.35, w * 1.1, h * 0.22);

    // Glass envelope (tints red-orange as heat rises)
    ctx.beginPath();
    ctx.roundRect(-w * 0.45, -h * 0.45, w * 0.9, h * 0.82, [w * 0.45, w * 0.45, 6, 6]);
    const envR = Math.round(20 + hRatio * 145);
    const envG = Math.round(38 + hRatio * 15 - hRatio * 20);
    const envB = Math.round(62 * (1 - hRatio * 0.75));
    ctx.fillStyle = `rgba(${envR}, ${envG}, ${envB}, ${(0.45 + hRatio * 0.28).toFixed(2)})`;
    ctx.fill();
    ctx.lineWidth = 1.5 + hRatio * 1.2;
    ctx.strokeStyle = hRatio > 0.5
      ? `rgba(255, ${Math.round(160 * (1 - hRatio * 0.7))}, 90, ${(0.45 + hRatio * 0.45).toFixed(2)})`
      : "rgba(160, 215, 255, 0.28)";
    ctx.stroke();

    // Inner glowing filament (shifts amber -> incandescent orange/crimson)
    const flickerSpeed = 7 + hRatio * 18;
    const flicker = (0.78 + hRatio * 0.22) + 0.22 * Math.sin(elapsed * flickerSpeed + phase);
    const glowR = w * (0.9 + hRatio * 0.95);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
    const gMid = Math.round(175 - hRatio * 115);
    const bMid = Math.round(75 - hRatio * 55);
    glow.addColorStop(0, `rgba(255, ${Math.round(190 + hRatio * 65)}, ${Math.round(90 + hRatio * 120)}, ${Math.min(1, (0.55 + hRatio * 0.45) * flicker)})`);
    glow.addColorStop(0.5, `rgba(255, ${gMid}, ${bMid}, ${Math.min(0.85, (0.2 + hRatio * 0.45) * flicker)})`);
    glow.addColorStop(1, "rgba(255, 50, 20, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Filament coil
    ctx.strokeStyle = hRatio > 0.6
      ? `rgba(255, 240, 210, ${Math.min(1, 0.95 * flicker)})`
      : `rgba(255, 210, 120, ${0.9 * flicker})`;
    ctx.lineWidth = 2 + hRatio * 1.4;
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

  function drawWarningVignette() {
    if (heatGlow < 0.65) return;
    const intensity = Math.min(1, (heatGlow - 0.65) / 0.35);
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * (heatGlow >= 0.85 ? 12 : 6));
    const alpha = intensity * pulse * 0.42;

    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.28,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.68
    );
    grad.addColorStop(0, "rgba(255, 40, 20, 0)");
    grad.addColorStop(1, `rgba(255, 45, 25, ${alpha.toFixed(3)})`);

    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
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

  function drawGlassAnodes() {
    const cx = width / 2;
    const cy = height / 2;
    const boardR = Math.min(width, height) * 0.26;
    const offsetX = boardR + Math.min(width * 0.12, 110);
    const tubeW = 18;
    const tubeH = 92;

    const positions = [
      [cx - offsetX - 30, cy - tubeH / 2 - 24],
      [cx - offsetX, cy - tubeH / 2 + 28],
      [cx + offsetX, cy - tubeH / 2 + 28],
      [cx + offsetX + 30, cy - tubeH / 2 - 24],
    ];

    // Interpolate color from cool cyan -> amber -> hot crimson based on anodeHeat
    const r = Math.round(92 + (255 - 92) * Math.min(1, anodeHeat * 1.4));
    const g = Math.round(225 - 175 * anodeHeat);
    const b = Math.round(230 - 190 * anodeHeat);
    const glowColor = `rgb(${r}, ${g}, ${b})`;
    const flicker = anodeHeat > 0.65 ? 0.78 + 0.22 * Math.sin(elapsed * 18) : 0.92;

    ctx.save();
    for (const [x, y] of positions) {
      // Glass outer cylinder
      ctx.fillStyle = "rgba(10, 20, 42, 0.75)";
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.45 + anodeHeat * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x - tubeW / 2, y, tubeW, tubeH, 9);
      ctx.fill();
      ctx.stroke();

      // Inner glowing anode fill (rises with heat)
      const fillH = Math.max(12, (tubeH - 12) * (0.18 + anodeHeat * 0.82));
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = (10 + anodeHeat * 24) * flicker;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.65 + anodeHeat * 0.35) * flicker})`;
      ctx.beginPath();
      ctx.roundRect(x - 4, y + tubeH - 6 - fillH, 8, fillH, 4);
      ctx.fill();
      ctx.restore();

      // Brass end caps
      ctx.fillStyle = "#8a6d3b";
      ctx.fillRect(x - tubeW / 2 - 2, y - 4, tubeW + 4, 6);
      ctx.fillRect(x - tubeW / 2 - 2, y + tubeH - 2, tubeW + 4, 6);
    }
    ctx.restore();
  }

  function drawOverheatWarning() {
    if (anodeHeat < 0.65 || gameState !== STATE.PLAYING) return;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 10);
    const intensity = Math.min(1, (anodeHeat - 0.65) / 0.35);

    ctx.save();
    // Pulsing red warning vignette around viewport
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.32,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    grad.addColorStop(0, "rgba(255, 45, 45, 0)");
    grad.addColorStop(1, `rgba(255, 45, 45, ${(0.22 + 0.25 * intensity) * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Warning banner text
    ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = `rgba(255, 110, 90, ${(0.6 + 0.4 * pulse).toFixed(2)})`;
    ctx.shadowColor = "rgba(255, 40, 40, 0.9)";
    ctx.shadowBlur = 12;
    ctx.fillText(
      `⚠ ANODE OVERHEAT WARNING — ${Math.round(anodeHeat * 100)}%`,
      width / 2,
      height - 28
    );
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

  function drawStarWheel() {
    const cx = width / 2;
    const cy = height / 2;
    const outerR = Math.min(width, height) * 0.4;
    const innerR = Math.min(width, height) * 0.27;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(starWheelAngle);

    // Translucent circular mesh band
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(12, 22, 48, 0.38)";
    ctx.fill();

    // Outer & inner rim rings
    ctx.strokeStyle = "rgba(92, 225, 230, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(92, 225, 230, 0.25)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Concentric mesh ring
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = "rgba(255, 209, 102, 0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, (outerR + innerR) / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Radial mesh spokes & degree ticks
    const totalTicks = 72;
    for (let i = 0; i < totalTicks; i++) {
      const angle = (i / totalTicks) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      ctx.strokeStyle = isMajor
        ? "rgba(255, 209, 102, 0.55)"
        : "rgba(92, 225, 230, 0.22)";
      ctx.lineWidth = isMajor ? 1.5 : 1;

      ctx.beginPath();
      ctx.moveTo(cos * (isMajor ? innerR : outerR - 8), sin * (isMajor ? innerR : outerR - 8));
      ctx.lineTo(cos * outerR, sin * outerR);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = "rgba(255, 209, 102, 0.75)";
        ctx.beginPath();
        ctx.arc(cos * (outerR - 14), sin * (outerR - 14), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawSkyPortal() {
    if (portalOpen <= 0.01) return;
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.22 * portalOpen;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer glowing sky nebula
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.25);
    grad.addColorStop(0, `rgba(255, 255, 255, ${(0.85 * portalOpen).toFixed(2)})`);
    grad.addColorStop(0.28, `rgba(92, 225, 230, ${(0.65 * portalOpen).toFixed(2)})`);
    grad.addColorStop(0.65, `rgba(80, 120, 255, ${(0.35 * portalOpen).toFixed(2)})`);
    grad.addColorStop(1, "rgba(10, 20, 50, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Swirling portal rings
    ctx.strokeStyle = `rgba(255, 209, 102, ${(0.55 * portalOpen).toFixed(2)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(elapsed * (0.9 + i * 0.45) * (i % 2 === 0 ? 1 : -1));
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.45 + i * 0.24), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawPlanisphereBoard() {
    const cx = width / 2;
    const cy = height / 2;
    const boardR = Math.min(width, height) * 0.26;

    ctx.save();
    ctx.translate(cx, cy);

    // Deep celestial chart disc
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, boardR);
    grad.addColorStop(0, "rgba(18, 32, 72, 0.72)");
    grad.addColorStop(1, "rgba(6, 11, 28, 0.85)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, boardR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle coordinate grid (crosshairs + concentric circles)
    ctx.strokeStyle = "rgba(92, 225, 230, 0.14)";
    ctx.lineWidth = 1;
    for (const ratio of [0.35, 0.7]) {
      ctx.beginPath();
      ctx.arc(0, 0, boardR * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-boardR, 0);
    ctx.lineTo(boardR, 0);
    ctx.moveTo(0, -boardR);
    ctx.lineTo(0, boardR);
    ctx.stroke();

    ctx.restore();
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

    ctx.save();
    if (shakeTime > 0 || heatGlow >= 0.85) {
      const mag = shakeTime > 0 ? 4 * (shakeTime / 0.22) : 1.8;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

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
    drawGlassAnodes();
    drawPlanisphereBoard();
    drawSkyPortal();
    drawHiddenConstellationHint(width / 2, height / 2, Math.min(width, height) * 0.23);
    drawPlanisphereRings();
    drawStarWheel();

    if (gameState === STATE.MENU) {
      ctx.restore();
      return;
    }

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

    // Phase 15: Draw next-step practice guide line on Level 1
    if (level === 1 && level <= STAR_PATTERNS.length) {
      const nextEdge = STAR_PATTERNS[0].edges.find(([a, b]) => !edgeExists(a, b));
      if (nextEdge && nodes[nextEdge[0]] && nodes[nextEdge[1]]) {
        const a = nodes[nextEdge[0]];
        const b = nodes[nextEdge[1]];
        const pulse = 0.55 + 0.45 * Math.sin(elapsed * 4.5);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 209, 102, ${(0.35 + pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -elapsed * 28;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const n of [a, b]) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + 7 + pulse * 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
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

      ctx.fillStyle = isSelected ? "#ffd166" : n.connected ? (n.color || "#5ce1e6") : "#ffffff";
      ctx.shadowColor = isSelected ? "#ffd166" : (n.color || "#5ce1e6");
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

    ctx.restore();
    drawWarningVignette();
    drawOverheatWarning();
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
