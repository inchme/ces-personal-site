(function () {
  "use strict";

  const STORAGE_KEY = "ces_wheel_v1";
  const TWO_PI = Math.PI * 2;
  const MAX_HISTORY = 8;
  const DISPLAY_HISTORY = 6;
  const MAX_LABEL_LENGTH = 24;

  const SLICE_PALETTE = [
    { bg: "#E05A47", fg: "#FFFDF9" },
    { bg: "#F3C969", fg: "#1F1A17" },
    { bg: "#4F8A6E", fg: "#FFFDF9" },
    { bg: "#F4E7D3", fg: "#1F1A17" },
    { bg: "#E88D4F", fg: "#1F1A17" },
    { bg: "#3D5A73", fg: "#FFFDF9" },
    { bg: "#D6857A", fg: "#FFFDF9" },
    { bg: "#8EA86B", fg: "#1F1A17" }
  ];

  const DEFAULT_SCENES = {
    eat: {
      id: "eat",
      title: "今天吃什么",
      landedSub: "就决定去吃这一家了，别再纠结！",
      items: [
        "火锅",
        "烧烤",
        "日料拉面",
        "轻食沙拉",
        "川菜小炒",
        "汉堡炸鸡",
        "麻辣烫",
        "螺蛳粉",
        "粤式茶点",
        "泰式咖喱"
      ]
    },
    weekend: {
      id: "weekend",
      title: "周末干嘛",
      landedSub: "日程已锁定，收拾一下出发吧！",
      items: [
        "城市漫步 Citywalk",
        "看一场电影",
        "找家咖啡馆看书",
        "公园野餐/爬山",
        "宅家打游戏",
        "逛展/美术馆",
        "大扫除并做顿大餐",
        "运动流汗"
      ]
    },
    drink: {
      id: "drink",
      title: "下午茶喝啥",
      landedSub: "今日续命饮品已选定。",
      items: [
        "拿铁/美式",
        "杨枝甘露",
        "芝士茗茶",
        "手打柠檬茶",
        "抹茶拿铁",
        "芋泥波波",
        "气泡水",
        "忍住喝白开水"
      ]
    },
    supper: {
      id: "supper",
      title: "宵夜吃什么",
      landedSub: "夜深了，放纵或克制交给命运。",
      items: [
        "烧烤/小龙虾",
        "关东煮",
        "炒粉/炒面",
        "炸鸡配可乐",
        "皮蛋瘦肉粥",
        "泡面加蛋",
        "酸辣粉",
        "早点睡觉别吃了"
      ]
    },
    custom: {
      id: "custom",
      title: "自定义",
      landedSub: "命运替你作出了决定！",
      items: [
        "选项 A",
        "选项 B",
        "选项 C",
        "选项 D"
      ]
    }
  };

  const SCENE_ORDER = ["eat", "weekend", "drink", "supper", "custom"];

  function uid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID().slice(0, 8);
    }
    return Math.random().toString(36).slice(2, 10);
  }

  function makeItem(label, weight, enabled) {
    return {
      id: uid(),
      label: String(label).trim().slice(0, MAX_LABEL_LENGTH),
      weight: weight === 2 || weight === 3 ? weight : 1,
      enabled: enabled !== false
    };
  }

  function createDefaultState() {
    const scenes = {};
    for (const id of SCENE_ORDER) {
      const def = DEFAULT_SCENES[id];
      scenes[id] = {
        id: def.id,
        title: def.title,
        items: def.items.map((label) => makeItem(label, 1, true))
      };
    }
    return {
      activeSceneId: "eat",
      soundEnabled: true,
      scenes: scenes,
      history: []
    };
  }

  function safeStorageGet() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageSet(data) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_err) {
      // Ignore storage failures (private browsing / sandboxed iframe)
    }
  }

  function hydrateState() {
    const base = createDefaultState();
    const saved = safeStorageGet();
    if (!saved || typeof saved !== "object") return base;

    if (typeof saved.soundEnabled === "boolean") {
      base.soundEnabled = saved.soundEnabled;
    }
    if (typeof saved.activeSceneId === "string" && base.scenes[saved.activeSceneId]) {
      base.activeSceneId = saved.activeSceneId;
    }
    if (saved.scenes && typeof saved.scenes === "object") {
      for (const id of SCENE_ORDER) {
        const s = saved.scenes[id];
        if (s && Array.isArray(s.items) && s.items.length > 0) {
          const parsedItems = s.items
            .filter((it) => it && typeof it.label === "string" && it.label.trim())
            .map((it) => ({
              id: typeof it.id === "string" && it.id ? it.id : uid(),
              label: it.label.trim().slice(0, MAX_LABEL_LENGTH),
              weight: it.weight === 2 || it.weight === 3 ? it.weight : 1,
              enabled: it.enabled !== false
            }));
          if (parsedItems.length >= 2) {
            base.scenes[id].items = parsedItems;
          }
          if (id === "custom" && typeof s.title === "string" && s.title.trim()) {
            base.scenes[id].title = s.title.trim().slice(0, 20);
          }
        }
      }
    }
    if (Array.isArray(saved.history)) {
      base.history = saved.history
        .filter((h) => h && typeof h.label === "string" && typeof h.sceneTitle === "string")
        .slice(0, MAX_HISTORY);
    }
    return base;
  }

  function persistState() {
    safeStorageSet(state);
  }

  function rand() {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
    return Math.random();
  }

  function normAngle(angle) {
    return ((angle % TWO_PI) + TWO_PI) % TWO_PI;
  }

  function getSliceColor(index, total) {
    if (total > 1 && index === total - 1 && index % SLICE_PALETTE.length === 0) {
      return SLICE_PALETTE[2];
    }
    return SLICE_PALETTE[index % SLICE_PALETTE.length];
  }

  function prefersReducedMotion() {
    return typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // DOM References
  const el = {
    sceneBar: document.getElementById("scene-bar"),
    soundToggle: document.getElementById("sound-toggle"),
    soundLabel: document.getElementById("sound-label"),
    shareBtn: document.getElementById("share-btn"),
    wheelStage: document.getElementById("wheel-stage"),
    wheelPointer: document.getElementById("wheel-pointer"),
    wheelCanvas: document.getElementById("wheel-canvas"),
    confettiCanvas: document.getElementById("confetti-canvas"),
    spinBtn: document.getElementById("spin-btn"),
    spinBtnText: document.getElementById("spin-btn-text"),
    resultBanner: document.getElementById("result-banner"),
    resultEyebrow: document.getElementById("result-eyebrow"),
    resultTitle: document.getElementById("result-title"),
    resultSub: document.getElementById("result-sub"),
    resultActions: document.getElementById("result-actions"),
    spinAgainBtn: document.getElementById("spin-again-btn"),
    excludeRespinBtn: document.getElementById("exclude-respin-btn"),
    copyResultBtn: document.getElementById("copy-result-btn"),
    panelTitle: document.getElementById("panel-title"),
    activeCount: document.getElementById("active-count"),
    restoreExcludedBtn: document.getElementById("restore-excluded-btn"),
    resetSceneBtn: document.getElementById("reset-scene-btn"),
    addForm: document.getElementById("add-form"),
    addInput: document.getElementById("add-input"),
    addSubmit: document.getElementById("add-submit"),
    editorHint: document.getElementById("editor-hint"),
    optionList: document.getElementById("option-list"),
    historyList: document.getElementById("history-list"),
    clearHistoryBtn: document.getElementById("clear-history-btn"),
    toast: document.getElementById("toast")
  };

  let state = hydrateState();
  let rotation = -Math.PI / 2;
  let isSpinning = false;
  let winningItemId = null;
  let lastWinner = null;
  let pointerTilt = 0;
  let pointerAnimId = null;
  let spinAnimId = null;
  let confettiAnimId = null;
  let confettiParticles = [];
  let toastTimer = null;
  let hintTimer = null;
  let audioCtx = null;
  let wheelSize = 420;
  let dpr = 1;

  const ctx = el.wheelCanvas.getContext("2d");
  const confettiCtx = el.confettiCanvas.getContext("2d");

  function getCurrentScene() {
    return state.scenes[state.activeSceneId] || state.scenes.eat;
  }

  function getActiveItems(scene) {
    return (scene || getCurrentScene()).items.filter((item) => item.enabled);
  }

  function buildGeometry(activeItems) {
    const totalWeight = activeItems.reduce((sum, item) => sum + item.weight, 0);
    const cumAngles = [0];
    let acc = 0;
    for (let i = 0; i < activeItems.length; i++) {
      acc += (activeItems[i].weight / totalWeight) * TWO_PI;
      cumAngles.push(i === activeItems.length - 1 ? TWO_PI : acc);
    }
    return { totalWeight, cumAngles };
  }

  function getIndexAtRotation(rot, activeItems, cumAngles) {
    if (!activeItems.length) return -1;
    const local = normAngle(-Math.PI / 2 - rot);
    for (let i = 0; i < activeItems.length; i++) {
      if (local >= cumAngles[i] && local < cumAngles[i + 1]) {
        return i;
      }
    }
    return activeItems.length - 1;
  }

  // Audio Synthesis
  function ensureAudio() {
    if (!state.soundEnabled) return null;
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return null;
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (_err) {
      return null;
    }
  }

  function playTick(speedRatio) {
    if (!state.soundEnabled) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      const startFreq = 720 + Math.min(1, Math.max(0, speedRatio)) * 380;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.02);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.024);
    } catch (_err) {
      // Ignore audio errors
    }
  }

  function playWinChime() {
    if (!state.soundEnabled) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const notes = [523.25, 783.99];
      notes.forEach(function (freq, idx) {
        const start = now + idx * 0.095;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    } catch (_err) {
      // Ignore audio errors
    }
  }

  // Toast & Hint
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove("is-visible");
    }, 2400);
  }

  function showHint(msg, isWarning) {
    el.editorHint.textContent = msg;
    el.editorHint.classList.toggle("is-warning", Boolean(isWarning));
    if (hintTimer) clearTimeout(hintTimer);
    if (isWarning) {
      hintTimer = setTimeout(function () {
        el.editorHint.textContent = "点击文字可编辑，点击右侧权重可调节出现概率";
        el.editorHint.classList.remove("is-warning");
      }, 2800);
    }
  }

  // Pointer Spring Animation
  function flickPointer() {
    if (prefersReducedMotion()) return;
    pointerTilt = -22;
    if (!pointerAnimId) {
      const step = function () {
        pointerTilt *= 0.8;
        if (Math.abs(pointerTilt) < 0.35) {
          pointerTilt = 0;
          el.wheelPointer.style.transform = "rotate(0deg)";
          pointerAnimId = null;
          return;
        }
        el.wheelPointer.style.transform = "rotate(" + pointerTilt.toFixed(2) + "deg)";
        pointerAnimId = requestAnimationFrame(step);
      };
      pointerAnimId = requestAnimationFrame(step);
    }
  }

  // Confetti
  function launchConfetti() {
    if (prefersReducedMotion()) return;
    const width = el.confettiCanvas.width / dpr;
    const height = el.confettiCanvas.height / dpr;
    const cx = width / 2;
    const cy = height * 0.28;
    const colors = ["#E05A47", "#F3C969", "#4F8A6E", "#E88D4F", "#3D5A73", "#FFFDF9"];

    confettiParticles = [];
    for (let i = 0; i < 42; i++) {
      const angle = -Math.PI + rand() * Math.PI * 2;
      const speed = 2.4 + rand() * 5.6;
      confettiParticles.push({
        x: cx + (rand() - 0.5) * 32,
        y: cy + (rand() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.6,
        size: 5 + rand() * 4.5,
        rot: rand() * TWO_PI,
        vRot: (rand() - 0.5) * 0.24,
        color: colors[i % colors.length],
        life: 1
      });
    }

    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    const drawConfetti = function () {
      confettiCtx.save();
      confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      confettiCtx.clearRect(0, 0, width, height);
      let alive = false;
      for (const p of confettiParticles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16;
        p.vx *= 0.985;
        p.rot += p.vRot;
        p.life -= 0.014;
        if (p.life > 0) {
          alive = true;
          confettiCtx.save();
          confettiCtx.globalAlpha = Math.max(0, Math.min(1, p.life));
          confettiCtx.translate(p.x, p.y);
          confettiCtx.rotate(p.rot);
          confettiCtx.fillStyle = p.color;
          confettiCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
          confettiCtx.restore();
        }
      }
      confettiCtx.restore();
      if (alive) {
        confettiAnimId = requestAnimationFrame(drawConfetti);
      } else {
        confettiCtx.clearRect(0, 0, el.confettiCanvas.width, el.confettiCanvas.height);
        confettiAnimId = null;
      }
    };
    confettiAnimId = requestAnimationFrame(drawConfetti);
  }

  // Wheel Canvas Rendering
  function truncateCanvasText(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const candidate = text.slice(0, mid) + "…";
      if (ctx.measureText(candidate).width <= maxWidth) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    return lo > 0 ? text.slice(0, lo) + "…" : "…";
  }

  function drawWheel() {
    const size = wheelSize;
    if (!size) return;

    const scene = getCurrentScene();
    const activeItems = getActiveItems(scene);
    const { cumAngles } = buildGeometry(activeItems);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const outerR = size / 2 - 4;
    const rimThickness = Math.max(12, Math.round(size * 0.036));
    const sliceR = outerR - rimThickness;
    const hubR = Math.max(32, size * 0.115);

    // Outer espresso bezel
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, TWO_PI);
    ctx.fillStyle = "#2C221C";
    ctx.fill();

    // Subtle brass trim ring
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 2.5, 0, TWO_PI);
    ctx.strokeStyle = "rgba(212, 168, 95, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner slice plate background
    ctx.beginPath();
    ctx.arc(cx, cy, sliceR, 0, TWO_PI);
    ctx.fillStyle = "#FAF6F0";
    ctx.fill();

    // Draw slices
    const total = activeItems.length;
    for (let i = 0; i < total; i++) {
      const startAngle = rotation + cumAngles[i];
      const endAngle = rotation + cumAngles[i + 1];
      const span = endAngle - startAngle;
      const midAngle = (startAngle + endAngle) / 2;
      const color = getSliceColor(i, total);
      const isWinner = !isSpinning && winningItemId && activeItems[i].id === winningItemId;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, sliceR, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = color.bg;
      ctx.fill();

      if (isWinner) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, sliceR, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = "rgba(255, 253, 249, 0.18)";
        ctx.fill();
        ctx.strokeStyle = "#FFFDF9";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // Slice divider
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(startAngle) * sliceR, cy + Math.sin(startAngle) * sliceR);
      ctx.strokeStyle = "rgba(250, 246, 240, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Label rendering along radial axis
      const textInnerR = hubR + Math.max(14, size * 0.042);
      const textOuterR = sliceR - Math.max(14, size * 0.04);
      const midR = (textInnerR + textOuterR) * 0.52;
      const maxTextWidth = Math.max(36, textOuterR - textInnerR);
      const arcHeight = 2 * midR * Math.sin(Math.min(span, Math.PI * 0.8) / 2) * 0.72;
      const baseFont = total <= 6 ? 15.5 : total <= 10 ? 14 : 12.5;
      const scaleFactor = size < 360 ? 0.88 : 1;
      const fontSize = Math.max(10.5, Math.min(baseFont * scaleFactor, arcHeight));

      ctx.save();
      ctx.translate(cx, cy);
      const normMid = normAngle(midAngle);
      const flipText = normMid > Math.PI / 2 && normMid < Math.PI * 1.5;
      ctx.rotate(flipText ? midAngle + Math.PI : midAngle);
      const drawX = flipText ? -midR : midR;

      ctx.font = "600 " + fontSize.toFixed(1) + 'px "Noto Sans SC", "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle = color.fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const labelText = truncateCanvasText(activeItems[i].label, maxTextWidth);
      ctx.fillText(labelText, drawX, 0);
      ctx.restore();
    }

    // Inner rim shadow ring for depth
    const rimShadow = ctx.createRadialGradient(cx, cy, sliceR - 14, cx, cy, sliceR);
    rimShadow.addColorStop(0, "rgba(31, 26, 23, 0)");
    rimShadow.addColorStop(1, "rgba(31, 26, 23, 0.16)");
    ctx.beginPath();
    ctx.arc(cx, cy, sliceR, 0, TWO_PI);
    ctx.fillStyle = rimShadow;
    ctx.fill();

    // Rim pegs at every slice boundary
    const pegRadius = Math.max(2.4, size * 0.0075);
    const pegOrbit = sliceR + rimThickness * 0.48;
    for (let i = 0; i < total; i++) {
      const a = rotation + cumAngles[i];
      const px = cx + Math.cos(a) * pegOrbit;
      const py = cy + Math.sin(a) * pegOrbit;
      ctx.beginPath();
      ctx.arc(px, py, pegRadius, 0, TWO_PI);
      ctx.fillStyle = "#E9C985";
      ctx.fill();
      ctx.strokeStyle = "#8A6526";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    ctx.restore();
  }

  function resizeCanvases() {
    const rect = el.wheelStage.getBoundingClientRect();
    const size = Math.max(240, Math.round(rect.width));
    if (!size) return;
    wheelSize = size;
    dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));

    el.wheelCanvas.width = Math.round(size * dpr);
    el.wheelCanvas.height = Math.round(size * dpr);

    const cRect = el.confettiCanvas.getBoundingClientRect();
    el.confettiCanvas.width = Math.round(Math.max(size, cRect.width) * dpr);
    el.confettiCanvas.height = Math.round(Math.max(size, cRect.height) * dpr);

    drawWheel();
  }

  // Spin Execution
  function startSpin() {
    if (isSpinning) return;
    const scene = getCurrentScene();
    const activeItems = getActiveItems(scene);
    if (activeItems.length < 2) {
      showHint("至少需要保留 2 个生效选项才能转动转盘", true);
      return;
    }

    ensureAudio();
    isSpinning = true;
    winningItemId = null;
    updateInteractiveLock();

    const { totalWeight, cumAngles } = buildGeometry(activeItems);

    // Weighted fair pick
    let r = rand() * totalWeight;
    let targetIdx = activeItems.length - 1;
    for (let i = 0; i < activeItems.length; i++) {
      r -= activeItems[i].weight;
      if (r <= 0) {
        targetIdx = i;
        break;
      }
    }

    const sliceSpan = cumAngles[targetIdx + 1] - cumAngles[targetIdx];
    const targetLocal = cumAngles[targetIdx] + sliceSpan * (0.14 + rand() * 0.72);
    const desiredMod = normAngle(-Math.PI / 2 - targetLocal);
    const currentMod = normAngle(rotation);
    const deltaMod = normAngle(desiredMod - currentMod);
    const extraSpins = prefersReducedMotion() ? 1 : 5 + Math.floor(rand() * 3);
    const startRotation = rotation;
    const totalDelta = extraSpins * TWO_PI + deltaMod;
    const duration = prefersReducedMotion() ? 380 : 4400;
    const startTime = performance.now();

    let lastPassingIdx = getIndexAtRotation(rotation, activeItems, cumAngles);
    setBannerSpinning(activeItems[lastPassingIdx].label);

    const frame = function (now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4.5);
      rotation = startRotation + totalDelta * eased;

      const currentIdx = getIndexAtRotation(rotation, activeItems, cumAngles);
      if (currentIdx !== lastPassingIdx) {
        lastPassingIdx = currentIdx;
        setBannerSpinning(activeItems[currentIdx].label);
        flickPointer();
        playTick(1 - t);
      }

      drawWheel();

      if (t < 1) {
        spinAnimId = requestAnimationFrame(frame);
      } else {
        spinAnimId = null;
        isSpinning = false;
        const winnerIdx = getIndexAtRotation(rotation, activeItems, cumAngles);
        const winner = activeItems[winnerIdx];
        winningItemId = winner.id;
        lastWinner = { sceneId: scene.id, sceneTitle: scene.title, item: winner };

        recordHistory(scene.title, winner.label);
        setBannerLanded(scene, winner);
        updateInteractiveLock();
        drawWheel();
        renderHistory();
        playWinChime();
        launchConfetti();
      }
    };

    spinAnimId = requestAnimationFrame(frame);
  }

  function recordHistory(sceneTitle, label) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    state.history.unshift({
      id: uid(),
      sceneTitle: sceneTitle,
      label: label,
      time: hh + ":" + mm
    });
    state.history = state.history.slice(0, MAX_HISTORY);
    persistState();
  }

  // Banner States
  function setBannerIdle() {
    el.resultBanner.dataset.state = "idle";
    el.resultEyebrow.textContent = "准备就绪";
    el.resultTitle.textContent = "点中心「开始」或按 Space 键开转";
    el.resultSub.textContent = "也可以在右侧增减备选或调整权重";
    el.resultActions.hidden = true;
  }

  function setBannerSpinning(currentLabel) {
    el.resultBanner.dataset.state = "spinning";
    el.resultEyebrow.textContent = "正在决定";
    el.resultTitle.textContent = currentLabel + "…";
    el.resultSub.textContent = "指针即将停下";
    el.resultActions.hidden = true;
  }

  function setBannerLanded(scene, winner) {
    const def = DEFAULT_SCENES[scene.id];
    const subCopy = def ? def.landedSub : "就决定是它了！";
    const activeCount = getActiveItems(scene).length;

    el.resultBanner.dataset.state = "landed";
    el.resultEyebrow.textContent = scene.title + " · 结果出炉";
    el.resultTitle.textContent = winner.label;
    el.resultSub.textContent = subCopy;
    el.resultActions.hidden = false;
    el.excludeRespinBtn.disabled = activeCount <= 2;
    el.excludeRespinBtn.title = activeCount <= 2
      ? "至少需保留 2 项才能继续排除"
      : "暂时禁用该选项并立刻再转一次";
  }

  function updateInteractiveLock() {
    el.spinBtn.disabled = isSpinning;
    el.spinBtnText.textContent = isSpinning ? "旋转中" : "开始";
    el.addInput.disabled = isSpinning;
    el.addSubmit.disabled = isSpinning;
    el.resetSceneBtn.disabled = isSpinning;
    el.restoreExcludedBtn.disabled = isSpinning;

    const tabs = el.sceneBar.querySelectorAll(".scene-tab");
    tabs.forEach(function (tab) {
      tab.disabled = isSpinning;
    });

    const rowControls = el.optionList.querySelectorAll("button, input");
    rowControls.forEach(function (ctrl) {
      ctrl.disabled = isSpinning;
    });
  }

  // Rendering UI
  function renderSceneTabs() {
    const tabs = el.sceneBar.querySelectorAll(".scene-tab");
    tabs.forEach(function (tab) {
      const id = tab.dataset.scene;
      tab.classList.toggle("is-active", id === state.activeSceneId);
      if (id === "custom" && state.scenes.custom.title !== "自定义") {
        tab.textContent = state.scenes.custom.title;
      } else if (DEFAULT_SCENES[id]) {
        tab.textContent = DEFAULT_SCENES[id].title;
      }
    });
  }

  function renderSoundToggle() {
    el.soundToggle.setAttribute("aria-pressed", state.soundEnabled ? "true" : "false");
    el.soundLabel.textContent = state.soundEnabled ? "音效已开" : "音效已关";
  }

  function renderOptionList() {
    const scene = getCurrentScene();
    const activeItems = getActiveItems(scene);
    const disabledCount = scene.items.length - activeItems.length;

    el.panelTitle.textContent = scene.title;
    el.activeCount.textContent = activeItems.length + " 项生效";
    el.restoreExcludedBtn.hidden = disabledCount === 0;

    // Map active items to their actual wheel slice color
    const activeColorMap = new Map();
    activeItems.forEach(function (item, idx) {
      activeColorMap.set(item.id, getSliceColor(idx, activeItems.length).bg);
    });

    el.optionList.innerHTML = "";
    const fragment = document.createDocumentFragment();

    scene.items.forEach(function (item) {
      const li = document.createElement("li");
      li.className = "option-row" + (item.enabled ? "" : " is-disabled");
      li.dataset.id = item.id;

      // Enable/Disable toggle
      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "option-toggle";
      toggleBtn.setAttribute("aria-pressed", item.enabled ? "true" : "false");
      toggleBtn.setAttribute("aria-label", (item.enabled ? "暂时排除 " : "恢复启用 ") + item.label);
      toggleBtn.title = item.enabled ? "点击暂时排除此项" : "点击恢复启用";
      toggleBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="3.5 8.5 6.5 11.5 12.5 4.5"></polyline></svg>';
      toggleBtn.addEventListener("click", function () {
        toggleItemEnabled(item.id);
      });

      // Swatch dot
      const swatch = document.createElement("span");
      swatch.className = "option-swatch";
      swatch.style.backgroundColor = activeColorMap.get(item.id) || "#D6CEC4";

      // Label wrap (click to inline edit)
      const labelWrap = document.createElement("div");
      labelWrap.className = "option-label-wrap";

      const labelBtn = document.createElement("button");
      labelBtn.type = "button";
      labelBtn.className = "option-label-btn";
      labelBtn.textContent = item.label;
      labelBtn.title = item.label + "（点击编辑）";
      labelBtn.addEventListener("click", function () {
        beginInlineEdit(li, labelWrap, item);
      });
      labelWrap.appendChild(labelBtn);

      // Weight button
      const weightBtn = document.createElement("button");
      weightBtn.type = "button";
      weightBtn.className = "option-weight";
      weightBtn.dataset.weight = String(item.weight);
      weightBtn.textContent = "×" + item.weight;
      weightBtn.title = "当前权重 ×" + item.weight + "，点击切换（×1 → ×2 → ×3）";
      weightBtn.setAttribute("aria-label", item.label + " 权重 ×" + item.weight);
      weightBtn.addEventListener("click", function () {
        cycleItemWeight(item.id);
      });

      // Delete button
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "option-delete";
      delBtn.textContent = "×";
      delBtn.title = "删除 " + item.label;
      delBtn.setAttribute("aria-label", "删除 " + item.label);
      delBtn.addEventListener("click", function () {
        deleteItem(item.id);
      });

      li.appendChild(toggleBtn);
      li.appendChild(swatch);
      li.appendChild(labelWrap);
      li.appendChild(weightBtn);
      li.appendChild(delBtn);
      fragment.appendChild(li);
    });

    el.optionList.appendChild(fragment);
    updateInteractiveLock();
  }

  function beginInlineEdit(li, labelWrap, item) {
    if (isSpinning) return;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "option-edit-input";
    input.maxLength = MAX_LABEL_LENGTH;
    input.value = item.label;
    input.setAttribute("aria-label", "编辑选项名称");

    labelWrap.innerHTML = "";
    labelWrap.appendChild(input);
    input.focus();
    input.select();

    let finished = false;
    const commit = function (save) {
      if (finished) return;
      finished = true;
      if (save) {
        const nextVal = input.value.trim().slice(0, MAX_LABEL_LENGTH);
        if (nextVal && nextVal !== item.label) {
          item.label = nextVal;
          persistState();
          drawWheel();
        }
      }
      renderOptionList();
    };

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        commit(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        commit(false);
      }
    });

    input.addEventListener("blur", function () {
      commit(true);
    });
  }

  function renderHistory() {
    el.historyList.innerHTML = "";
    if (!state.history.length) {
      el.clearHistoryBtn.hidden = true;
      const empty = document.createElement("li");
      empty.className = "history-empty";
      empty.textContent = "还没有抽中记录，先转一次试试";
      el.historyList.appendChild(empty);
      return;
    }

    el.clearHistoryBtn.hidden = false;
    const fragment = document.createDocumentFragment();
    state.history.slice(0, DISPLAY_HISTORY).forEach(function (entry) {
      const li = document.createElement("li");
      li.className = "history-item";

      const main = document.createElement("div");
      main.className = "history-main";

      const sceneTag = document.createElement("span");
      sceneTag.className = "history-scene";
      sceneTag.textContent = entry.sceneTitle;

      const label = document.createElement("span");
      label.className = "history-label";
      label.textContent = entry.label;

      const time = document.createElement("span");
      time.className = "history-time";
      time.textContent = entry.time || "";

      main.appendChild(sceneTag);
      main.appendChild(label);
      li.appendChild(main);
      li.appendChild(time);
      fragment.appendChild(li);
    });
    el.historyList.appendChild(fragment);
  }

  // State Mutations
  function switchScene(sceneId) {
    if (isSpinning || !state.scenes[sceneId]) return;
    state.activeSceneId = sceneId;
    winningItemId = null;
    lastWinner = null;
    persistState();
    renderSceneTabs();
    renderOptionList();
    setBannerIdle();
    drawWheel();
  }

  function toggleItemEnabled(itemId) {
    if (isSpinning) return;
    const scene = getCurrentScene();
    const target = scene.items.find((i) => i.id === itemId);
    if (!target) return;

    const activeCount = getActiveItems(scene).length;
    if (target.enabled && activeCount <= 2) {
      showHint("至少需保留 2 个生效选项才能转动转盘", true);
      return;
    }

    target.enabled = !target.enabled;
    if (!target.enabled && winningItemId === target.id) {
      winningItemId = null;
    }
    persistState();
    renderOptionList();
    drawWheel();
  }

  function cycleItemWeight(itemId) {
    if (isSpinning) return;
    const scene = getCurrentScene();
    const target = scene.items.find((i) => i.id === itemId);
    if (!target) return;
    target.weight = target.weight >= 3 ? 1 : target.weight + 1;
    persistState();
    renderOptionList();
    drawWheel();
  }

  function deleteItem(itemId) {
    if (isSpinning) return;
    const scene = getCurrentScene();
    const target = scene.items.find((i) => i.id === itemId);
    if (!target) return;

    const activeAfter = scene.items.filter((i) => i.id !== itemId && i.enabled).length;
    if (activeAfter < 2) {
      showHint("至少需保留 2 个生效选项才能转动转盘", true);
      return;
    }

    scene.items = scene.items.filter((i) => i.id !== itemId);
    if (winningItemId === itemId) winningItemId = null;
    persistState();
    renderOptionList();
    drawWheel();
  }

  function addOptionsFromText(rawText) {
    if (isSpinning) return;
    const tokens = rawText
      .split(/[\n,，、]+/)
      .map((s) => s.trim().slice(0, MAX_LABEL_LENGTH))
      .filter(Boolean);

    if (!tokens.length) return;

    const scene = getCurrentScene();
    const existingSet = new Set(scene.items.map((i) => i.label));
    let addedCount = 0;

    tokens.forEach(function (label) {
      if (!existingSet.has(label)) {
        existingSet.add(label);
        scene.items.unshift(makeItem(label, 1, true));
        addedCount += 1;
      }
    });

    if (addedCount === 0) {
      showHint("选项已经在当前清单里了", true);
      return;
    }

    winningItemId = null;
    persistState();
    renderOptionList();
    drawWheel();
    showToast("已添加 " + addedCount + " 个选项");
  }

  function restoreExcluded() {
    if (isSpinning) return;
    const scene = getCurrentScene();
    scene.items.forEach(function (item) {
      item.enabled = true;
    });
    persistState();
    renderOptionList();
    drawWheel();
    showToast("已恢复全部备选项");
  }

  function resetCurrentScene() {
    if (isSpinning) return;
    const id = state.activeSceneId;
    const def = DEFAULT_SCENES[id];
    if (!def) return;
    state.scenes[id] = {
      id: def.id,
      title: def.title,
      items: def.items.map((label) => makeItem(label, 1, true))
    };
    winningItemId = null;
    lastWinner = null;
    persistState();
    renderSceneTabs();
    renderOptionList();
    setBannerIdle();
    drawWheel();
    showToast("已恢复「" + def.title + "」默认清单");
  }

  // URL Share Encoding (UTF-8 safe Base64URL)
  function encodeSharePayload(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeSharePayload(encoded) {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "===".slice((base64.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function shareCurrentWheel() {
    const scene = getCurrentScene();
    const payload = {
      t: scene.title,
      i: scene.items.map((it) => [it.label, it.weight, it.enabled ? 1 : 0])
    };
    try {
      const encoded = encodeSharePayload(payload);
      const nextHash = "#share=" + encoded;
      if (window.location.hash !== nextHash) {
        try {
          window.history.replaceState(null, "", nextHash);
        } catch (_e) {
          window.location.hash = nextHash;
        }
      }
      const shareUrl = window.location.href;
      copyText(shareUrl, "已复制分享链接，发给朋友即可打开同款转盘");
    } catch (_err) {
      showToast("生成分享链接失败，请稍后重试");
    }
  }

  function tryLoadShareHash() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#share=")) return false;
    const raw = hash.slice("#share=".length);
    if (!raw) return false;
    try {
      const data = decodeSharePayload(raw);
      if (!data || !Array.isArray(data.i) || data.i.length < 2) return false;

      const parsedItems = data.i
        .filter((row) => Array.isArray(row) && typeof row[0] === "string" && row[0].trim())
        .map((row) => makeItem(row[0], row[1], row[2] !== 0));

      const activeParsed = parsedItems.filter((it) => it.enabled);
      if (parsedItems.length < 2 || activeParsed.length < 2) return false;

      const sharedTitle = typeof data.t === "string" && data.t.trim()
        ? data.t.trim().slice(0, 20)
        : "分享清单";

      state.scenes.custom = {
        id: "custom",
        title: sharedTitle === "自定义" ? "自定义" : "分享 · " + sharedTitle.replace(/^分享 · /, ""),
        items: parsedItems
      };
      state.activeSceneId = "custom";
      winningItemId = null;
      lastWinner = null;
      persistState();
      return true;
    } catch (_err) {
      return false;
    }
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg);
      }).catch(function () {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      showToast(successMsg);
    } catch (_err) {
      showToast("浏览器限制剪贴板，请手动复制");
    }
  }

  // Event Listeners
  el.sceneBar.addEventListener("click", function (e) {
    const btn = e.target.closest(".scene-tab");
    if (!btn || !btn.dataset.scene) return;
    switchScene(btn.dataset.scene);
  });

  el.soundToggle.addEventListener("click", function () {
    state.soundEnabled = !state.soundEnabled;
    persistState();
    renderSoundToggle();
    if (state.soundEnabled) {
      ensureAudio();
      playTick(0.6);
    }
  });

  el.shareBtn.addEventListener("click", shareCurrentWheel);

  el.spinBtn.addEventListener("click", startSpin);

  el.spinAgainBtn.addEventListener("click", startSpin);

  el.excludeRespinBtn.addEventListener("click", function () {
    if (isSpinning || !lastWinner) return;
    const scene = getCurrentScene();
    const activeCount = getActiveItems(scene).length;
    if (activeCount <= 2) {
      showHint("至少需保留 2 项才能继续排除", true);
      return;
    }
    const target = scene.items.find((i) => i.id === lastWinner.item.id);
    if (target) {
      target.enabled = false;
      persistState();
      renderOptionList();
      drawWheel();
    }
    startSpin();
  });

  el.copyResultBtn.addEventListener("click", function () {
    if (!lastWinner) return;
    copyText("【" + lastWinner.sceneTitle + "】转盘结果：" + lastWinner.item.label, "已复制结果：" + lastWinner.item.label);
  });

  el.addForm.addEventListener("submit", function (e) {
    e.preventDefault();
    const val = el.addInput.value.trim();
    if (!val) return;
    addOptionsFromText(val);
    el.addInput.value = "";
  });

  el.restoreExcludedBtn.addEventListener("click", restoreExcluded);

  el.resetSceneBtn.addEventListener("click", resetCurrentScene);

  el.clearHistoryBtn.addEventListener("click", function () {
    state.history = [];
    persistState();
    renderHistory();
    showToast("已清空抽中记录");
  });

  document.addEventListener("keydown", function (e) {
    if (e.code !== "Space") return;
    const active = document.activeElement;
    if (active && (
      active.tagName === "INPUT" ||
      active.tagName === "TEXTAREA" ||
      active.isContentEditable
    )) {
      return;
    }
    if (active && active.tagName === "BUTTON") {
      // Allow Space on focused non-spin buttons to trigger their button click normally
      if (active.id !== "spin-btn") return;
    }
    e.preventDefault();
    startSpin();
  });

  window.addEventListener("hashchange", function () {
    if (tryLoadShareHash()) {
      renderSceneTabs();
      renderOptionList();
      setBannerIdle();
      drawWheel();
      showToast("已加载分享的转盘清单");
    }
  });

  // Init
  const loadedShare = tryLoadShareHash();
  renderSceneTabs();
  renderSoundToggle();
  renderOptionList();
  renderHistory();
  setBannerIdle();
  resizeCanvases();

  if (loadedShare) {
    showToast("已加载分享的转盘清单");
  }

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(function () {
      resizeCanvases();
    });
    ro.observe(el.wheelStage);
  } else {
    window.addEventListener("resize", resizeCanvases);
  }
})();
