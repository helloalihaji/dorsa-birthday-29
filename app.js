(function () {
  "use strict";

  const STORAGE_KEY = "dorsa_mystery_29_v2";
  const STOPS = window.DORSA_STOPS || [];
  const RANKS = window.DORSA_RANKS || [];
  const CHANNEL = window.DORSA_CHANNEL;

  const state = loadState();
  let snowEnabled = true;
  let radarActive = false;
  let watchId = null;
  let userCoords = null;
  let sse = null;
  let whisperTimer = null;

  const els = {
    intro: document.getElementById("intro-screen"),
    app: document.getElementById("app-shell"),
    startBtn: document.getElementById("start-quest-btn"),
    rankLvl: document.getElementById("rank-lvl"),
    rankTitle: document.getElementById("rank-title"),
    stampsCount: document.getElementById("stamps-count"),
    chapterInd: document.getElementById("chapter-indicator"),
    xpLabel: document.getElementById("xp-label"),
    xpFill: document.getElementById("xp-fill"),
    chapterDots: document.getElementById("chapter-dots"),
    stage: document.getElementById("stage-container"),
    vaultBtn: document.getElementById("vault-btn"),
    radarBtn: document.getElementById("radar-btn"),
    snowBtn: document.getElementById("snow-btn"),
    whisperToast: document.getElementById("whisper-toast"),
    whisperText: document.getElementById("whisper-text"),
    scratchModal: document.getElementById("scratch-modal"),
    closeScratchBtn: document.getElementById("close-scratch-btn"),
    scratchCanvas: document.getElementById("scratch-canvas"),
    scratchStatus: document.getElementById("scratch-status"),
    scratchDoneBtn: document.getElementById("scratch-done-btn"),
    vaultModal: document.getElementById("vault-modal"),
    closeVaultBtn: document.getElementById("close-vault-btn"),
    vaultGrid: document.getElementById("vault-grid"),
    resetBtn: document.getElementById("reset-btn"),
    finaleModal: document.getElementById("finale-modal"),
    closeFinaleBtn: document.getElementById("close-finale-btn"),
    finaleStats: document.getElementById("finale-stats"),
    celebrateBtn: document.getElementById("celebrate-btn"),
  };

  function defaultState() {
    return {
      started: false,
      currentStopId: 1,
      clueIndex: 0,
      phase: "clues", // "clues" | "waiting" | "revealed"
      completedIds: [],
      xp: 0,
      scratchRevealed: false,
      codeInputOpen: false,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function toFa(val) {
    return String(val).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  }

  function formatRich(str) {
    return str.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function getStop(id) {
    return STOPS.find((s) => s.id === id) || STOPS[0];
  }

  function getRank(xp) {
    let best = RANKS[0];
    for (const r of RANKS) {
      if (xp >= r.minXp) best = r;
    }
    return best;
  }

  /* Live 2-Phone Sync via ntfy.sh */
  async function publishSignal(payload) {
    try {
      await fetch(`https://ntfy.sh/${CHANNEL}`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(Object.assign({ ts: Date.now() }, payload)),
      });
    } catch {}
  }

  function connectLiveChannel() {
    if (sse) return;
    try {
      sse = new EventSource(`https://ntfy.sh/${CHANNEL}/sse`);
      sse.onmessage = (evt) => {
        try {
          const env = JSON.parse(evt.data);
          if (!env || env.event !== "message" || !env.message) return;
          const msg = JSON.parse(env.message);
          handleIncomingMessage(msg);
        } catch {}
      };
    } catch {}
  }

  function handleIncomingMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === "approve" && Number(msg.stopId) === state.currentStopId && state.phase === "waiting") {
      unlockCurrentStop();
    } else if (msg.type === "whisper" && msg.text) {
      showWhisper(msg.text);
    } else if (msg.type === "force_unlock" && Number(msg.stopId) === state.currentStopId && state.phase !== "revealed") {
      unlockCurrentStop();
    }
  }

  function showWhisper(text) {
    els.whisperText.textContent = text;
    els.whisperToast.classList.remove("hidden");
    clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => {
      els.whisperToast.classList.add("hidden");
    }, 6500);
  }

  /* Hot / Cold GPS Radar (ZERO Map, ZERO Spoiler!) */
  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function getThermalBadge(stop) {
    if (!radarActive) return "";
    if (!userCoords) return `<div class="thermal-pill">🧭 در حال حس کردن سیگنال...</div>`;
    const m = haversineMeters(userCoords[0], userCoords[1], stop.coords[0], stop.coords[1]);
    if (m < 85) return `<div class="thermal-pill hot">💥 سوزان! دقیقاً همین‌جایی!</div>`;
    if (m < 230) return `<div class="thermal-pill warm">🔥 داغ شدی! خیلی نزدیکی!</div>`;
    if (m < 550) return `<div class="thermal-pill mild">🌬️ داره کم‌کم گرم میشه...</div>`;
    return `<div class="thermal-pill cold">❄️ هنوز کمی دوره، ادامه بده!</div>`;
  }

  function toggleRadar() {
    if (!navigator.geolocation) return;
    if (radarActive) {
      radarActive = false;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      els.radarBtn.classList.remove("active");
      renderStage();
      return;
    }
    radarActive = true;
    els.radarBtn.classList.add("active");
    renderStage();
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        userCoords = [pos.coords.latitude, pos.coords.longitude];
        renderStage();
      },
      () => {
        radarActive = false;
        els.radarBtn.classList.remove("active");
        renderStage();
      },
      { enableHighAccuracy: true, maximumAge: 8000, timeout: 15000 }
    );
  }

  function renderHud() {
    const rank = getRank(state.xp);
    const maxXp = STOPS.reduce((sum, s) => sum + s.xp, 0);
    const pct = Math.max(5, Math.min(100, Math.round((state.xp / maxXp) * 100)));

    els.rankLvl.textContent = `سطح ${toFa(rank.level)}`;
    els.rankTitle.textContent = rank.title;
    els.stampsCount.textContent = `${toFa(state.completedIds.length)} / ${toFa(STOPS.length)}`;
    els.xpLabel.textContent = `${toFa(state.xp)} XP`;
    els.xpFill.style.width = `${pct}%`;

    const cur = getStop(state.currentStopId);
    els.chapterInd.textContent =
      state.phase === "revealed"
        ? `فصل ${toFa(cur.id)} از ${toFa(STOPS.length)} · کشف شد! ✨`
        : `فصل ${toFa(cur.id)} از ${toFa(STOPS.length)} · مکان ناشناس 🔒`;

    els.chapterDots.innerHTML = STOPS.map((s) => {
      const done = state.completedIds.includes(s.id);
      const isCur = s.id === state.currentStopId;
      const cls = ["chap-dot", done ? "done" : "", isCur ? "current" : ""].filter(Boolean).join(" ");
      const icon = done ? s.reveal.icon : isCur ? "🧭" : "🔒";
      return `<div class="${cls}">${icon} ${toFa(s.id)}</div>`;
    }).join("");
  }

  function renderStage() {
    const stop = getStop(state.currentStopId);

    if (state.phase === "clues") {
      const clue = stop.clues[state.clueIndex] || stop.clues[0];
      const total = stop.clues.length;
      const isFirst = state.clueIndex === 0;
      const isLast = state.clueIndex === total - 1;

      const segs = stop.clues
        .map((_, i) => `<div class="clue-seg ${i <= state.clueIndex ? "active" : ""}"></div>`)
        .join("");

      els.stage.innerHTML = `
        <article class="quest-card">
          <div class="card-eyebrow">
            <span class="pill-gold">🔐 ${stop.mysteryTitle}</span>
            <span class="clue-step-counter">سرنخ ${toFa(state.clueIndex + 1)} از ${toFa(total)}</span>
          </div>
          <div class="clue-progress-bars">${segs}</div>
          <p class="mystery-teaser">${stop.mysteryTeaser}</p>
          <div class="clue-hero">
            <div class="clue-icon-circle">${clue.icon}</div>
            <div class="clue-step-label">${clue.label}</div>
            <p class="clue-text">${formatRich(clue.text)}</p>
            ${getThermalBadge(stop)}
          </div>
          <div class="nav-controls ${isFirst ? "single" : ""}">
            ${isFirst ? "" : `<button class="btn-ghost" id="prev-clue-btn" type="button">→ قبلی</button>`}
            ${
              isLast
                ? `<button class="btn-gold" id="arrived-btn" type="button">رسیدیم! درخواست تایید از علی 🔑</button>`
                : `<button class="btn-gold" id="next-clue-btn" type="button">سرنخ بعدی ←</button>`
            }
          </div>
        </article>
      `;

      document.getElementById("prev-clue-btn")?.addEventListener("click", () => {
        state.clueIndex = Math.max(0, state.clueIndex - 1);
        saveState();
        renderStage();
      });

      document.getElementById("next-clue-btn")?.addEventListener("click", () => {
        state.clueIndex = Math.min(total - 1, state.clueIndex + 1);
        saveState();
        renderStage();
      });

      document.getElementById("arrived-btn")?.addEventListener("click", () => {
        state.phase = "waiting";
        state.codeInputOpen = false;
        saveState();
        publishSignal({ type: "arrived", stopId: stop.id, mysteryTitle: stop.mysteryTitle });
        renderAll();
      });
      return;
    }

    if (state.phase === "waiting") {
      els.stage.innerHTML = `
        <article class="quest-card">
          <div class="radar-wait">
            <div class="radar-pulse">🔑</div>
            <h2 class="wait-title">در انتظار تایید علی...</h2>
            <p class="wait-desc">
              پیامِ رسیدنِ تو برای گوشیِ علی ارسال شد! همین که علی روی گوشیش تایید کنه،
              مهرِ <strong>${stop.mysteryTitle}</strong> می‌شکنه و رازِ این مکان باز میشه ✨
            </p>
            <div class="stack-btns">
              <button class="btn-ghost" id="repings-btn" type="button">🔔 ارسال مجدد درخواست به گوشی علی</button>
              <button class="btn-ghost" id="back-clues-btn" type="button">→ برگشت به سرنخ‌ها</button>
            </div>
            <div class="code-fallback">
              <button class="btn-ghost btn-full" id="toggle-code-btn" type="button">
                ${state.codeInputOpen ? "بستن کد دستی" : "🔢 یا وارد کردن کد ۴ رقمی از گوشی علی"}
              </button>
              ${
                state.codeInputOpen
                  ? `<div class="code-row">
                       <input id="secret-code-input" class="code-input" type="tel" inputmode="numeric" maxlength="4" placeholder="••••" autocomplete="off" />
                       <button id="submit-code-btn" class="btn-gold" style="width:auto;padding:0.72rem 1.15rem;" type="button">باز کن</button>
                     </div>
                     <div id="code-err" class="code-err"></div>`
                  : ""
              }
            </div>
          </div>
        </article>
      `;

      document.getElementById("repings-btn")?.addEventListener("click", (e) => {
        publishSignal({ type: "arrived", stopId: stop.id, mysteryTitle: stop.mysteryTitle });
        e.currentTarget.textContent = "✅ دوباره برای علی فرستاده شد!";
      });

      document.getElementById("back-clues-btn")?.addEventListener("click", () => {
        state.phase = "clues";
        saveState();
        renderAll();
      });

      document.getElementById("toggle-code-btn")?.addEventListener("click", () => {
        state.codeInputOpen = !state.codeInputOpen;
        renderStage();
      });

      const verifyCode = () => {
        const input = document.getElementById("secret-code-input");
        const val = (input?.value || "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).trim();
        if (val === stop.code) {
          unlockCurrentStop();
        } else {
          const err = document.getElementById("code-err");
          if (err) err.textContent = "کد درست نیست! از روی گوشی علی بپرس 😉";
        }
      };

      document.getElementById("submit-code-btn")?.addEventListener("click", verifyCode);
      document.getElementById("secret-code-input")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") verifyCode();
      });
      return;
    }

    /* Phase === "revealed" */
    const r = stop.reveal;
    const isLastStop = stop.id === STOPS.length;
    const scratchBtn = stop.hasScratchCard
      ? `<button class="btn-berry" id="open-scratch-btn" type="button">${
          state.scratchRevealed ? "🎁 مشاهده دوباره کارت طلایی درسا" : "✨ خراشیدن کارت طلایی هدیه!"
        }</button>`
      : "";

    els.stage.innerHTML = `
      <article class="quest-card">
        <div class="reveal-badge">✓ مهر شکسته شد · +${toFa(stop.xp)} XP</div>
        <h2 class="reveal-title">${r.icon} ${r.titleFa}</h2>
        <div class="reveal-en">${r.nameEn}</div>
        <p class="reveal-story">${r.story}</p>
        <div class="mission-box">${r.mission}</div>
        <div class="tip-box">${r.bonusTip}</div>
        <div class="stack-btns">
          ${scratchBtn}
          ${
            isLastStop
              ? `<button class="btn-gold" id="open-finale-btn" type="button">❤️ باز کردن نامه‌ی پایانی تولد ۲۹ سالگی!</button>`
              : `<button class="btn-gold" id="next-chapter-btn" type="button">آماده‌ای؟ شروع فصل ${toFa(stop.id + 1)} (مکان بعدی 🔒) ←</button>`
          }
        </div>
      </article>
    `;

    document.getElementById("open-scratch-btn")?.addEventListener("click", openScratchModal);
    document.getElementById("open-finale-btn")?.addEventListener("click", openFinaleModal);
    document.getElementById("next-chapter-btn")?.addEventListener("click", () => {
      state.currentStopId = stop.id + 1;
      state.clueIndex = 0;
      state.phase = "clues";
      state.codeInputOpen = false;
      saveState();
      renderAll();
    });
  }

  function unlockCurrentStop() {
    const stop = getStop(state.currentStopId);
    if (!state.completedIds.includes(stop.id)) {
      state.completedIds.push(stop.id);
      state.xp += stop.xp;
    }
    state.phase = "revealed";
    state.codeInputOpen = false;
    saveState();
    launchConfetti();
    renderAll();
  }

  function renderAll() {
    renderHud();
    renderStage();
  }

  function openVaultModal() {
    els.vaultGrid.innerHTML = STOPS.map((s) => {
      const done = state.completedIds.includes(s.id);
      return `
        <div class="vault-item ${done ? "unlocked" : ""}">
          <div class="vault-emoji">${done ? s.reveal.icon : "🔒"}</div>
          <div class="vault-name">${done ? s.reveal.stampLabel : `پاکتِ ${toFa(s.id)} (مخفی)`}</div>
        </div>
      `;
    }).join("");
    els.vaultModal.classList.remove("hidden");
  }

  function openScratchModal() {
    els.scratchModal.classList.remove("hidden");
    const canvas = els.scratchCanvas;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    if (state.scratchRevealed) {
      ctx.clearRect(0, 0, rect.width, rect.height);
      els.scratchStatus.textContent = "کارت طلایی باز شد! 🎉";
      els.scratchDoneBtn.classList.remove("hidden");
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, "#f5db9c");
    grad.addColorStop(0.5, "#d8a84d");
    grad.addColorStop(1, "#b4812b");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = "rgba(30, 18, 5, 0.72)";
    ctx.font = "700 17px Vazirmatn, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✨ با انگشتت اینجا رو بخراش ✨", rect.width / 2, rect.height / 2 + 5);

    els.scratchStatus.textContent = "با انگشتت فویل طلایی رو بخراش...";
    els.scratchDoneBtn.classList.add("hidden");

    let drawing = false;
    let strokes = 0;
    function scratchAt(xClient, yClient) {
      const r = canvas.getBoundingClientRect();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(xClient - r.left, yClient - r.top, 26, 0, Math.PI * 2);
      ctx.fill();
      if (++strokes > 24 && !state.scratchRevealed) {
        state.scratchRevealed = true;
        saveState();
        ctx.clearRect(0, 0, r.width, r.height);
        els.scratchStatus.textContent = "🎉 تبریک! کارت خرید آزاد درسا فعال شد!";
        els.scratchDoneBtn.classList.remove("hidden");
        launchConfetti();
        renderStage();
      }
    }
    canvas.onpointerdown = (e) => { drawing = true; canvas.setPointerCapture?.(e.pointerId); scratchAt(e.clientX, e.clientY); };
    canvas.onpointermove = (e) => { if (drawing) scratchAt(e.clientX, e.clientY); };
    canvas.onpointerup = () => { drawing = false; };
    canvas.onpointercancel = () => { drawing = false; };
  }

  function openFinaleModal() {
    els.finaleStats.textContent = `👑 سطح ۶: ملکه‌ی ۲۹ سالگی · ${toFa(state.xp)} XP · ۶ از ۶ مهر کریسمسی`;
    els.finaleModal.classList.remove("hidden");
    launchConfetti();
  }

  function startSnow() {
    const canvas = document.getElementById("snow-canvas");
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const flakes = Array.from({ length: 40 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.2, vy: 0.4 + Math.random() * 0.85,
      vx: -0.25 + Math.random() * 0.5, a: 0.22 + Math.random() * 0.48,
    }));
    window.addEventListener("resize", () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; });
    (function tick() {
      ctx.clearRect(0, 0, w, h);
      if (snowEnabled) {
        for (const f of flakes) {
          f.y += f.vy; f.x += f.vx + Math.sin(f.y * 0.012) * 0.25;
          if (f.y > h) { f.y = -6; f.x = Math.random() * w; }
          if (f.x > w) f.x = 0; if (f.x < 0) f.x = w;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 240, ${f.a})`; ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    })();
  }

  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = ["#f7e1ad", "#e5c178", "#d8435d", "#4cc38a", "#ffffff"];
    const parts = Array.from({ length: 75 }, () => ({
      x: w * (0.2 + Math.random() * 0.6), y: h * 0.35,
      vx: (Math.random() - 0.5) * 11, vy: -6 - Math.random() * 9,
      size: 4 + Math.random() * 5, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)], life: 95 + Math.random() * 45,
    }));
    (function frame() {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of parts) {
        if (p.life <= 0) continue;
        alive = true; p.x += p.vx; p.y += p.vy; p.vy += 0.26; p.rot += p.vrot; p.life -= 1;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.life / 30); ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65); ctx.restore();
      }
      if (alive) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    })();
  }

  function enterApp() {
    state.started = true;
    saveState();
    els.intro.classList.add("hidden");
    els.app.classList.remove("hidden");
    connectLiveChannel();
    renderAll();
  }

  els.startBtn.addEventListener("click", () => { launchConfetti(); enterApp(); });
  els.vaultBtn.addEventListener("click", openVaultModal);
  els.radarBtn.addEventListener("click", toggleRadar);
  els.snowBtn.addEventListener("click", () => { snowEnabled = !snowEnabled; els.snowBtn.classList.toggle("active", snowEnabled); });
  els.closeScratchBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.scratchDoneBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.closeVaultBtn.addEventListener("click", () => els.vaultModal.classList.add("hidden"));
  els.closeFinaleBtn.addEventListener("click", () => els.finaleModal.classList.add("hidden"));
  els.celebrateBtn.addEventListener("click", launchConfetti);
  els.resetBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    Object.assign(state, defaultState(), { started: true });
    els.vaultModal.classList.add("hidden");
    renderAll();
  });

  startSnow();
  if (state.started) enterApp();
})();
