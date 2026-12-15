(function () {
  "use strict";

  const UI_STORAGE_KEY = "dorsa_mystery_ui_v3";
  const STOPS = window.DORSA_STOPS || [];
  const RANKS = window.DORSA_RANKS || [];
  const REWARDS = window.DORSA_REWARDS || {};
  const SPECIAL = window.DORSA_SPECIAL_CODES || {};

  let serverEvents = [];
  let prevDerived = null;
  let derived = window.DorsaSync.deriveState([], []);
  const ui = loadUi();

  let snowEnabled = true;
  let radarActive = true;
  let watchId = null;
  let userCoords = null;
  let deviceHeading = null;
  let compassNeedsPermission = typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function";
  let compassListening = false;
  let toastTimer = null;
  let arrivedCooldownUntil = 0;
  let decryptShownForStop = null;
  let activeStoryCard = null;

  const els = {
    intro: document.getElementById("intro-screen"),
    prologue: document.getElementById("prologue-screen"),
    enterStoryBtn: document.getElementById("enter-story-btn"),
    app: document.getElementById("app-shell"),
    startBtn: document.getElementById("start-quest-btn"),
    stampsCount: document.getElementById("stamps-count"),
    syncPill: document.getElementById("sync-pill"),
    chapterDots: document.getElementById("chapter-dots"),
    stage: document.getElementById("stage-container"),
    vaultBtn: document.getElementById("vault-btn"),
    vaultRank: document.getElementById("vault-rank"),
    topCompassBtn: document.getElementById("top-compass-btn"),
    soundBtn: document.getElementById("sound-btn"),
    sealOverlay: document.getElementById("seal-overlay"),
    whisperToast: document.getElementById("whisper-toast"),
    whisperIcon: document.getElementById("whisper-icon"),
    whisperFrom: document.getElementById("whisper-from"),
    whisperText: document.getElementById("whisper-text"),
    scratchModal: document.getElementById("scratch-modal"),
    scratchUnderlay: document.getElementById("scratch-underlay"),
    closeScratchBtn: document.getElementById("close-scratch-btn"),
    scratchCanvas: document.getElementById("scratch-canvas"),
    scratchStatus: document.getElementById("scratch-status"),
    scratchDoneBtn: document.getElementById("scratch-done-btn"),
    vaultModal: document.getElementById("vault-modal"),
    closeVaultBtn: document.getElementById("close-vault-btn"),
    vaultGrid: document.getElementById("vault-grid"),
    finaleModal: document.getElementById("finale-modal"),
    finaleLetter: document.getElementById("finale-letter"),
    closeFinaleBtn: document.getElementById("close-finale-btn"),
    decryptOverlay: document.getElementById("decrypt-overlay"),
    decryptSlots: document.getElementById("decrypt-slots"),
    decryptOutput: document.getElementById("decrypt-output"),
    decryptSub: document.getElementById("decrypt-sub"),
    decryptContinueBtn: document.getElementById("decrypt-continue-btn"),
  };

  function defaultUi() {
    return {
      resetId: "epoch0",
      introDismissed: false,
      viewedClueIndex: 0,
      checkedTasks: {},
      riddlesSolved: [],
      scratchScratched: false,
      soundMuted: false,
      seenWhisperIds: [],
      offlineOverrides: [],
      codeBoxOpen: false,
    };
  }

  function loadUi() {
    try {
      const raw = localStorage.getItem(UI_STORAGE_KEY);
      if (!raw) return defaultUi();
      return Object.assign(defaultUi(), JSON.parse(raw));
    } catch {
      return defaultUi();
    }
  }

  function saveUi() {
    try { localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(ui)); } catch {}
  }

  function toFa(v) { return String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]); }
  function rich(s) { return s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function getStop(id) { return STOPS.find((s) => s.id === Number(id)); }

  function computeTotalXp(st) {
    let xp = 0;
    for (const id of st.completedChapters) {
      const s = getStop(id);
      if (s) xp += s.xp;
    }
    for (const id of Object.keys(ui.checkedTasks || {})) {
      const arr = ui.checkedTasks[id] || [];
      xp += arr.length * 15;
      if (arr.length >= 3) xp += 25;
    }
    xp += (ui.riddlesSolved || []).length * 50;
    return xp;
  }

  function getRank(xp) {
    let best = RANKS[0];
    for (const r of RANKS) if (xp >= r.minXp) best = r;
    return best;
  }

  /* Subtle Web Audio Christmas Chimes (iOS Safari Safe) */
  const SoundFX = (function () {
    let ctx = null;
    function ensure() {
      if (ui.soundMuted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }
    function tone(freq, startOffset, dur, gainVal, type) {
      const c = ensure();
      if (!c) return;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, c.currentTime + startOffset);
      g.gain.setValueAtTime(0.0001, c.currentTime + startOffset);
      g.gain.linearRampToValueAtTime(gainVal, c.currentTime + startOffset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + startOffset + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(c.currentTime + startOffset);
      osc.stop(c.currentTime + startOffset + dur + 0.02);
    }
    document.addEventListener("pointerdown", () => { ensure(); }, { once: true, passive: true });
    return {
      clueStep: () => { tone(659.25, 0, 0.16, 0.07); tone(987.77, 0.06, 0.18, 0.06); },
      taskCheck: () => { tone(783.99, 0, 0.14, 0.07); tone(1174.66, 0.05, 0.18, 0.07); },
      whisper: () => { tone(880, 0, 0.22, 0.07); tone(1318.5, 0.09, 0.28, 0.06); },
      riddleWin: () => { [784, 988, 1175, 1480].forEach((f, i) => tone(f, i * 0.06, 0.24, 0.07)); },
      waxBreak: () => { [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.055, 0.3, 0.08)); },
      scratchTick: () => { tone(2600 + Math.random() * 700, 0, 0.04, 0.025, "sine"); },
    };
  })();

  function playSealBreak() {
    SoundFX.waxBreak();
    els.sealOverlay.classList.remove("hidden", "cracked");
    requestAnimationFrame(() => {
      setTimeout(() => els.sealOverlay.classList.add("cracked"), 130);
      setTimeout(() => els.sealOverlay.classList.add("hidden"), 660);
    });
  }

  function showToast(icon, title, text) {
    els.whisperIcon.textContent = icon;
    els.whisperFrom.textContent = title;
    els.whisperText.textContent = text;
    els.whisperToast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.whisperToast.classList.add("hidden"), 6500);
  }

  /* Live Thermal Proximity + Real Compass Arrow (Default ON, ZERO Map!) */
  function haversineMeters(a1, o1, a2, o2) {
    const R = 6371000, rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(a2 - a1), dLon = rad(o2 - o1);
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a1)) * Math.cos(rad(a2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
  }

  function computeBearing(lat1, lon1, lat2, lon2) {
    const rad = (d) => (d * Math.PI) / 180;
    const deg = (r) => (r * 180) / Math.PI;
    const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
    const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
    return (deg(Math.atan2(y, x)) + 360) % 360;
  }

  function cardinalFa(b) {
    const dirs = ["شمال", "شمالِ شرق", "شرق", "جنوبِ شرق", "جنوب", "جنوبِ غرب", "غرب", "شمالِ غرب"];
    return dirs[Math.round(b / 45) % 8];
  }

  function normalizeAnswer(raw) {
    return String(raw || "")
      .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .trim()
      .toLowerCase();
  }

  function playDecryptCinema(meta) {
    if (!meta || !els.decryptOverlay) return;
    const chars = String(meta.finalCode || "KB69").split("");
    els.decryptSlots.innerHTML = chars
      .map((c) => `<div class="cryptex-slot filled">${c}</div>`)
      .join("");
    els.decryptSub.textContent = meta.decodedSub || "";
    els.decryptContinueBtn.classList.add("hidden");
    els.decryptOverlay.classList.remove("hidden");

    const target = meta.decodedHeadline || "FLOOR -1 · DOOR 69";
    const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789✦★";
    let step = 0;
    const totalSteps = 22;
    SoundFX.waxBreak();

    const timer = setInterval(() => {
      step++;
      const locked = Math.floor((step / totalSteps) * target.length);
      let out = "";
      for (let i = 0; i < target.length; i++) {
        if (i < locked || target[i] === " " || target[i] === "·" || target[i] === "-") {
          out += target[i];
        } else {
          out += glyphs[Math.floor(Math.random() * glyphs.length)];
        }
      }
      els.decryptOutput.textContent = out;
      if (step >= totalSteps) {
        clearInterval(timer);
        els.decryptOutput.textContent = target;
        SoundFX.riddleWin();
        launchConfetti();
        els.decryptContinueBtn.classList.remove("hidden");
      }
    }, 70);
  }

  function renderCompassBezelSvg() {
    return `
      <svg class="compass-bezel-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="54" stroke="#5c381e" stroke-width="1.4" />
        <circle cx="60" cy="60" r="49" stroke="#8a5a30" stroke-width="0.9" stroke-dasharray="2 3" />
        <text x="60" y="13" text-anchor="middle" fill="#4a2a14" font-family="Cormorant Garamond, Georgia, serif" font-size="11" font-weight="700">N</text>
        <text x="60" y="114" text-anchor="middle" fill="#4a2a14" font-family="Cormorant Garamond, Georgia, serif" font-size="10" font-weight="700">S</text>
        <text x="111" y="64" text-anchor="middle" fill="#4a2a14" font-family="Cormorant Garamond, Georgia, serif" font-size="10" font-weight="700">E</text>
        <text x="9" y="64" text-anchor="middle" fill="#4a2a14" font-family="Cormorant Garamond, Georgia, serif" font-size="10" font-weight="700">W</text>
        <!-- Diagonal Star Points -->
        <polygon points="60,60 85,35 66,60" fill="#8b5d34" opacity="0.55" />
        <polygon points="60,60 35,85 54,60" fill="#8b5d34" opacity="0.55" />
        <polygon points="60,60 85,85 60,66" fill="#8b5d34" opacity="0.55" />
        <polygon points="60,60 35,35 60,54" fill="#8b5d34" opacity="0.55" />
        <!-- Classic Engraved N/E/S/W Dual-Facet Star (image.png style) -->
        <polygon points="60,18 67,53 60,60" fill="#5b381f" />
        <polygon points="60,18 53,53 60,60" fill="#f7e7c8" stroke="#5b381f" stroke-width="0.8" />
        <polygon points="60,102 53,67 60,60" fill="#5b381f" />
        <polygon points="60,102 67,67 60,60" fill="#f7e7c8" stroke="#5b381f" stroke-width="0.8" />
        <polygon points="102,60 67,67 60,60" fill="#5b381f" />
        <polygon points="102,60 67,53 60,60" fill="#f7e7c8" stroke="#5b381f" stroke-width="0.8" />
        <polygon points="18,60 53,53 60,60" fill="#5b381f" />
        <polygon points="18,60 53,67 60,60" fill="#f7e7c8" stroke="#5b381f" stroke-width="0.8" />
        <circle cx="60" cy="60" r="4.5" fill="#b72a2c" stroke="#f8ebd0" stroke-width="1.2" />
      </svg>
    `;
  }

  function thermalInfo(stop, activeClue) {
    const targetCoords = (activeClue && activeClue.coords) || (stop && stop.coords);
    if (!userCoords || !targetCoords) return { cls: "cold", heat: "🧭 در حال قفل روی سیگنال...", dir: "چند لحظه صبر کن تا قطب‌نما روشن شه", angle: 0 };
    const m = haversineMeters(userCoords[0], userCoords[1], targetCoords[0], targetCoords[1]);
    const bearing = computeBearing(userCoords[0], userCoords[1], targetCoords[0], targetCoords[1]);
    const angle = deviceHeading !== null ? (bearing - deviceHeading + 360) % 360 : bearing;
    const dir = deviceHeading !== null
      ? `فلشِ قطب‌نما رو دنبال کن (${cardinalFa(bearing)})`
      : `به سمتِ ${cardinalFa(bearing)} حرکت کن`;
    if (m < 80) return { cls: "hot", heat: "💥 سوزان! دقیقاً همین‌جایی!", dir, angle };
    if (m < 220) return { cls: "warm", heat: "🔥 داغ شدی! خیلی نزدیکی!", dir, angle };
    if (m < 520) return { cls: "mild", heat: "🌬️ داره کم‌کم گرم میشه...", dir, angle };
    return { cls: "cold", heat: "❄️ هنوز کمی دوره، ادامه بده!", dir, angle };
  }

  function syncTopCompassBtn() {
    if (!els.topCompassBtn) return;
    els.topCompassBtn.classList.toggle("hidden", !compassNeedsPermission);
  }

  function updateCompassAndHeat() {
    const stop = getStop(derived.currentChapter);
    const activeClue = stop?.clues?.[ui.viewedClueIndex];
    if (!stop || derived.phase !== "clues" || activeClue?.type === "taxi") {
      delete document.body.dataset.heat;
      return;
    }
    const info = thermalInfo(stop, activeClue);
    document.body.dataset.heat = info.cls;
    const arrow = document.getElementById("compass-arrow");
    const heatEl = document.getElementById("compass-heat");
    const dirEl = document.getElementById("compass-dir");
    if (arrow) arrow.style.transform = `rotate(${Math.round(info.angle)}deg)`;
    if (heatEl) heatEl.textContent = info.heat;
    if (dirEl) dirEl.textContent = info.dir;
  }

  function attachCompassListener() {
    if (compassListening) return;
    compassListening = true;
    const handler = (e) => {
      if (typeof e.webkitCompassHeading === "number" && !isNaN(e.webkitCompassHeading)) {
        deviceHeading = e.webkitCompassHeading;
      } else if (e.absolute && typeof e.alpha === "number") {
        deviceHeading = (360 - e.alpha) % 360;
      }
      updateCompassAndHeat();
    };
    window.addEventListener("deviceorientationabsolute", handler, true);
    window.addEventListener("deviceorientation", handler, true);
  }

  async function requestCompassPermission() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res === "granted") {
          compassNeedsPermission = false;
          attachCompassListener();
        }
      } catch {}
    } else {
      compassNeedsPermission = false;
      attachCompassListener();
    }
    syncTopCompassBtn();
  }

  function ensureRadarStarted() {
    if (!navigator.geolocation || watchId !== null) return;
    if (!compassNeedsPermission) attachCompassListener();
    watchId = navigator.geolocation.watchPosition(
      (pos) => { userCoords = [pos.coords.latitude, pos.coords.longitude]; updateCompassAndHeat(); },
      () => {},
      { enableHighAccuracy: true, maximumAge: 6000, timeout: 15000 }
    );
  }

  function applyOfflineOverride(msg) {
    ui.offlineOverrides.push({ resetId: derived.resetId, id: "off_" + Date.now(), time: Math.floor(Date.now() / 1000), msg });
    saveUi();
    recompute(false);
    engine.send({ sender: "player", type: "offline_unlock", action: msg.type, chapter: msg.chapter || 0 });
  }

  function tryOfflineCode(rawCode) {
    const code = (rawCode || "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).trim();
    if (!code) return false;
    if (derived.currentChapter === 0 || derived.phase === "waiting_start") {
      if (code === STOPS[0].startCode) { applyOfflineOverride({ sender: "gm", type: "start_chapter", chapter: 1, clueMode: "all" }); return true; }
      return false;
    }
    const stop = getStop(derived.currentChapter);
    if (derived.phase === "clues" || derived.phase === "waiting_arrival") {
      if (stop && code === stop.arriveCode) { applyOfflineOverride({ sender: "gm", type: "approve_arrival", chapter: stop.id }); return true; }
      return false;
    }
    if (derived.phase === "revealed") {
      if (stop.hasScratchCard && !derived.scratchUnlocked && code === SPECIAL.scratch) { applyOfflineOverride({ sender: "gm", type: "unlock_scratch" }); return true; }
      if (stop.isFinale && !derived.finaleUnlocked && code === SPECIAL.finale) { applyOfflineOverride({ sender: "gm", type: "unlock_finale" }); return true; }
      const next = getStop(stop.id + 1);
      if (next && code === next.startCode) { applyOfflineOverride({ sender: "gm", type: "start_chapter", chapter: next.id, clueMode: "all" }); return true; }
    }
    return false;
  }

  function renderOfflineCodeBox(label) {
    return `
      <div class="code-fallback">
        <button class="btn-ghost btn-full" id="toggle-code-btn" type="button">
          ${ui.codeBoxOpen ? "بستن کد آفلاین" : `🔢 ${label}`}
        </button>
        ${ui.codeBoxOpen ? `
          <div class="code-row">
            <input id="secret-code-input" class="code-input" type="tel" inputmode="numeric" enterkeyhint="done" maxlength="4" placeholder="••••" autocomplete="off" />
            <button id="submit-code-btn" class="btn-gold" style="width:auto;padding:0.72rem 1.15rem;" type="button">باز کن</button>
          </div>
          <div id="code-err" class="code-err"></div>
        ` : ""}
      </div>
    `;
  }

  function bindOfflineCodeBox() {
    document.getElementById("toggle-code-btn")?.addEventListener("click", () => {
      ui.codeBoxOpen = !ui.codeBoxOpen;
      renderStage();
    });
    const run = () => {
      const inp = document.getElementById("secret-code-input");
      if (!tryOfflineCode(inp?.value || "")) {
        const err = document.getElementById("code-err");
        if (err) err.textContent = "کد درست نیست، دوباره بررسی کن ✨";
      }
    };
    document.getElementById("submit-code-btn")?.addEventListener("click", run);
    document.getElementById("secret-code-input")?.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  }

  const MYSTERY_WAIT_COPY = {
    1: { icon: "🥐", title: "عطرِ پاریس وسطِ برف...", sub: "مهرِ پاکتِ اول در حال شکستنه ✨" },
    2: { icon: "🔓", title: "رمزِ شهر در حال رمزگشاییه...", sub: "قفلِ مخفی تا لحظاتی دیگه باز میشه ✨" },
    3: { icon: "🗝️", title: "درِ شماره‌ی ۶۹ شناسایی شد...", sub: "رازِ پشتِ درِ مخفی در حال باز شدنه ✨" },
    4: { icon: "🕯️", title: "شمع‌های عمارتِ پلاک ۱۳ روشن شدن...", sub: "آماده‌ای برای قشنگ‌ترین لحظه‌ی ۲۹ سالگی؟ ❤️" },
  };

  function renderHud() {
    els.stampsCount.textContent = `${toFa(derived.completedChapters.length)} / ${toFa(STOPS.length)}`;
    els.chapterDots.innerHTML = STOPS.map((s) => {
      const done = derived.completedChapters.includes(s.id);
      const isCur = s.id === derived.currentChapter;
      return `<div class="mini-dot ${done ? "done" : isCur ? "current" : ""}"></div>`;
    }).join("");
  }

  function renderStage() {
    if (derived.currentChapter === 0 || derived.phase === "waiting_start") {
      delete document.body.dataset.heat;
      els.stage.innerHTML = `
        <article class="center-stage">
          <div class="radar-pulse" id="secret-tap-zone" style="margin-bottom:1.4rem;">🕯️</div>
          <h2 class="reveal-hero-title" style="margin-bottom:0.55rem;">جادوی امشب داره بیدار میشه...</h2>
          <p class="reveal-hero-story">پاکتِ اول تا لحظاتی دیگه باز میشه ✨</p>
          ${ui.codeBoxOpen ? `
            <div style="margin-top:1.2rem;width:100%;max-width:280px;">
              <div class="code-row">
                <input id="secret-code-input" class="code-input" type="tel" inputmode="numeric" enterkeyhint="done" maxlength="4" placeholder="••••" autocomplete="off" />
                <button id="submit-code-btn" class="btn-gold" style="width:auto;padding:0.72rem 1.15rem;" type="button">باز کن</button>
              </div>
              <div id="code-err" class="code-err"></div>
            </div>
          ` : ""}
        </article>
      `;
      let taps = 0;
      document.getElementById("secret-tap-zone")?.addEventListener("click", () => {
        if (++taps >= 3) { ui.codeBoxOpen = !ui.codeBoxOpen; renderStage(); }
      });
      bindOfflineCodeBox();
      return;
    }

    const stop = getStop(derived.currentChapter);

    if (activeStoryCard && stop && activeStoryCard.chapter === stop.id) {
      delete document.body.dataset.heat;
      const stopSlots = (derived.cipherSlots && derived.cipherSlots[stop.id]) || {};
      let cryptexHtml = "";
      if (stop.isCipherHunt && stop.cipherMeta) {
        const countSolved = Object.keys(stopSlots).length;
        const boxes = Array.from({ length: stop.cipherMeta.slots }, (_, idx) => {
          const val = stopSlots[idx];
          return `<div class="cryptex-slot ${val ? "filled" : ""}">${val || "?"}</div>`;
        }).join("");
        cryptexHtml = `
          <div class="cryptex-wrap">
            <div class="cryptex-label">
              <span>🔐 قفلِ رمزیِ شهر</span>
              <span>${toFa(countSolved)} از ${toFa(stop.cipherMeta.slots)} کشف شد</span>
            </div>
            <div class="cryptex-rack">${boxes}</div>
          </div>
        `;
      }
      const sr = activeStoryCard.storyReveal;
      const btnText = activeStoryCard.isLast ? "🔓 رمزگشاییِ کدِ کامل ✨ ←" : "ادامه به نشانه‌ی بعدی ←";
      els.stage.innerHTML = `
        <article class="center-stage">
          ${cryptexHtml}
          <div class="story-reveal-box">
            <div class="story-reveal-ico">${sr.icon || "✨"}</div>
            <div class="story-reveal-badge">✓ نشانه‌ی «${activeStoryCard.char}» قفل شد!</div>
            <h2 class="story-reveal-title">${sr.title}</h2>
            <p class="story-reveal-text">${rich(sr.text)}</p>
          </div>
          <div class="bottom-dock">
            <button class="btn-gold btn-hero" id="story-next-btn" type="button">${btnText}</button>
          </div>
        </article>
      `;
      document.getElementById("story-next-btn")?.addEventListener("click", () => {
        const card = activeStoryCard;
        activeStoryCard = null;
        SoundFX.clueStep();
        if (card.isLast) {
          renderHud();
          renderStage();
          if (stop.isCipherHunt && stop.cipherMeta && decryptShownForStop !== stop.id) {
            decryptShownForStop = stop.id;
            playDecryptCinema(stop.cipherMeta);
          } else {
            playSealBreak();
          }
        } else {
          ui.viewedClueIndex = Math.min(stop.clues.length - 1, card.clueIndex + 1);
          saveUi();
          renderStage();
        }
      });
      return;
    }

    if (derived.phase === "clues") {
      ensureRadarStarted();
      const maxClue = Math.min(derived.unlockedClueIndex, stop.clues.length - 1);
      if (ui.viewedClueIndex > maxClue) ui.viewedClueIndex = maxClue;
      const clue = stop.clues[ui.viewedClueIndex] || stop.clues[0];
      const total = stop.clues.length;
      const isFirst = ui.viewedClueIndex === 0;
      const isFinalClue = ui.viewedClueIndex === total - 1;
      const isWaitingNext =
        ui.waitingNextClue &&
        ui.waitingNextClue.chapter === stop.id &&
        ui.waitingNextClue.nextIndex > maxClue;

      if (isWaitingNext) {
        delete document.body.dataset.heat;
        els.stage.innerHTML = `
          <article class="center-stage">
            <div class="radar-pulse" style="margin-bottom:1.4rem;">🧭</div>
            <h2 class="reveal-hero-title" style="margin-bottom:0.55rem;">قفلِ قدم بعدی نزدیکه...</h2>
            <p class="reveal-hero-story">وقتی دقیقاً به این نقطه برسی،<br>سرنخ بعدی خودش آنلاک میشه ✨</p>
            <div style="margin-top:1rem;">
              <button class="btn-ghost" id="back-from-wait-clue" type="button">→ برگشت به سرنخ فعلی</button>
            </div>
          </article>
        `;
        document.getElementById("back-from-wait-clue")?.addEventListener("click", () => {
          ui.waitingNextClue = null;
          renderStage();
        });
        return;
      }

      const segs = stop.clues.map((_, i) => `<div class="clue-seg ${i <= ui.viewedClueIndex ? "active" : ""}"></div>`).join("");
      const cInfo = thermalInfo(stop, clue);

      const isTaxiClue = clue.type === "taxi";
      const isCipherClue = clue.type === "cipher";
      const stopSlots = (derived.cipherSlots && derived.cipherSlots[stop.id]) || {};
      const slotKey = typeof clue.slotIndex === "number" ? clue.slotIndex : ui.viewedClueIndex;
      const isThisCipherSolved = isCipherClue && Boolean(stopSlots[slotKey]);

      let cryptexHtml = "";
      if (stop.isCipherHunt && stop.cipherMeta) {
        const countSolved = Object.keys(stopSlots).length;
        const boxes = Array.from({ length: stop.cipherMeta.slots }, (_, idx) => {
          const val = stopSlots[idx];
          const isTarget = !val && isCipherClue && clue.slotIndex === idx;
          return `<div class="cryptex-slot ${val ? "filled" : isTarget ? "target" : ""}">${val || "?"}</div>`;
        }).join("");
        cryptexHtml = `
          <div class="cryptex-wrap">
            <div class="cryptex-label">
              <span>🔐 قفلِ رمزیِ شهر</span>
              <span>${toFa(countSolved)} از ${toFa(stop.cipherMeta.slots)} کشف شد</span>
            </div>
            <div class="cryptex-rack">${boxes}</div>
          </div>
        `;
      }

      let nextBtnHtml = "";
      if (isCipherClue && !isThisCipherSolved) {
        nextBtnHtml = "";
      } else if (isFinalClue) {
        nextBtnHtml = `<button class="btn-gold btn-hero" id="arrived-btn" type="button">رسیدیم! 🔑</button>`;
      } else {
        const lbl = clue.nextLabel || "سرنخ بعدی ←";
        nextBtnHtml = `<button class="btn-gold btn-hero" id="next-clue-btn" type="button">${lbl}</button>`;
      }

      let centerBodyHtml = "";
      if (isTaxiClue) {
        delete document.body.dataset.heat;
        const yGoUrl = clue.yandexCoords
          ? `https://3.redirect.app.yandex.net/route?end-lat=${clue.yandexCoords[0]}&end-lon=${clue.yandexCoords[1]}&appmetrica_tracking_id=1178268795219780156`
          : `https://yandex.com/maps/?text=${encodeURIComponent(clue.yandexQuery)}`;
        centerBodyHtml = `
          <div class="taxi-emblem">🚕</div>
          <p class="big-clue-text" style="margin-bottom:1.1rem;">${rich(clue.text)}</p>
          <div class="yandex-copy-box">
            <span id="yandex-query-text" class="yandex-code">${clue.yandexQuery}</span>
            <button id="copy-yandex-btn" class="copy-chip" type="button">📋 کپی</button>
          </div>
          <a class="btn-ghost yandex-link-btn" href="${yGoUrl}" target="_blank" rel="noopener">🚕 باز کردن مستقیم در Yandex Go</a>
        `;
      } else {
        document.body.dataset.heat = cInfo.cls;
        const cipherDockHtml = isCipherClue && !isThisCipherSolved
          ? `
            <div class="cipher-dock">
              <div class="cipher-input-row">
                <input id="cipher-answer-input" class="cipher-input" type="text" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="${clue.placeholder || "رمز را بنویس..."}" />
                <button id="cipher-submit-btn" class="btn-gold cipher-submit" type="button">🔓 ثبت</button>
              </div>
              <div id="cipher-err" class="code-err"></div>
              <div class="cipher-meta-row">
                <button id="cipher-hint-btn" class="cipher-hint-btn" type="button">💡 راهنمای کوچک</button>
                ${!isFirst ? `<button class="cipher-hint-btn" id="prev-clue-btn" type="button">→ کلید قبلی</button>` : ""}
              </div>
              <div id="cipher-hint-box" class="cipher-hint-box hidden">${clue.hint || ""}</div>
            </div>
          `
          : isCipherClue && isThisCipherSolved
            ? `<div class="time-pill" style="color:#a8f0ca;border-color:rgba(92,224,158,0.45);background:rgba(47,163,107,0.18);">✓ کدِ «${stopSlots[slotKey]}» ثبت شد!</div>`
            : "";

        centerBodyHtml = `
          ${cryptexHtml}
          <div class="compass-big ${isCipherClue ? "compact" : ""}">
            ${renderCompassBezelSvg()}
            <div id="compass-arrow" class="compass-big-arrow" style="transform:rotate(${Math.round(cInfo.angle)}deg)">
              <svg viewBox="0 0 24 24" width="40" height="40" fill="none">
                <path d="M12 1.5L18.5 19.5L12 15.2L5.5 19.5L12 1.5Z" fill="#b72a2c" stroke="#fff7e6" stroke-width="1.3"/>
              </svg>
            </div>
          </div>
          <div id="compass-heat" class="heat-headline">${cInfo.heat}</div>
          <div id="compass-dir" class="heat-dir">${cInfo.dir}</div>
          <p class="big-clue-text">${rich(clue.text)}</p>
          ${cipherDockHtml}
        `;
      }

      const showBottomDock = !(isCipherClue && !isThisCipherSolved);
      els.stage.innerHTML = `
        <article class="center-stage">
          <div class="stage-kicker">${stop.mysteryTitle} · ${clue.label}</div>
          <div class="clue-segs-mini">${segs}</div>
          ${centerBodyHtml}
          ${showBottomDock ? `
            <div class="bottom-dock">
              <div class="nav-controls ${isFirst ? "single" : ""}">
                ${isFirst ? "" : `<button class="btn-ghost" id="prev-clue-btn" type="button">→ قبلی</button>`}
                ${nextBtnHtml}
              </div>
            </div>
          ` : ""}
        </article>
      `;

      const submitCipher = () => {
        const inp = document.getElementById("cipher-answer-input");
        const err = document.getElementById("cipher-err");
        const val = normalizeAnswer(inp?.value || "");
        const accepted = (clue.accept || []).map((a) => normalizeAnswer(a));
        if (val && accepted.includes(val)) {
          SoundFX.riddleWin();
          launchConfetti();
          const cIdx = ui.viewedClueIndex;
          const payload = {
            sender: "player",
            type: "cipher_solved",
            chapter: stop.id,
            clueIndex: cIdx,
            slotIndex: clue.slotIndex,
            char: clue.displayChar,
          };
          engine.send(payload);
          if (!derived.cipherSlots[stop.id]) derived.cipherSlots[stop.id] = {};
          derived.cipherSlots[stop.id][slotKey] = clue.displayChar;
          if (cIdx < total - 1) {
            derived.unlockedClueIndex = Math.max(derived.unlockedClueIndex, cIdx + 1);
            prevDerived = JSON.parse(JSON.stringify(derived));
            if (clue.storyReveal) {
              activeStoryCard = { chapter: stop.id, clueIndex: cIdx, char: clue.displayChar, storyReveal: clue.storyReveal, isLast: false };
            } else {
              ui.viewedClueIndex = cIdx + 1;
            }
            saveUi();
            renderStage();
          } else {
            if (!derived.completedChapters.includes(stop.id)) derived.completedChapters.push(stop.id);
            derived.phase = "revealed";
            prevDerived = JSON.parse(JSON.stringify(derived));
            saveUi();
            renderHud();
            if (clue.storyReveal) {
              activeStoryCard = { chapter: stop.id, clueIndex: cIdx, char: clue.displayChar, storyReveal: clue.storyReveal, isLast: true };
              renderStage();
            } else {
              renderStage();
              if (stop.isCipherHunt && stop.cipherMeta && decryptShownForStop !== stop.id) {
                decryptShownForStop = stop.id;
                playDecryptCinema(stop.cipherMeta);
              } else {
                playSealBreak();
              }
            }
          }
        } else {
          if (inp) {
            inp.classList.remove("wrong");
            void inp.offsetWidth;
            inp.classList.add("wrong");
          }
          if (err) err.textContent = "هنوز درست نیست — دوباره به نشانه نگاه کن یا راهنما رو بزن ✨";
        }
      };

      document.getElementById("cipher-submit-btn")?.addEventListener("click", submitCipher);
      document.getElementById("cipher-answer-input")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") submitCipher();
      });
      document.getElementById("cipher-hint-btn")?.addEventListener("click", () => {
        document.getElementById("cipher-hint-box")?.classList.toggle("hidden");
      });

      document.getElementById("copy-yandex-btn")?.addEventListener("click", async (e) => {
        try { await navigator.clipboard.writeText(clue.yandexQuery); } catch {}
        SoundFX.taskCheck();
        e.currentTarget.textContent = "✅ کپی شد!";
        setTimeout(() => { if (e.currentTarget) e.currentTarget.textContent = "📋 کپی"; }, 2200);
      });

      document.getElementById("prev-clue-btn")?.addEventListener("click", () => {
        ui.viewedClueIndex = Math.max(0, ui.viewedClueIndex - 1);
        saveUi();
        renderStage();
      });
      document.getElementById("next-clue-btn")?.addEventListener("click", () => {
        if (ui.viewedClueIndex < maxClue) {
          ui.viewedClueIndex = Math.min(maxClue, ui.viewedClueIndex + 1);
          saveUi();
          SoundFX.clueStep();
          renderStage();
        } else {
          ui.waitingNextClue = { chapter: stop.id, nextIndex: maxClue + 1 };
          if (Date.now() >= arrivedCooldownUntil) {
            arrivedCooldownUntil = Date.now() + 4000;
            engine.send({ sender: "player", type: "request_clue", chapter: stop.id, nextIndex: maxClue + 1 });
          }
          SoundFX.clueStep();
          renderStage();
        }
      });
      document.getElementById("arrived-btn")?.addEventListener("click", () => {
        if (Date.now() < arrivedCooldownUntil) return;
        arrivedCooldownUntil = Date.now() + 4000;
        ui.codeBoxOpen = false;
        saveUi();
        engine.send({ sender: "player", type: "arrived", chapter: stop.id });
        derived.phase = "waiting_arrival";
        renderStage();
      });
      return;
    }

    if (derived.phase === "waiting_arrival") {
      delete document.body.dataset.heat;
      const m = MYSTERY_WAIT_COPY[stop.id] || { icon: "✨", title: "در حال گشودنِ راز...", sub: "چند لحظه صبر کن ✨" };
      els.stage.innerHTML = `
        <article class="center-stage">
          <div class="radar-pulse" id="secret-tap-zone" style="margin-bottom:1.5rem;">${m.icon}</div>
          <h2 class="reveal-hero-title" style="margin-bottom:0.55rem;">${m.title}</h2>
          <p class="reveal-hero-story">${m.sub}</p>
          ${ui.codeBoxOpen ? `
            <div style="margin-top:1.2rem;width:100%;max-width:280px;">
              <div class="code-row">
                <input id="secret-code-input" class="code-input" type="tel" inputmode="numeric" enterkeyhint="done" maxlength="4" placeholder="••••" autocomplete="off" />
                <button id="submit-code-btn" class="btn-gold" style="width:auto;padding:0.72rem 1.15rem;" type="button">باز کن</button>
              </div>
              <div id="code-err" class="code-err"></div>
            </div>
          ` : ""}
        </article>
      `;
      let taps = 0;
      document.getElementById("secret-tap-zone")?.addEventListener("click", () => {
        if (++taps >= 3) { ui.codeBoxOpen = !ui.codeBoxOpen; renderStage(); }
      });
      bindOfflineCodeBox();
      return;
    }

    /* Phase === "revealed" — Clean Suggested Time + Dedicated Intermission Screen (ZERO footer clutter!) */
    delete document.body.dataset.heat;
    const r = stop.reveal;
    const isLastStop = stop.id === STOPS.length;

    if (ui.intermissionForStop === stop.id && !isLastStop) {
      els.stage.innerHTML = `
        <article class="center-stage">
          <div class="intermission-glow">${r.icon}</div>
          <div class="time-pill">⏱️ ${r.suggestedTime}</div>
          <h2 class="intermission-title">فعلاً لذت ببر ✨</h2>
          <p class="intermission-copy">مأموریت بعدی به‌زودی شروع میشه</p>
          <div class="intermission-actions">
            <button class="btn-ghost" id="back-to-details-btn" type="button">→ جزئیات اینجا</button>
            <button class="intermission-key-btn" id="toggle-code-btn" type="button" title="کد آفلاین">${ui.codeBoxOpen ? "✕" : "🔑"}</button>
            ${ui.codeBoxOpen ? `
              <div class="code-row" style="width:100%;">
                <input id="secret-code-input" class="code-input" type="tel" inputmode="numeric" enterkeyhint="done" maxlength="4" placeholder="••••" autocomplete="off" />
                <button id="submit-code-btn" class="btn-gold" style="width:auto;padding:0.72rem 1.15rem;" type="button">باز کن</button>
              </div>
              <div id="code-err" class="code-err"></div>
            ` : ""}
          </div>
        </article>
      `;
      document.getElementById("back-to-details-btn")?.addEventListener("click", () => {
        ui.intermissionForStop = null;
        ui.codeBoxOpen = false;
        saveUi();
        renderStage();
      });
      bindOfflineCodeBox();
      return;
    }

    let specialGateHtml = "";
    if (stop.hasScratchCard && derived.scratchUnlocked && !ui.scratchScratched) {
      specialGateHtml = `<button class="btn-berry" id="open-scratch-btn" type="button">✨ خراشیدن کارت طلایی هدیه!</button>`;
    }
    if (stop.isFinale && derived.finaleUnlocked) {
      specialGateHtml = `<button class="btn-gold" id="open-finale-btn" type="button">❤️ باز کردن نامه‌ی عاشقانه و شمع ۲۹ سالگی!</button>`;
    }

    const decodedKeycardHtml = stop.isCipherHunt && stop.cipherMeta
      ? `
        <div class="decoded-keycard">
          <div class="cryptex-rack" style="margin-bottom:0.75rem;">
            ${stop.cipherMeta.finalCode.split("").map((ch) => `<div class="cryptex-slot filled" style="height:46px;font-size:1.45rem;">${ch}</div>`).join("")}
          </div>
          <div class="decoded-keycard-code" dir="ltr">${stop.cipherMeta.decodedHeadline}</div>
          <div class="decoded-keycard-addr">${r.address}</div>
        </div>
      `
      : "";

    const bottomBtnHtml = !isLastStop
      ? `<button class="btn-ghost btn-full" id="enter-intermission-btn" type="button">آماده برای مرحله‌ی بعد ✨</button>`
      : (!derived.finaleUnlocked ? renderOfflineCodeBox("کد آفلاین") : "");

    els.stage.innerHTML = `
      <article class="center-stage">
        <div class="reveal-hero-icon">${r.icon}</div>
        <h2 class="reveal-hero-title">${r.titleFa}</h2>
        <div class="reveal-hero-en">${r.nameEn}</div>
        <div class="time-pill">⏱️ ${r.suggestedTime}</div>
        ${decodedKeycardHtml}
        <p class="reveal-hero-story">${r.story}</p>
        <div class="reveal-wide">
          <div class="stack-btns">
            ${specialGateHtml}
            ${bottomBtnHtml}
          </div>
        </div>
      </article>
    `;

    document.getElementById("enter-intermission-btn")?.addEventListener("click", () => {
      ui.intermissionForStop = stop.id;
      ui.codeBoxOpen = false;
      saveUi();
      renderStage();
    });

    document.getElementById("open-scratch-btn")?.addEventListener("click", openScratchModal);
    document.getElementById("open-finale-btn")?.addEventListener("click", openFinaleModal);
    bindOfflineCodeBox();
  }

  function openVaultModal() {
    const xp = computeTotalXp(derived);
    const rank = getRank(xp);
    if (els.vaultRank) els.vaultRank.textContent = `سطح ${toFa(rank.level)} · ${rank.title} · ${toFa(xp)} XP`;
    els.vaultGrid.innerHTML = STOPS.map((s) => {
      const done = derived.completedChapters.includes(s.id);
      return `<div class="vault-item ${done ? "unlocked" : ""}"><div class="vault-emoji">${done ? s.reveal.icon : "🔒"}</div><div class="vault-name">${done ? s.reveal.stampLabel : `پاکتِ ${toFa(s.id)}`}</div></div>`;
    }).join("");
    els.vaultModal.classList.remove("hidden");
  }

  function openScratchModal() {
    if (!derived.scratchUnlocked) return;
    const v = REWARDS.scratchVoucher;
    els.scratchUnderlay.innerHTML = `<div class="voucher-tag">${v.tag}</div><div class="voucher-headline">${v.headline}</div><p class="voucher-copy">${v.copy}</p>`;
    els.scratchModal.classList.remove("hidden");
    requestAnimationFrame(() => {
      const canvas = els.scratchCanvas, rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      if (ui.scratchScratched) {
        ctx.clearRect(0, 0, rect.width, rect.height);
        els.scratchStatus.textContent = "کارت طلایی باز شد! 🎉";
        els.scratchDoneBtn.classList.remove("hidden");
        return;
      }
      const g = ctx.createLinearGradient(0, 0, rect.width, rect.height);
      g.addColorStop(0, "#f5db9c"); g.addColorStop(0.5, "#d8a84d"); g.addColorStop(1, "#b4812b");
      ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = g; ctx.fillRect(0, 0, rect.width, rect.height);
      ctx.fillStyle = "rgba(30,18,5,0.75)"; ctx.font = "700 17px Vazirmatn, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("✨ با انگشتت اینجا رو بخراش ✨", rect.width / 2, rect.height / 2 + 5);
      els.scratchStatus.textContent = "با انگشتت فویل طلایی رو بخراش...";
      els.scratchDoneBtn.classList.add("hidden");
      let drawing = false, strokes = 0, lastTick = 0;
      const scratchAt = (cx, cy) => {
        const r = canvas.getBoundingClientRect();
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath(); ctx.arc(cx - r.left, cy - r.top, 26, 0, Math.PI * 2); ctx.fill();
        if (Date.now() - lastTick > 110) { lastTick = Date.now(); SoundFX.scratchTick(); }
        if (++strokes > 24 && !ui.scratchScratched) {
          ui.scratchScratched = true; saveUi();
          ctx.clearRect(0, 0, r.width, r.height);
          els.scratchStatus.textContent = "🎉 تبریک! کارت خرید آزاد درسا فعال شد!";
          els.scratchDoneBtn.classList.remove("hidden");
          SoundFX.waxBreak(); launchConfetti(); renderStage();
        }
      };
      canvas.onpointerdown = (e) => { drawing = true; canvas.setPointerCapture?.(e.pointerId); scratchAt(e.clientX, e.clientY); };
      canvas.onpointermove = (e) => { if (drawing) scratchAt(e.clientX, e.clientY); };
      canvas.onpointerup = canvas.onpointercancel = () => { drawing = false; };
    });
  }

  function openFinaleModal() {
    if (!derived.finaleUnlocked) return;
    const paras = (REWARDS.finaleLetter || []).map((p) => `<p>${p}</p>`).join("");
    els.finaleLetter.innerHTML = `
      <div class="parchment-letter-body">${paras}</div>
      <div class="webgl-candle-stage">
        <canvas id="candle-webgl" class="candle-webgl-canvas" aria-label="شمع روشن ۲۹ سالگی"></canvas>
        <div id="candle-css-fallback" class="candle-wrap hidden">
          <div class="candle-flame"></div>
          <div class="candle-wick"></div>
          <div class="candle-body"></div>
        </div>
      </div>
    `;
    els.finaleModal.classList.remove("hidden");
    requestAnimationFrame(() => {
      const c = document.getElementById("candle-webgl");
      const ok = window.DorsaWebGL && window.DorsaWebGL.mountCandleShader(c);
      if (!ok) {
        c?.classList.add("hidden");
        document.getElementById("candle-css-fallback")?.classList.remove("hidden");
      }
    });
    launchConfetti();
  }

  function recompute(isHydration) {
    const next = window.DorsaSync.deriveState(serverEvents, ui.offlineOverrides);
    if (next.resetId !== ui.resetId) {
      Object.assign(ui, defaultUi(), { resetId: next.resetId });
      decryptShownForStop = null;
      activeStoryCard = null;
      saveUi();
      els.decryptOverlay?.classList.add("hidden");
      els.app.classList.add("hidden");
      els.prologue.classList.add("hidden");
      els.intro.classList.remove("hidden");
    }
    const prev = prevDerived;
    derived = next;
    prevDerived = JSON.parse(JSON.stringify(next));

    if (!isHydration && prev) {
      if (next.currentChapter !== prev.currentChapter && next.phase === "clues") {
        ui.viewedClueIndex = 0;
        ui.intermissionForStop = null;
        ui.codeBoxOpen = false;
        activeStoryCard = null;
        saveUi();
        playSealBreak();
        launchConfetti();
      } else if (next.completedChapters.length > prev.completedChapters.length) {
        ui.codeBoxOpen = false;
        saveUi();
        const doneStop = getStop(next.currentChapter);
        if (doneStop && doneStop.isCipherHunt && doneStop.cipherMeta) {
          if (!activeStoryCard && decryptShownForStop !== doneStop.id) {
            decryptShownForStop = doneStop.id;
            playDecryptCinema(doneStop.cipherMeta);
          }
        } else {
          playSealBreak();
          launchConfetti();
        }
      } else if (next.unlockedClueIndex > prev.unlockedClueIndex) {
        ui.viewedClueIndex = next.unlockedClueIndex;
        ui.waitingNextClue = null;
        activeStoryCard = null;
        saveUi();
        SoundFX.clueStep();
      }
      if (next.scratchUnlocked && !prev.scratchUnlocked && !ui.scratchScratched) {
        setTimeout(() => {
          openScratchModal();
          launchConfetti();
        }, 620);
      }
      if (next.finaleUnlocked && !prev.finaleUnlocked) {
        playSealBreak();
        launchConfetti();
        openFinaleModal();
      }
    }

    if (next.lastWhisper && !ui.seenWhisperIds.includes(next.lastWhisper.id)) {
      const age = Math.floor(Date.now() / 1000) - next.lastWhisper.time;
      ui.seenWhisperIds.push(next.lastWhisper.id);
      saveUi();
      if (!isHydration && age <= 600) {
        SoundFX.whisper();
        showToast("✨", "یک نجوا توی برف...", next.lastWhisper.text);
      }
    }

    if (ui.introDismissed) {
      els.intro.classList.add("hidden");
      els.app.classList.remove("hidden");
      renderHud();
      renderStage();
    }
  }

  function startSnow() {
    const canvas = document.getElementById("snow-canvas"), ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth), h = (canvas.height = window.innerHeight);
    const flakes = Array.from({ length: 38 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.2, vy: 0.4 + Math.random() * 0.85, vx: -0.25 + Math.random() * 0.5, a: 0.22 + Math.random() * 0.48 }));
    window.addEventListener("resize", () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; });
    (function tick() {
      ctx.clearRect(0, 0, w, h);
      if (snowEnabled) for (const f of flakes) {
        f.y += f.vy; f.x += f.vx + Math.sin(f.y * 0.012) * 0.25;
        if (f.y > h) { f.y = -6; f.x = Math.random() * w; }
        if (f.x > w) f.x = 0; if (f.x < 0) f.x = w;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,250,240,${f.a})`; ctx.fill();
      }
      requestAnimationFrame(tick);
    })();
  }

  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas"), ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth), h = (canvas.height = window.innerHeight);
    const colors = ["#f7e1ad", "#e5c178", "#d8435d", "#4cc38a", "#ffffff"];
    const parts = Array.from({ length: 75 }, () => ({ x: w * (0.2 + Math.random() * 0.6), y: h * 0.35, vx: (Math.random() - 0.5) * 11, vy: -6 - Math.random() * 9, size: 4 + Math.random() * 5, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 0.25, color: colors[Math.floor(Math.random() * colors.length)], life: 95 + Math.random() * 45 }));
    (function frame() {
      ctx.clearRect(0, 0, w, h); let alive = false;
      for (const p of parts) {
        if (p.life <= 0) continue; alive = true; p.x += p.vx; p.y += p.vy; p.vy += 0.26; p.rot += p.vrot; p.life -= 1;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, p.life / 30); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65); ctx.restore();
      }
      if (alive) requestAnimationFrame(frame); else ctx.clearRect(0, 0, w, h);
    })();
  }

  const engine = window.DorsaSync.createEngine({
    onStatus: (s) => {
      els.syncPill.className = s === "online" ? "sync-dot" : s === "offline" ? "sync-dot offline" : "sync-dot syncing";
      els.syncPill.title = s === "online" ? "متصل" : s === "offline" ? "آفلاین" : "در حال همگام‌سازی";
    },
    onEvents: (events, isHydration) => { serverEvents = events; recompute(isHydration); },
  });

  els.startBtn.addEventListener("click", () => {
    requestCompassPermission();
    ensureRadarStarted();
    SoundFX.clueStep();
    els.intro.classList.add("hidden");
    els.prologue.classList.remove("hidden");
  });
  els.enterStoryBtn.addEventListener("click", () => {
    ui.introDismissed = true; saveUi();
    SoundFX.waxBreak(); launchConfetti();
    els.prologue.classList.add("hidden");
    els.app.classList.remove("hidden");
    if (derived.currentChapter === 0) {
      engine.send({ sender: "player", type: "ready_to_start" });
    }
    renderHud(); renderStage();
  });
  els.vaultBtn.addEventListener("click", openVaultModal);
  els.topCompassBtn?.addEventListener("click", requestCompassPermission);
  els.syncPill.addEventListener("click", () => engine.resyncHard());
  els.soundBtn.addEventListener("click", () => {
    ui.soundMuted = !ui.soundMuted; saveUi();
    els.soundBtn.textContent = ui.soundMuted ? "🔇" : "🔊";
    els.soundBtn.classList.toggle("active", !ui.soundMuted);
  });
  els.closeScratchBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.scratchDoneBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.closeVaultBtn.addEventListener("click", () => els.vaultModal.classList.add("hidden"));
  els.closeFinaleBtn.addEventListener("click", () => {
    window.DorsaWebGL?.unmountCandleShader();
    els.finaleModal.classList.add("hidden");
  });
  els.decryptContinueBtn?.addEventListener("click", () => els.decryptOverlay.classList.add("hidden"));

  els.soundBtn.textContent = ui.soundMuted ? "🔇" : "🔊";
  els.soundBtn.classList.toggle("active", !ui.soundMuted);
  syncTopCompassBtn();
  window.DorsaWebGL?.initMapShader(document.getElementById("webgl-bg"));
  window.DorsaMapArt?.init(document.getElementById("rough-map-canvas"), document.getElementById("santa-anim-canvas"));
  startSnow();
  engine.start();
})();
