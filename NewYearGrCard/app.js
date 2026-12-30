/* =========================================================
   New Year 2027 · A Keepsake Card
   Vanilla JavaScript — no frameworks
   ========================================================= */
(() => {
  "use strict";

  /* ---------- 1. Shared helpers & state ---------- */
  const html = document.documentElement;
  const body = document.body;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rand = (min, max) => Math.random() * (max - min) + min;
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const pad2 = (value) => String(Math.max(0, value)).padStart(2, "0");
  const TAU = Math.PI * 2;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const TARGET = new Date(2027, 0, 1, 0, 0, 0, 0);

  const state = {
    isOpen: false,
    loaderDone: false,
    firedNewYear: false,
    autoFireworksStarted: false,
  };

  let fireworks = null;
  let ambient = null;
  let cursor = null;
  let music = null;
  let revealObserver = null;
  let revealsBound = false;
  let toastTimer = 0;

  const hexCache = new Map();
  function hexToRgb(hex) {
    if (hexCache.has(hex)) return hexCache.get(hex);
    const clean = hex.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const value = parseInt(full, 16);
    const rgb = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    hexCache.set(hex, rgb);
    return rgb;
  }

  function rgba(hex, alpha) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function showToast(message, duration = 3400) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), duration);
  }

  /* ---------- 2. Loading screen ---------- */
  function finishLoader() {
    if (state.loaderDone) return;
    state.loaderDone = true;
    const loader = $("#loader");
    if (loader) {
      loader.classList.add("is-done");
      window.setTimeout(() => loader.remove(), 950);
    }
    body.classList.remove("is-loading");
    body.classList.add("is-ready");
  }

  function initLoader() {
    const started = performance.now();
    let loaded = document.readyState === "complete";
    if (!loaded) {
      window.addEventListener("load", () => {
        loaded = true;
        const wait = Math.max(0, 850 - (performance.now() - started));
        window.setTimeout(finishLoader, wait);
      }, { once: true });
    }
    // Never keep a visitor waiting on a slow network or a font request.
    window.setTimeout(finishLoader, loaded ? 700 : 2300);
  }

  /* ---------- 3. Real-time countdown ---------- */
  const countdownRoots = $$("[data-countdown]").map((root) => ({
    root,
    days: $('[data-unit="days"]', root),
    hours: $('[data-unit="hours"]', root),
    minutes: $('[data-unit="minutes"]', root),
    seconds: $('[data-unit="seconds"]', root),
  }));
  const countdownLabels = $$("[data-countdown-label]");

  function updateCountdown() {
    const now = new Date();
    let diff = TARGET.getTime() - now.getTime();
    const ended = diff <= 0;
    diff = Math.max(0, diff);

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    countdownRoots.forEach((item) => {
      if (item.days) item.days.textContent = pad2(days);
      if (item.hours) item.hours.textContent = pad2(hours);
      if (item.minutes) item.minutes.textContent = pad2(minutes);
      if (item.seconds) item.seconds.textContent = pad2(seconds);
      item.root.classList.toggle("is-ended", ended);
    });

    countdownLabels.forEach((label) => {
      label.textContent = ended ? "Welcome to 2027" : "2027 arrives in";
    });

    if (ended && !state.firedNewYear) {
      state.firedNewYear = true;
      if (state.isOpen && fireworks) {
        window.setTimeout(() => launchFinale(), 120);
      }
    }
  }

  function initCountdown() {
    updateCountdown();
    window.setInterval(updateCountdown, 250);
  }

  /* ---------- 4. Firework choreography ---------- */
  function launchFinale(origin) {
    if (!fireworks) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const sequence = [
      [0.5, 0.28], [0.22, 0.4], [0.78, 0.34], [0.36, 0.2],
      [0.66, 0.46], [0.12, 0.28], [0.88, 0.26], [0.5, 0.15],
    ];
    let delay = 0;

    if (origin) {
      fireworks.launchRocket(origin.x, clamp(origin.y, h * 0.12, h * 0.68));
      delay = 170;
    }

    sequence.forEach(([tx, ty], index) => {
      window.setTimeout(() => {
        if (!state.isOpen) return;
        fireworks.launchRocket(tx * w + rand(-w * 0.04, w * 0.04), ty * h);
      }, delay + index * 170 + rand(0, 90));
    });

    window.setTimeout(() => fireworks.addConfetti(90), Math.max(220, delay));
    fireworks.autoTimer = 6600;
  }

  function initSkyTap() {
    const interactive = "a, button, input, label, select, textarea, .greeting-card, .glass, .nav, .music-toggle, .toast, .sky-hint";

    document.addEventListener("pointerdown", (event) => {
      if (!state.isOpen || !fireworks) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target.closest(interactive)) return;

      const y = clamp(event.clientY, window.innerHeight * 0.1, window.innerHeight * 0.7);
      fireworks.launchRocket(event.clientX, y);
      fireworks.autoTimer = Math.max(fireworks.autoTimer, 4200);
      hideSkyHint();
      if (cursor) cursor.burst(event.clientX, event.clientY);
    }, { passive: true });

    $$("[data-fireworks]").forEach((button) => {
      button.addEventListener("click", (event) => {
        const rect = button.getBoundingClientRect();
        const fromKeyboard = event.detail === 0;
        const origin = fromKeyboard
          ? { x: window.innerWidth * 0.5, y: window.innerHeight * 0.34 }
          : { x: event.clientX || rect.left + rect.width / 2, y: event.clientY || rect.top };
        launchFinale(origin);
        hideSkyHint();
        if (cursor) cursor.burst(origin.x, origin.y, 10);
      });
    });
  }

  let skyHintTimer = 0;
  function hideSkyHint() {
    const hint = $("#sky-hint");
    if (hint) hint.classList.add("is-hidden");
    window.clearTimeout(skyHintTimer);
  }

  function scheduleSkyHint() {
    const hint = $("#sky-hint");
    if (!hint) return;
    hint.classList.remove("is-hidden");
    window.clearTimeout(skyHintTimer);
    skyHintTimer = window.setTimeout(() => hint.classList.add("is-hidden"), 10500);
  }

  /* ---------- 5. Intro reveal & scroll animations ---------- */
  function initReveals() {
    if (revealsBound) return;
    revealsBound = true;
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window) || reducedMotion.matches) {
      items.forEach((item) => item.classList.add("in-view"));
      return;
    }
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -7% 0px" });
    items.forEach((item) => revealObserver.observe(item));
  }

  function openExperience() {
    if (state.isOpen) return;
    if (!state.loaderDone) finishLoader();
    state.isOpen = true;
    html.classList.add("is-open");
    html.classList.remove("is-locked");
    body.classList.remove("is-loading");

    const intro = $("#intro");
    const experience = $("#experience");
    if (intro) {
      intro.setAttribute("aria-hidden", "true");
      intro.inert = true;
    }
    if (experience) {
      experience.removeAttribute("aria-hidden");
      experience.inert = false;
    }

    window.scrollTo(0, 0);
    initReveals();

    window.setTimeout(() => {
      if (fireworks) fireworks.autoEnabled = true;
      launchFinale();
    }, 260);

    scheduleSkyHint();

    const hash = window.location.hash;
    if (hash && hash.length > 1) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        window.setTimeout(() => {
          target.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
        }, 950);
      }
    }
  }

  function initIntro() {
    const openButton = $("#open-btn");
    if (openButton) {
      openButton.addEventListener("click", () => {
        openExperience();
        if (cursor) cursor.burst(window.innerWidth / 2, window.innerHeight * 0.55, 12);
      });
    }
  }

  /* ---------- 6. Subtle scroll parallax ---------- */
  function initParallax() {
    const layers = $$(".parallax");
    if (!layers.length) return;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = state.isOpen && !reducedMotion.matches ? window.scrollY : 0;
      if (state.isOpen && window.scrollY > 140) {
        const hint = $("#sky-hint");
        if (hint && !hint.classList.contains("is-hidden")) hideSkyHint();
      }
      layers.forEach((layer) => {
        const speed = parseFloat(layer.dataset.speed || "0");
        layer.style.setProperty("--py", `${(y * speed).toFixed(1)}px`);
      });
    };

    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener("resize", update, { passive: true });
    update();
  }

  /* ---------- 7. Gentle 3D tilt + glass light ---------- */
  function initTilt() {
    if (!finePointer.matches || reducedMotion.matches) return;
    $$(".tilt").forEach((card) => {
      card.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") return;
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
        const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);
        const isBig = card.classList.contains("greeting-card");
        const strength = isBig ? 4.5 : 3.2;
        card.style.setProperty("--rx", `${((0.5 - py) * strength).toFixed(2)}deg`);
        card.style.setProperty("--ry", `${((px - 0.5) * strength * 1.15).toFixed(2)}deg`);
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        card.classList.add("is-tilting");
      });

      card.addEventListener("pointerleave", () => {
        card.classList.remove("is-tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--mx", card.classList.contains("greeting-card") ? "50%" : "50%");
        card.style.setProperty("--my", card.classList.contains("greeting-card") ? "15%" : "0%");
      });
    });
  }

  /* ---------- 8. Ambient night sky (canvas) ---------- */
  class Ambient {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.dust = [];
      this.stars = [];
      this.bokeh = [];
      this.sprites = this.buildSprites();
      this.resize = this.resize.bind(this);
      this.resize();
      window.addEventListener("resize", this.resize, { passive: true });
    }

    buildSprites() {
      const colors = [[247, 214, 150], [255, 244, 220], [188, 160, 255]];
      return colors.map(([r, g, b]) => {
        const sprite = document.createElement("canvas");
        sprite.width = sprite.height = 64;
        const c = sprite.getContext("2d");
        const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
        grad.addColorStop(0.22, `rgba(${r},${g},${b},.7)`);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},.16)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.fillStyle = grad;
        c.fillRect(0, 0, 64, 64);
        return sprite;
      });
    }

    resize() {
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.populate();
    }

    populate() {
      const area = this.w * this.h;
      const compact = this.w < 760;
      const density = compact ? 0.62 : 1;
      const dustCount = Math.round(clamp(area / 16000, 28, 100) * density);
      const starCount = Math.round(clamp(area / 13000, 36, 140) * density);
      const bokehCount = compact ? 4 : 8;

      this.dust = Array.from({ length: dustCount }, () => this.makeDust(true));
      this.stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: Math.random() * 1.25 + 0.25,
        base: Math.random() * 0.45 + 0.2,
        amp: Math.random() * 0.35 + 0.1,
        speed: Math.random() * 0.0012 + 0.0004,
        phase: Math.random() * TAU,
        sparkle: Math.random() < 0.13,
      }));
      this.bokeh = Array.from({ length: bokehCount }, () => ({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: Math.random() * 125 + 85,
        vx: (Math.random() - 0.5) * 0.006,
        vy: -(Math.random() * 0.008 + 0.003),
        alpha: Math.random() * 0.1 + 0.05,
        color: Math.random() < 0.62 ? 0 : 2,
        phase: Math.random() * TAU,
      }));
    }

    makeDust(randomY) {
      const roll = Math.random();
      return {
        x: Math.random() * this.w,
        y: randomY ? Math.random() * this.h : this.h + 20,
        r: Math.random() * 2.2 + 0.8,
        vy: Math.random() * 0.022 + 0.008,
        drift: Math.random() * 0.014 + 0.004,
        phase: Math.random() * TAU,
        wave: Math.random() * 0.35 + 0.12,
        alpha: Math.random() * 0.55 + 0.2,
        color: roll < 0.68 ? 0 : roll < 0.84 ? 1 : 2,
      };
    }

    update(dt) {
      if (!dt) return;
      for (const b of this.bokeh) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -b.r) { b.y = this.h + b.r; b.x = Math.random() * this.w; }
        if (b.x < -b.r) b.x = this.w + b.r;
        if (b.x > this.w + b.r) b.x = -b.r;
      }
      for (const p of this.dust) {
        p.y -= p.vy * dt;
        p.x += p.drift * dt;
        if (p.y < -24) { p.x = Math.random() * this.w; p.y = this.h + 20; }
        if (p.x > this.w + 24) p.x = -24;
        if (p.x < -24) p.x = this.w + 24;
      }
    }

    draw(now) {
      const c = this.ctx;
      if (!c) return;
      c.clearRect(0, 0, this.w, this.h);
      c.globalCompositeOperation = "lighter";

      for (const b of this.bokeh) {
        const alpha = b.alpha * (0.82 + 0.18 * Math.sin(now * 0.00025 + b.phase));
        const size = b.r * 2;
        c.globalAlpha = alpha;
        c.drawImage(this.sprites[b.color], b.x - b.r, b.y - b.r, size, size);
      }

      for (const s of this.stars) {
        const alpha = s.base + Math.sin(now * s.speed + s.phase) * s.amp;
        if (alpha <= 0.02) continue;
        c.globalAlpha = 1;
        c.fillStyle = s.sparkle ? `rgba(255,244,220,${alpha.toFixed(3)})` : `rgba(220,214,255,${alpha.toFixed(3)})`;
        if (s.sparkle) {
          c.fillRect(s.x - s.r * 3.4, s.y - 0.35, s.r * 6.8, 0.7);
          c.fillRect(s.x - 0.35, s.y - s.r * 3.4, 0.7, s.r * 6.8);
        } else {
          c.beginPath();
          c.arc(s.x, s.y, s.r, 0, TAU);
          c.fill();
        }
      }

      for (const p of this.dust) {
        const x = p.x + Math.sin(now * 0.0005 + p.phase) * p.wave * 10;
        const alpha = p.alpha * (0.62 + 0.38 * Math.sin(now * 0.001 + p.phase * 1.7));
        const size = p.r * 7.5;
        c.globalAlpha = Math.max(0, alpha);
        c.drawImage(this.sprites[p.color], x - size / 2, p.y - size / 2, size, size);
      }

      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
  }

  /* ---------- 9. Cursor sparkle trail ---------- */
  class CursorTrail {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.items = [];
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.sprite = this.buildSprite();
      this.resize = this.resize.bind(this);
      this.resize();
      window.addEventListener("resize", this.resize, { passive: true });
    }

    buildSprite() {
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 32;
      const c = sprite.getContext("2d");
      const grad = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, "rgba(255,248,226,1)");
      grad.addColorStop(0.25, "rgba(255,224,160,.75)");
      grad.addColorStop(0.6, "rgba(240,190,100,.16)");
      grad.addColorStop(1, "rgba(240,190,100,0)");
      c.fillStyle = grad;
      c.fillRect(0, 0, 32, 32);
      return sprite;
    }

    resize() {
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    spawn(x, y, count = 1) {
      for (let i = 0; i < count; i += 1) {
        if (this.items.length >= 46) return;
        this.items.push({
          x,
          y,
          vx: rand(-0.5, 0.5),
          vy: rand(-0.65, -0.1),
          size: rand(2.4, 5),
          life: 1,
          decay: rand(0.018, 0.03),
          gravity: 0.011,
        });
      }
    }

    update(dt) {
      const f = dt / 16.67;
      for (let i = this.items.length - 1; i >= 0; i -= 1) {
        const p = this.items[i];
        p.x += p.vx * f;
        p.y += p.vy * f;
        p.vy += p.gravity * f;
        p.life -= p.decay * f;
        if (p.life <= 0) this.items.splice(i, 1);
      }
    }

    draw() {
      const c = this.ctx;
      if (!c) return;
      c.clearRect(0, 0, this.w, this.h);
      if (!this.items.length) return;
      c.globalCompositeOperation = "lighter";
      for (const p of this.items) {
        const alpha = clamp(p.life * 1.4, 0, 1) * 0.82;
        const size = p.size * 3 * (0.55 + p.life * 0.45);
        c.globalAlpha = alpha;
        c.drawImage(this.sprite, p.x - size / 2, p.y - size / 2, size, size);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
  }

  /* ---------- 10. Custom desktop cursor ---------- */
  class CustomCursor {
    constructor(trail) {
      this.trail = trail;
      this.dot = $(".cursor-dot");
      this.ring = $(".cursor-ring");
      this.enabled = finePointer.matches && !reducedMotion.matches && !!this.dot && !!this.ring;
      this.active = false;
      this.x = window.innerWidth / 2;
      this.y = window.innerHeight / 2;
      this.rx = this.x;
      this.ry = this.y;
      this.lastSpark = 0;
      if (!this.enabled) return;
      this.bind();
    }

    bind() {
      document.addEventListener("pointermove", (event) => this.onMove(event), { passive: true });
      document.addEventListener("pointerover", (event) => this.onOver(event), { passive: true });
      document.addEventListener("pointerdown", (event) => this.onDown(event), { passive: true });
      const release = () => this.ring.classList.remove("is-down");
      document.addEventListener("pointerup", release, { passive: true });
      document.addEventListener("pointercancel", release, { passive: true });
      document.addEventListener("mouseleave", () => {
        this.active = false;
        html.classList.remove("has-cursor");
        this.ring.classList.remove("is-hover", "is-down");
      });
      window.addEventListener("blur", release);
    }

    onMove(event) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      this.x = event.clientX;
      this.y = event.clientY;
      if (!this.active) {
        this.active = true;
        this.rx = this.x;
        this.ry = this.y;
        html.classList.add("has-cursor");
      }
      this.dot.style.transform = `translate3d(${this.x}px,${this.y}px,0)`;
      const now = performance.now();
      if (now - this.lastSpark > 46) {
        this.lastSpark = now;
        this.trail.spawn(this.x + rand(-4, 4), this.y + rand(-4, 4));
      }
    }

    onOver(event) {
      const target = event.target instanceof Element
        ? event.target.closest("a, button, input, label, .tone-option, .greeting-card")
        : null;
      this.ring.classList.toggle("is-hover", !!target);
    }

    onDown(event) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      this.ring.classList.add("is-down");
    }

    burst(x, y, count = 7) {
      if (!this.enabled) return;
      this.trail.spawn(x, y, count);
    }

    update(dt) {
      if (!this.enabled) return;
      if (reducedMotion.matches) {
        if (this.active) {
          this.active = false;
          html.classList.remove("has-cursor");
          this.ring.classList.remove("is-hover", "is-down");
        }
        return;
      }
      if (!this.active) return;
      const k = 1 - Math.exp(-dt / 65);
      this.rx += (this.x - this.rx) * k;
      this.ry += (this.y - this.ry) * k;
      this.ring.style.transform = `translate3d(${this.rx.toFixed(2)}px,${this.ry.toFixed(2)}px,0)`;
    }
  }

  /* ---------- 11. Fireworks & confetti engine ---------- */
  class Fireworks {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.rockets = [];
      this.particles = [];
      this.flashes = [];
      this.confetti = [];
      this.glowSprites = new Map();
      this.autoEnabled = false;
      this.autoTimer = 0;
      this.studio = $("#personalize");
      this.palettes = [
        ["#ffd98a", "#f6c667", "#fff4d6", "#e7b45a", "#ffecb8"],
        ["#f4e7cd", "#ffffff", "#e8d4a8", "#d9c7ff", "#f7dc9b"],
        ["#c9adff", "#e6d9ff", "#ffffff", "#9f7dea", "#ffd98a"],
        ["#ffb1c8", "#ffe0e8", "#ffd98a", "#ffffff", "#e6b3ff"],
        ["#dfe8ff", "#ffffff", "#bcd0ff", "#ffd98a", "#c9adff"],
        ["#ffd98a", "#ffe8b8", "#f6c667", "#fff4d6", "#e7b45a"],
      ];
      this.resize = this.resize.bind(this);
      this.resize();
      window.addEventListener("resize", this.resize, { passive: true });
    }

    resize() {
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    glowFor(color) {
      if (this.glowSprites.has(color)) return this.glowSprites.get(color);
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 32;
      const c = sprite.getContext("2d");
      const grad = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, rgba(color, 0.98));
      grad.addColorStop(0.22, rgba(color, 0.6));
      grad.addColorStop(0.55, rgba(color, 0.13));
      grad.addColorStop(1, rgba(color, 0));
      c.fillStyle = grad;
      c.fillRect(0, 0, 32, 32);
      this.glowSprites.set(color, sprite);
      return sprite;
    }

    randomPalette() {
      return pick(this.palettes);
    }

    randomType() {
      return pick(["peony", "peony", "peony", "willow", "willow", "ring", "ring", "crackle", "crackle"]);
    }

    launchRocket(x, y, opts = {}) {
      const w = this.w;
      const h = this.h;
      const targetX = clamp(x, w * 0.07, w * 0.93);
      const targetY = clamp(y, h * 0.1, h * 0.7);
      const startX = clamp(targetX + rand(-w * 0.08, w * 0.08), w * 0.05, w * 0.95);
      const startY = h + 12;
      const distance = Math.hypot(targetX - startX, targetY - startY);
      const duration = clamp(distance / (h * 1.25), 0.48, 0.92) * 1000;

      this.rockets.push({
        sx: startX,
        sy: startY,
        tx: targetX,
        ty: targetY,
        x: startX,
        y: startY,
        t: 0,
        dur: duration,
        trail: [],
        palette: opts.palette || this.randomPalette(),
        type: opts.type || this.randomType(),
        scale: opts.scale || 1,
      });
    }

    addBurst(x, y, opts = {}) {
      const palette = opts.palette || this.randomPalette();
      const type = opts.type || this.randomType();
      const scale = opts.scale || 1;
      const mobile = this.w < 700;
      const base = type === "willow" ? (mobile ? 58 : 94)
        : type === "ring" ? (mobile ? 48 : 70)
        : type === "crackle" ? (mobile ? 62 : 100)
        : (mobile ? 58 : 88);
      const count = Math.max(18, Math.round(base * scale * (mobile ? 0.86 : 1) * (reducedMotion.matches ? 0.7 : 1)));
      const sizeScale = clamp(Math.min(this.w, this.h) / 800, 0.75, 1.15) * scale * (reducedMotion.matches ? 0.82 : 1);

      const push = (angle, speed, cfg = {}) => {
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: cfg.color || pick(palette),
          size: cfg.size ?? rand(1.3, 2.3),
          life: 1,
          decay: 1 / (cfg.life ?? 85),
          drag: cfg.drag ?? 0.978,
          gravity: cfg.gravity ?? 0.04,
          twinkle: cfg.twinkle ?? false,
          twSpeed: rand(0.014, 0.032),
          twPhase: rand(0, TAU),
        });
      };

      if (type === "ring") {
        const outer = Math.round(count * 0.62);
        const inner = Math.max(8, count - outer);
        const phase = rand(0, TAU);
        for (let i = 0; i < outer; i += 1) {
          push(phase + (i / outer) * TAU + rand(-0.025, 0.025), rand(3.35, 3.75) * sizeScale, {
            color: palette[i % Math.min(3, palette.length)], life: rand(78, 96), drag: 0.978, gravity: 0.034, size: rand(1.5, 2.4),
          });
        }
        for (let i = 0; i < inner; i += 1) {
          push(phase - 0.2 + (i / inner) * TAU + rand(-0.03, 0.03), rand(2.05, 2.35) * sizeScale, {
            color: pick(palette), life: rand(72, 90), drag: 0.978, gravity: 0.036, size: rand(1.2, 2),
          });
        }
      } else if (type === "willow") {
        for (let i = 0; i < count; i += 1) {
          push(rand(0, TAU), (Math.pow(Math.random(), 0.6) * 3.6 + 1.1) * sizeScale, {
            life: rand(125, 180), drag: 0.988, gravity: rand(0.048, 0.065), size: rand(1.25, 2.4),
          });
        }
      } else if (type === "crackle") {
        for (let i = 0; i < count; i += 1) {
          push(rand(0, TAU), (Math.pow(Math.random(), 0.5) * 4 + 1.4) * sizeScale, {
            life: rand(64, 105), drag: 0.975, gravity: 0.04, size: rand(1.2, 2.2), twinkle: Math.random() < 0.58,
          });
        }
      } else {
        for (let i = 0; i < count; i += 1) {
          push(rand(0, TAU), (Math.pow(Math.random(), 0.55) * 4 + 1.2) * sizeScale, {
            life: rand(68, 108), drag: 0.977, gravity: rand(0.035, 0.048), size: rand(1.3, 2.4),
          });
        }
      }

      this.flashes.push({ x, y, life: 1, decay: 1 / 20, color: palette[0] });
      if (this.particles.length > 1500) this.particles.splice(0, this.particles.length - 1500);
    }

    addConfetti(count = 100) {
      const colors = ["#f6dca2", "#fff4de", "#d5b06a", "#b59cff", "#f3b7cc", "#f7f1e6"];
      const w = this.w;
      const h = this.h;
      const total = Math.round(count * (reducedMotion.matches ? 0.35 : 1));
      for (let i = 0; i < total; i += 1) {
        const fromSide = Math.random() < 0.62;
        const left = Math.random() < 0.5;
        this.confetti.push({
          x: fromSide ? (left ? rand(-0.04, 0.22) : rand(0.78, 1.04)) * w : Math.random() * w,
          y: rand(-0.3, -0.02) * h,
          vx: fromSide ? (left ? rand(0.3, 2.2) : rand(-2.2, -0.3)) : rand(-0.8, 0.8),
          vy: rand(1.4, 3.3),
          w: rand(6, 11),
          h: rand(2.6, 4.6),
          color: pick(colors),
          rot: rand(0, TAU),
          vr: rand(-0.12, 0.12),
          phase: rand(0, TAU),
          age: rand(0, 80),
          life: 1,
          decay: rand(0.0028, 0.0043),
        });
      }
    }

    update(dt) {
      const f = dt / 16.67;
      const w = this.w;
      const h = this.h;

      if (this.autoEnabled && state.isOpen && !reducedMotion.matches) {
        // Keep the card studio calm while someone is typing their message.
        const studioRect = this.studio ? this.studio.getBoundingClientRect() : null;
        const studioInView = studioRect && studioRect.top < h * 0.65 && studioRect.bottom > h * 0.35;
        if (!studioInView) {
          this.autoTimer -= dt;
          if (this.autoTimer <= 0) {
            const shells = Math.random() < 0.28 ? 2 : 1;
            for (let i = 0; i < shells; i += 1) {
              this.launchRocket(rand(0.13, 0.87) * w, rand(0.18, 0.5) * h);
            }
            this.autoTimer = rand(5600, 9200);
          }
        }
      }

      for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
        const r = this.rockets[i];
        r.t += dt;
        const progress = Math.min(1, r.t / r.dur);
        const eased = 1 - Math.pow(1 - progress, 3);
        r.x = r.sx + (r.tx - r.sx) * eased;
        r.y = r.sy + (r.ty - r.sy) * eased;
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();
        if (progress >= 1) {
          this.addBurst(r.tx, r.ty, { palette: r.palette, type: r.type, scale: r.scale });
          this.rockets.splice(i, 1);
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        const drag = Math.pow(p.drag, f);
        p.vx *= drag;
        p.vy = p.vy * drag + p.gravity * f;
        p.x += p.vx * f;
        p.y += p.vy * f;
        p.life -= p.decay * f;
        if (p.life <= 0 || p.y > h + 90) this.particles.splice(i, 1);
      }

      for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
        this.flashes[i].life -= this.flashes[i].decay * f;
        if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
      }

      for (let i = this.confetti.length - 1; i >= 0; i -= 1) {
        const c = this.confetti[i];
        c.vy += 0.028 * f;
        c.vx += Math.sin(c.age * 0.05 + c.phase) * 0.028 * f;
        c.x += c.vx * f;
        c.y += c.vy * f;
        c.rot += c.vr * f;
        c.age += f;
        c.life -= c.decay * f;
        if (c.life <= 0 || c.y > h + 50) this.confetti.splice(i, 1);
      }
    }

    draw(now) {
      const c = this.ctx;
      if (!c) return;
      c.clearRect(0, 0, this.w, this.h);
      c.globalCompositeOperation = "lighter";

      for (const flash of this.flashes) {
        const radius = (1 - flash.life) * 110 + 36;
        const [r, g, b] = hexToRgb(flash.color);
        const alpha = flash.life * 0.5;
        const grad = c.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
        grad.addColorStop(0, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
        grad.addColorStop(0.4, `rgba(${r},${g},${b},${(alpha * 0.32).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.globalAlpha = 1;
        c.fillStyle = grad;
        c.beginPath();
        c.arc(flash.x, flash.y, radius, 0, TAU);
        c.fill();
      }

      for (const r of this.rockets) {
        const trail = r.trail;
        for (let i = 1; i < trail.length; i += 1) {
          const k = i / trail.length;
          c.globalAlpha = 1;
          c.strokeStyle = `rgba(255,${Math.round(196 + 50 * k)},${Math.round(120 + 90 * k)},${(k * 0.72).toFixed(3)})`;
          c.lineWidth = 0.7 + k * 2;
          c.beginPath();
          c.moveTo(trail[i - 1].x, trail[i - 1].y);
          c.lineTo(trail[i].x, trail[i].y);
          c.stroke();
        }
        const size = 24;
        c.globalAlpha = 0.95;
        c.drawImage(this.glowFor(r.palette[0]), r.x - size / 2, r.y - size / 2, size, size);
      }

      for (const p of this.particles) {
        const alpha = clamp(p.life * 1.32, 0, 1);
        let twinkle = 1;
        if (p.twinkle && p.life < 0.48) {
          twinkle = 0.28 + 0.72 * Math.abs(Math.sin(now * p.twSpeed + p.twPhase));
        }
        const a = alpha * twinkle;
        if (a < 0.015) continue;

        c.globalAlpha = a;
        c.strokeStyle = p.color;
        c.lineWidth = p.size;
        c.beginPath();
        c.moveTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5);
        c.lineTo(p.x, p.y);
        c.stroke();

        if (p.life > 0.15) {
          const size = p.size * 7;
          c.globalAlpha = Math.min(1, a * 0.95);
          c.drawImage(this.glowFor(p.color), p.x - size / 2, p.y - size / 2, size, size);
        }
      }

      c.globalCompositeOperation = "source-over";
      for (const piece of this.confetti) {
        c.save();
        c.translate(piece.x, piece.y);
        c.rotate(piece.rot);
        c.scale(1, Math.sin(piece.age * 0.075 + piece.phase));
        c.globalAlpha = clamp(piece.life * 5, 0, 1);
        c.fillStyle = piece.color;
        c.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
        c.restore();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
  }

  /* ---------- 12. Background music (generated with Web Audio) ---------- */
  class AmbientMusic {
    constructor(button) {
      this.button = button;
      this.ctx = null;
      this.master = null;
      this.dry = null;
      this.reverbSend = null;
      this.playing = false;
      this.starting = false;
      this.timer = 0;
      this.step = 0;
      this.nextTime = 0;
      this.stepDur = 0.36;
      this.chords = [
        [50, 57, 62, 66, 69, 73], // Dmaj9
        [47, 54, 59, 62, 66, 69], // Bm9
        [43, 50, 55, 59, 62, 66], // Gmaj9
        [45, 52, 57, 61, 64, 71], // A6/9
      ];
      this.pattern = [0, 2, 4, 3, 1, 3, 5, 2];
      this.autoTimer = 0;
    }

    midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    createImpulse(seconds, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = ctx.createBuffer(2, length, rate);
      for (let channel = 0; channel < 2; channel += 1) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return buffer;
    }

    init() {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) throw new Error("Web Audio is not supported");
      const ctx = new AudioCtor();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 22;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.35;
      this.master.connect(compressor);
      compressor.connect(ctx.destination);

      this.dry = ctx.createGain();
      this.dry.gain.value = 0.72;
      this.dry.connect(this.master);

      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.4;
      const reverb = ctx.createConvolver();
      reverb.buffer = this.createImpulse(3.1, 2.6);
      const wet = ctx.createGain();
      wet.gain.value = 0.58;
      this.reverbSend.connect(reverb);
      reverb.connect(wet);
      wet.connect(this.master);
    }

    async start() {
      if (this.playing) return;
      try {
        this.init();
        const ctx = this.ctx;
        if (ctx.state === "suspended") await ctx.resume();
        if (this.ctx !== ctx) return;

        this.playing = true;
        const now = ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(0.0001, now);
        this.master.gain.exponentialRampToValueAtTime(0.82, now + 1.4);
        this.step = 0;
        this.nextTime = now + 0.14;
        this.schedule();
        this.timer = window.setInterval(() => this.schedule(), 120);
        this.button.classList.add("has-played");
        this.updateUI();
      } catch (error) {
        if (this.ctx) {
          try { this.ctx.close(); } catch (e) { /* no-op */ }
        }
        this.ctx = null;
        this.playing = false;
        this.button.classList.add("has-played");
        this.updateUI();
        showToast("Sound could not start in this browser. Please try again.");
      }
    }

    stop() {
      const ctx = this.ctx;
      this.ctx = null;
      window.clearInterval(this.timer);
      this.timer = 0;
      this.playing = false;

      if (ctx) {
        try {
          const now = ctx.currentTime;
          const level = Math.max(0.0001, this.master.gain.value);
          this.master.gain.cancelScheduledValues(now);
          this.master.gain.setValueAtTime(level, now);
          this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        } catch (error) { /* context already closed */ }
        window.setTimeout(() => {
          if (ctx.state !== "closed") ctx.close().catch(() => {});
        }, 520);
      }

      this.button.classList.add("has-played");
      this.updateUI();
    }

    async toggle() {
      if (this.starting) return;
      if (this.playing) {
        this.stop();
        return;
      }
      this.starting = true;
      try {
        await this.start();
      } finally {
        this.starting = false;
      }
    }

    updateUI() {
      this.button.classList.toggle("is-playing", this.playing);
      this.button.setAttribute("aria-pressed", String(this.playing));
      this.button.setAttribute("aria-label", this.playing ? "Pause background music" : "Play background music");
      this.button.dataset.label = this.playing ? "Pause music" : "Play music";
    }

    schedule() {
      if (!this.ctx || !this.playing) return;
      const ctx = this.ctx;
      const horizon = ctx.currentTime + 0.75;
      let guard = 0;
      while (this.nextTime < horizon && guard < 8) {
        this.scheduleStep(this.step, this.nextTime);
        this.nextTime += this.stepDur;
        this.step += 1;
        guard += 1;
      }
      if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    }

    scheduleStep(step, time) {
      const chordIndex = Math.floor(step / 8) % this.chords.length;
      const chord = this.chords[chordIndex];
      const pos = ((step % 8) + 8) % 8;
      const accent = pos === 0 ? 1.08 : pos === 4 ? 0.9 : 0.72;

      this.pluck(this.midiToFreq(chord[this.pattern[pos]] + 12), time, 0.095 * accent, 2.1);

      if (pos === 2 || pos === 6) {
        this.pluck(this.midiToFreq(chord[pos === 2 ? 4 : 5] + 24), time + 0.015, 0.026, 3.4);
      }

      if (pos === 0) {
        chord.slice(0, 4).forEach((note, index) => {
          this.pad(this.midiToFreq(note), time, 0.03 - index * 0.003, this.stepDur * 8);
        });
        this.bass(this.midiToFreq(chord[0] - 12), time, 0.075);
      }
    }

    pluck(freq, time, level, duration) {
      const ctx = this.ctx;
      if (!ctx) return;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, time);
      out.gain.linearRampToValueAtTime(level, time + 0.02);
      out.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      const body = ctx.createOscillator();
      body.type = "triangle";
      body.frequency.value = freq;

      const shimmer = ctx.createOscillator();
      shimmer.type = "sine";
      shimmer.frequency.value = freq * 2.003;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.setValueAtTime(0.0001, time);
      shimmerGain.gain.linearRampToValueAtTime(level * 0.22, time + 0.014);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.6);

      body.connect(out);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(out);
      out.connect(this.dry);
      out.connect(this.reverbSend);

      body.start(time);
      shimmer.start(time);
      body.stop(time + duration + 0.06);
      shimmer.stop(time + duration + 0.06);
    }

    pad(freq, time, level, barDur) {
      const ctx = this.ctx;
      if (!ctx) return;
      const holdEnd = time + barDur * 0.62;
      const end = time + barDur + 1.5;

      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, time);
      out.gain.linearRampToValueAtTime(level, time + 1.2);
      out.gain.setValueAtTime(level, Math.max(time + 1.25, holdEnd));
      out.gain.exponentialRampToValueAtTime(0.0001, end);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 920;
      filter.Q.value = 0.4;
      filter.connect(out);
      out.connect(this.dry);
      out.connect(this.reverbSend);

      [["triangle", 0, 1], ["sine", 4, 0.6]].forEach(([type, detune, amp]) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        osc.detune.value = detune;
        const voice = ctx.createGain();
        voice.gain.value = amp;
        osc.connect(voice);
        voice.connect(filter);
        osc.start(time);
        osc.stop(end + 0.15);
      });
    }

    bass(freq, time, level) {
      const ctx = this.ctx;
      if (!ctx) return;
      const end = time + this.stepDur * 8 + 0.5;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;

      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, time);
      out.gain.linearRampToValueAtTime(level, time + 0.3);
      out.gain.setValueAtTime(level, time + this.stepDur * 8 * 0.55);
      out.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(out);
      out.connect(this.dry);
      osc.start(time);
      osc.stop(end + 0.1);
    }
  }

  /* ---------- 13. Personal card studio ---------- */
  const TONES = {
    heartfelt: "May 2027 bring you quiet joy, brave beginnings, and every beautiful thing you’ve been too shy to wish for. You deserve a year that feels like sunlight.",
    radiant: "New year, new light. May 2027 hand you 365 reasons to smile and a thousand small moments that make your heart feel completely full.",
    adventurous: "May 2027 take you to places you’ve only dreamed of. Say yes to the detour, trust the climb, and make this your boldest chapter yet.",
  };

  const cardState = {
    name: "",
    from: "",
    tone: "heartfelt",
    ready: false,
    animTimer: 0,
  };

  let cardEls = null;

  function cleanText(value) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, 24);
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.hash = "";
    url.search = "";
    if (cardState.name) url.searchParams.set("name", cardState.name);
    if (cardState.from) url.searchParams.set("from", cardState.from);
    return url.toString();
  }

  function updateShareHref() {
    if (!cardEls) return;
    const url = buildShareUrl();
    const name = cardState.name || "friend";
    const from = cardState.from;
    const message = from
      ? `✨ ${from} sent you a New Year wish, ${name}! Open your personal 2027 card:`
      : `✨ A New Year wish for ${name}! Open your personal 2027 card:`;
    cardEls.whatsapp.href = `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`;
  }

  function syncUrl() {
    try {
      window.history.replaceState(null, "", buildShareUrl());
    } catch (error) { /* history can be restricted in embedded views */ }
  }

  function renderCard(animate) {
    if (!cardEls) return;
    const displayName = cardState.name || "Friend";
    const displayFrom = cardState.from || "Someone who adores you";

    cardEls.cardName.textContent = displayName;
    cardEls.cardMessage.textContent = TONES[cardState.tone] || TONES.heartfelt;
    cardEls.cardFrom.textContent = displayFrom;
    cardEls.cardTo.classList.toggle("is-long", displayName.length > 15);
    cardEls.signoff.classList.toggle("is-long", displayFrom.length > 17);

    if (animate) {
      cardEls.card.classList.remove("is-generating");
      void cardEls.card.offsetWidth;
      cardEls.card.classList.add("is-generating");
      window.clearTimeout(cardState.animTimer);
      cardState.animTimer = window.setTimeout(() => cardEls.card.classList.remove("is-generating"), 1150);
    }

    updateShareHref();
  }

  function showNameError(message, focusInput) {
    if (!cardEls) return;
    cardEls.error.textContent = message;
    cardEls.name.setAttribute("aria-invalid", "true");
    if (focusInput) cardEls.name.focus({ preventScroll: false });
  }

  function clearNameError() {
    if (!cardEls) return;
    cardEls.error.textContent = "";
    cardEls.name.removeAttribute("aria-invalid");
  }

  function selectedTone() {
    const checked = cardEls ? $('input[name="tone"]:checked', cardEls.form) : null;
    return checked ? checked.value : "heartfelt";
  }

  // Validates the form and writes the current values into the card.
  function applyFromInputs({ animate = false } = {}) {
    if (!cardEls) return false;
    const name = cleanText(cardEls.name.value);
    const from = cleanText(cardEls.from.value);

    if (!name) {
      showNameError("Please add a name first — then your card is ready to share.", true);
      return false;
    }

    cardEls.name.value = name;
    cardEls.from.value = from;
    cardState.name = name;
    cardState.from = from;
    cardState.tone = selectedTone();
    cardState.ready = true;

    clearNameError();
    renderCard(animate);
    syncUrl();

    cardEls.form.classList.add("has-generated");
    cardEls.submitLabel.textContent = "Update my card";
    return true;
  }

  // Keeps the preview in step with typing, before and after the card is created.
  function liveUpdate() {
    if (!cardEls) return;
    cardState.name = cleanText(cardEls.name.value);
    cardState.from = cleanText(cardEls.from.value);
    cardState.tone = selectedTone();
    if (cardState.name) clearNameError();
    renderCard(false);
  }

  function legacyCopy(text) {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.top = "0";
    helper.style.left = "-9999px";
    document.body.appendChild(helper);
    helper.focus();
    helper.select();
    helper.setSelectionRange(0, helper.value.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      ok = false;
    }
    helper.remove();
    return ok;
  }

  async function copyShareLink() {
    if (!applyFromInputs()) return;
    const url = buildShareUrl();
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (error) {
      copied = false;
    }
    if (!copied) copied = legacyCopy(url);
    showToast(copied ? "Link copied — share the joy ✨" : "Copy failed. Please copy the address from your browser.");
  }

  function canvasFont(style, weight, size, family) {
    return `${style ? `${style} ` : ""}${weight} ${size}px ${family}`;
  }

  function fitCanvasFont(ctx, text, maxWidth, style, weight, startSize, family, minSize = 24) {
    let size = startSize;
    while (size > minSize) {
      ctx.font = canvasFont(style, weight, size, family);
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = text.split(" ");
    const lines = [];
    let line = "";
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawSpaced(ctx, text, centerX, y, spacing, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((sum, w) => sum + w, 0) + spacing * (chars.length - 1);
    let x = centerX - total / 2;
    chars.forEach((ch, index) => {
      ctx.fillText(ch, x, y);
      x += widths[index] + spacing;
    });
  }

  // Renders a 1080 × 1350 PNG keepsake from the current card values.
  async function renderCardBlob() {
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (error) { /* use fallbacks */ }
    }

    const W = 1080;
    const H = 1350;
    const SERIF = '"Bodoni Moda", "Didot", Georgia, serif';
    const SANS = '"Manrope", "Avenir Next", "Segoe UI", sans-serif';
    const name = cardState.name || "Friend";
    const from = cardState.from || "Someone who adores you";
    const message = TONES[cardState.tone] || TONES.heartfelt;

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported");

    // Midnight backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#1b1431");
    bg.addColorStop(0.48, "#0d0918");
    bg.addColorStop(1, "#07050e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    let glow = ctx.createRadialGradient(W * 0.86, H * 0.08, 0, W * 0.86, H * 0.08, W * 0.78);
    glow.addColorStop(0, "rgba(236,184,94,.36)");
    glow.addColorStop(0.5, "rgba(236,184,94,.08)");
    glow.addColorStop(1, "rgba(236,184,94,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    glow = ctx.createRadialGradient(W * 0.08, H * 0.9, 0, W * 0.08, H * 0.9, W * 0.72);
    glow.addColorStop(0, "rgba(124,86,208,.4)");
    glow.addColorStop(0.55, "rgba(124,86,208,.1)");
    glow.addColorStop(1, "rgba(124,86,208,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Seeded stars and glints
    let seed = 2027;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 105; i += 1) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = rnd() * 1.8 + 0.4;
      const alpha = rnd() * 0.42 + 0.1;
      ctx.fillStyle = `rgba(247,239,224,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      if (i % 15 === 0) {
        ctx.strokeStyle = `rgba(255,236,196,${(alpha + 0.16).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - r * 4.5, y);
        ctx.lineTo(x + r * 4.5, y);
        ctx.moveTo(x, y - r * 4.5);
        ctx.lineTo(x, y + r * 4.5);
        ctx.stroke();
      }
    }

    // Fine double border
    roundRectPath(ctx, 36, 36, W - 72, H - 72, 50);
    ctx.strokeStyle = "rgba(240,212,152,.48)";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    roundRectPath(ctx, 52, 52, W - 104, H - 104, 36);
    ctx.strokeStyle = "rgba(240,212,152,.18)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Headings
    drawSpaced(ctx, "✦   NEW YEAR · 2027   ✦", W / 2, 122, 5, "600 24px " + SANS, "rgba(247,241,230,.66)");
    drawSpaced(ctx, "A FRESH CHAPTER BEGINS", W / 2, 198, 5.5, "700 22px " + SANS, "rgba(232,195,122,.9)");

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f8f2e8";
    ctx.font = "500 136px " + SERIF;
    ctx.fillText("Happy", W / 2, 342);

    const titleGold = ctx.createLinearGradient(0, 360, 0, 520);
    titleGold.addColorStop(0, "#fff5df");
    titleGold.addColorStop(0.45, "#f3d18b");
    titleGold.addColorStop(1, "#c08f44");
    const titleSize = fitCanvasFont(ctx, "New Year", 880, "italic", 500, 160, SERIF, 90);
    ctx.font = canvasFont("italic", 500, titleSize, SERIF);
    ctx.fillStyle = titleGold;
    ctx.fillText("New Year", W / 2, 490);

    // Divider
    const midY = 542;
    let lineGold = ctx.createLinearGradient(W / 2 - 190, 0, W / 2 - 32, 0);
    lineGold.addColorStop(0, "rgba(232,195,122,0)");
    lineGold.addColorStop(1, "rgba(232,195,122,.7)");
    ctx.strokeStyle = lineGold;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 190, midY);
    ctx.lineTo(W / 2 - 32, midY);
    ctx.stroke();
    lineGold = ctx.createLinearGradient(W / 2 + 32, 0, W / 2 + 190, 0);
    lineGold.addColorStop(0, "rgba(232,195,122,.7)");
    lineGold.addColorStop(1, "rgba(232,195,122,0)");
    ctx.strokeStyle = lineGold;
    ctx.beginPath();
    ctx.moveTo(W / 2 + 32, midY);
    ctx.lineTo(W / 2 + 190, midY);
    ctx.stroke();
    ctx.fillStyle = "#f4d79a";
    ctx.font = "500 25px " + SERIF;
    ctx.fillText("✦", W / 2, midY + 9);

    // Greeting
    const greeting = `Dear ${name},`;
    const greetingSize = fitCanvasFont(ctx, greeting, 860, "", 500, 60, SERIF, 32);
    ctx.font = canvasFont("", 500, greetingSize, SERIF);
    ctx.fillStyle = "#f7f1e6";
    ctx.fillText(greeting, W / 2, 648);

    // Message
    let bodySize = 38;
    ctx.font = canvasFont("", 400, bodySize, SANS);
    let lines = wrapCanvasText(ctx, message, 840);
    while (lines.length > 5 && bodySize > 28) {
      bodySize -= 2;
      ctx.font = canvasFont("", 400, bodySize, SANS);
      lines = wrapCanvasText(ctx, message, 840);
    }
    ctx.fillStyle = "rgba(247,241,230,.76)";
    const lineHeight = Math.round(bodySize * 1.52);
    const blockHeight = (lines.length - 1) * lineHeight;
    let bodyY = 724 + Math.max(0, (5 - lines.length) * 8);
    lines.forEach((line) => {
      ctx.fillText(line, W / 2, bodyY);
      bodyY += lineHeight;
    });

    // Sign-off
    const signoffY = Math.max(1068, 724 + blockHeight + 112);
    ctx.font = canvasFont("italic", 400, 36, SERIF);
    ctx.fillStyle = "rgba(247,241,230,.55)";
    ctx.fillText("With love & light,", W / 2, signoffY);
    const fromSize = fitCanvasFont(ctx, from, 800, "italic", 500, 46, SERIF, 28);
    ctx.font = canvasFont("italic", 500, fromSize, SERIF);
    ctx.fillStyle = "#ffe3a8";
    ctx.fillText(from, W / 2, signoffY + 60);

    // Footer line
    drawSpaced(ctx, "365 OPPORTUNITIES  ·  12 CHAPTERS  ·  1 BEAUTIFUL JOURNEY", W / 2, 1238, 2.2, "600 16px " + SANS, "rgba(247,241,230,.5)");
    drawSpaced(ctx, "Made with love for a brighter 2027", W / 2, 1276, 2.8, "500 17px " + SANS, "rgba(232,195,122,.72)");

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not create the image"));
      }, "image/png");
    });
  }

  async function saveCardImage() {
    if (!applyFromInputs()) return;
    const button = cardEls.save;
    const label = $(".btn-label", button);
    const original = label.textContent;
    button.disabled = true;
    label.textContent = "Saving…";
    try {
      const blob = await renderCardBlob();
      const url = URL.createObjectURL(blob);
      const safe = (cardState.name || "friend").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "friend";
      const link = document.createElement("a");
      link.href = url;
      link.download = `new-year-2027-${safe}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast("Your card is saved — check your downloads ✨");
    } catch (error) {
      showToast("The card image could not be saved here. Please try again.");
    } finally {
      button.disabled = false;
      label.textContent = original;
    }
  }

  function initCardStudio() {
    const form = $("#card-form");
    if (!form) return;

    cardEls = {
      form,
      name: $("#name-input"),
      from: $("#from-input"),
      error: $("#name-error"),
      submitLabel: $(".btn-label", form),
      card: $("#greeting-card"),
      float: $("#card-float"),
      cardTo: $("#card-to"),
      cardName: $("#card-name"),
      cardMessage: $("#card-message"),
      cardFrom: $("#card-from"),
      signoff: $(".card-signoff", $("#greeting-card")),
      whatsapp: $("#whatsapp-share"),
      save: $("#save-card"),
      copy: $("#copy-link"),
      personalNote: $("#personal-note"),
      eyebrowText: $("#intro-eyebrow .eyebrow-text"),
      introEyebrow: $("#intro-eyebrow"),
    };

    cardState.tone = selectedTone();
    renderCard(false);

    // A shared link can carry a name and sender so the card is ready on arrival.
    const params = new URLSearchParams(window.location.search);
    const prefillName = cleanText(params.get("name") || params.get("to") || "");
    const prefillFrom = cleanText(params.get("from") || "");
    if (prefillName) {
      cardEls.name.value = prefillName;
      cardEls.from.value = prefillFrom;
      cardState.name = prefillName;
      cardState.from = prefillFrom;
      cardState.ready = true;
      renderCard(false);
      form.classList.add("has-generated");
      cardEls.submitLabel.textContent = "Update my card";
      if (cardEls.personalNote) cardEls.personalNote.hidden = false;
      if (cardEls.eyebrowText) cardEls.eyebrowText.textContent = `A New Year wish for ${prefillName}`;
      if (cardEls.introEyebrow) cardEls.introEyebrow.classList.add("is-personal");
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ok = applyFromInputs({ animate: true });
      if (!ok) return;
      showToast("Your card is ready ✨");
      if (window.matchMedia("(max-width: 1080px)").matches) {
        window.setTimeout(() => {
          cardEls.float.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
        }, 140);
      }
    });

    cardEls.name.addEventListener("input", () => {
      if (cardEls.name.value.trim()) clearNameError();
      liveUpdate();
    });

    cardEls.from.addEventListener("input", liveUpdate);

    $$('input[name="tone"]', form).forEach((input) => {
      input.addEventListener("change", liveUpdate);
    });

    // Let the browser open WhatsApp itself after the card is confirmed valid.
    cardEls.whatsapp.addEventListener("click", (event) => {
      const ok = applyFromInputs();
      if (!ok) {
        event.preventDefault();
        return;
      }
      if (cursor) cursor.burst(window.innerWidth / 2, window.innerHeight * 0.6, 8);
    });

    cardEls.copy.addEventListener("click", copyShareLink);
    cardEls.save.addEventListener("click", saveCardImage);
  }

  /* ---------- 14. Boot & master animation loop ---------- */
  function init() {
    html.classList.add("is-locked");

    initLoader();
    initCountdown();

    ambient = new Ambient($("#ambient-canvas"));
    fireworks = new Fireworks($("#fireworks-canvas"));
    const trail = new CursorTrail($("#trail-canvas"));
    cursor = new CustomCursor(trail);
    music = new AmbientMusic($("#music-toggle"));

    const musicButton = $("#music-toggle");
    if (musicButton) {
      musicButton.addEventListener("click", () => {
        music.toggle();
        if (cursor && finePointer.matches) cursor.burst(window.innerWidth - 60, 44, 6);
      });
    }

    initIntro();
    initParallax();
    initTilt();
    initSkyTap();
    initCardStudio();

    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(now - last, 40);
      last = now;
      const visualNow = reducedMotion.matches ? 0 : now;

      ambient.update(dt);
      ambient.draw(visualNow);
      fireworks.update(dt);
      fireworks.draw(visualNow);
      trail.update(dt);
      trail.draw();
      cursor.update(dt);

      window.requestAnimationFrame(frame);
    };
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
