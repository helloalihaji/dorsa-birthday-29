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

  const els = {
    intro: document.getElementById("intro-screen"),
    app: document.getElementById("app-shell"),
    startBtn: document.getElementById("start-quest-btn"),
    rankLvl: document.getElementById("rank-lvl"),
    rankTitle: document.getElementById("rank-title"),
    stampsCount: document.getElementById("stamps-count"),
    chapterInd: document.getElementById("chapter-indicator"),
    syncPill: document.getElementById("sync-pill"),
    xpLabel: document.getElementById("xp-label"),
    xpFill: document.getElementById("xp-fill"),
    chapterDots: document.getElementById("chapter-dots"),
    stage: document.getElementById("stage-container"),
    vaultBtn: document.getElementById("vault-btn"),
    soundBtn: document.getElementById("sound-btn"),
    snowBtn: document.getElementById("snow-btn"),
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
    finaleStats: document.getElementById("finale-stats"),
    celebrateBtn: document.getElementById("celebrate-btn"),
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

  function thermalInfo(stop) {
    if (!userCoords || !stop) return { cls: "cold", heat: "🧭 در حال قفل روی سیگنال...", dir: "چند لحظه صبر کن تا قطب‌نما روشن شه", angle: 0 };
    const m = haversineMeters(userCoords[0], userCoords[1], stop.coords[0], stop.coords[1]);
    const bearing = computeBearing(userCoords[0], userCoords[1], stop.coords[0], stop.coords[1]);
    const angle = deviceHeading !== null ? (bearing - deviceHeading + 360) % 360 : bearing;
    const dir = deviceHeading !== null
      ? `فلشِ قطب‌نما رو دنبال کن (${cardinalFa(bearing)})`
      : `به سمتِ ${cardinalFa(bearing)} حرکت کن`;
    if (m < 85) return { cls: "hot", heat: "💥 سوزان! دقیقاً همین‌جایی!", dir, angle };
    if (m < 230) return { cls: "warm", heat: "🔥 داغ شدی! خیلی نزدیکی!", dir, angle };
    if (m < 550) return { cls: "mild", heat: "🌬️ داره کم‌کم گرم میشه...", dir, angle };
    return { cls: "cold", heat: "❄️ هنوز کمی دوره، ادامه بده!", dir, angle };
  }

  function updateCompassAndHeat() {
    const stop = getStop(derived.currentChapter);
    if (!stop || derived.phase !== "clues") {
      delete document.body.dataset.heat;
      return;
    }
    const info = thermalInfo(stop);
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
          renderStage();
        }
      } catch {}
    } else {
      compassNeedsPermission = false;
      attachCompassListener();
    }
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
      if (stop.id === 3 && !derived.scratchUnlocked && code === SPECIAL.scratch) { applyOfflineOverride({ sender: "gm", type: "unlock_scratch" }); return true; }
      if (stop.id === 6 && !derived.finaleUnlocked && code === SPECIAL.finale) { applyOfflineOverride({ sender: "gm", type: "unlock_finale" }); return true; }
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
        if (err) err.textContent = "کد درست نیست! کد ۴ رقمی رو از روی گوشی علی بپرس 😉";
      }
    };
    document.getElementById("submit-code-btn")?.addEventListener("click", run);
    document.getElementById("secret-code-input")?.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  }

  function renderHud() {
    const xp = computeTotalXp(derived);
    const rank = getRank(xp);
    const pct = Math.max(5, Math.min(100, Math.round((xp / 1850) * 100)));
    els.rankLvl.textContent = `سطح ${toFa(rank.level)}`;
    els.rankTitle.textContent = rank.title;
    els.stampsCount.textContent = `${toFa(derived.completedChapters.length)} / ${toFa(STOPS.length)}`;
    els.xpLabel.textContent = `${toFa(xp)} XP`;
    els.xpFill.style.width = `${pct}%`;

    const cur = getStop(derived.currentChapter);
    if (!cur || derived.phase === "waiting_start") {
      els.chapterInd.textContent = "در انتظار فرمان شروع علی... 🔒";
    } else if (derived.phase === "revealed") {
      els.chapterInd.textContent = `فصل ${toFa(cur.id)} از ${toFa(STOPS.length)} · کشف شد! ✨`;
    } else {
      els.chapterInd.textContent = `فصل ${toFa(cur.id)} از ${toFa(STOPS.length)} · مکان ناشناس 🔒`;
    }

    els.chapterDots.innerHTML = STOPS.map((s) => {
      const done = derived.completedChapters.includes(s.id);
      const isCur = s.id === derived.currentChapter;
      const cls = ["chap-dot", done ? "done" : "", isCur ? "current" : ""].filter(Boolean).join(" ");
      const icon = done ? s.reveal.icon : isCur ? "🧭" : "🔒";
      return `<div class="${cls}">${icon} ${toFa(s.id)}</div>`;
    }).join("");
  }

  function renderStage() {
    if (derived.currentChapter === 0 || derived.phase === "waiting_start") {
      delete document.body.dataset.heat;
      els.stage.innerHTML = `
        <article class="quest-card">
          <div class="radar-wait">
            <div class="radar-pulse">🕯️</div>
            <h2 class="wait-title">آماده برای شروع ماجراجویی؟</h2>
            <p class="wait-desc">
              پاکتِ اول مهروموم شده و قفله! همین که علی از روی گوشیش فرمانِ شروع رو بزنه،
              اولین سرنخ روی صفحه ظاهر میشه ✨
            </p>
            ${renderOfflineCodeBox("یا کد ۴ رقمی شروع فصل ۱ از علی")}
          </div>
        </article>
      `;
      bindOfflineCodeBox();
      return;
    }

    const stop = getStop(derived.currentChapter);

    if (derived.phase === "clues") {
      ensureRadarStarted();
      const maxClue = Math.min(derived.unlockedClueIndex, stop.clues.length - 1);
      if (ui.viewedClueIndex > maxClue) ui.viewedClueIndex = maxClue;
      const clue = stop.clues[ui.viewedClueIndex] || stop.clues[0];
      const total = stop.clues.length;
      const isFirst = ui.viewedClueIndex === 0;
      const isLastOpen = ui.viewedClueIndex === maxClue;
      const allCluesOpen = maxClue === total - 1;
      const segs = stop.clues.map((_, i) => `<div class="clue-seg ${i <= ui.viewedClueIndex ? "active" : ""}"></div>`).join("");
      const cInfo = thermalInfo(stop);
      document.body.dataset.heat = cInfo.cls;

      let nextBtnHtml = "";
      if (!isLastOpen) {
        nextBtnHtml = `<button class="btn-gold" id="next-clue-btn" type="button">سرنخ بعدی ←</button>`;
      } else if (allCluesOpen) {
        nextBtnHtml = `<button class="btn-gold" id="arrived-btn" type="button">رسیدیم! درخواست تایید از علی 🔑</button>`;
      } else {
        nextBtnHtml = `<div class="chill-footer" style="margin:0;padding:0.75rem;"><div class="chill-title">✨ سرنخ بعدی به‌زودی باز میشه...</div></div>`;
      }

      els.stage.innerHTML = `
        <article class="quest-card">
          <div class="card-eyebrow">
            <span class="pill-gold">🔐 ${stop.mysteryTitle}</span>
            <span class="clue-step-counter">سرنخ ${toFa(ui.viewedClueIndex + 1)} از ${toFa(total)}</span>
          </div>
          <div class="clue-progress-bars">${segs}</div>
          <p class="mystery-teaser">${stop.mysteryTeaser}</p>
          <div class="clue-hero">
            <div class="clue-icon-circle">${clue.icon}</div>
            <div class="clue-step-label">${clue.label}</div>
            <p class="clue-text">${rich(clue.text)}</p>
            <div class="compass-widget">
              <div class="compass-dial">
                <div id="compass-arrow" class="compass-arrow" style="transform:rotate(${Math.round(cInfo.angle)}deg)">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none">
                    <path d="M12 2L18.5 20L12 16.2L5.5 20L12 2Z" fill="#f7e1ad" stroke="#161108" stroke-width="1"/>
                  </svg>
                </div>
              </div>
              <div class="compass-info">
                <div id="compass-heat" class="compass-heat">${cInfo.heat}</div>
                <div id="compass-dir" class="compass-dir">${cInfo.dir}</div>
                ${compassNeedsPermission ? `<button id="compass-perm-btn" class="compass-perm-btn" type="button">🧭 فعال‌سازی چرخش زنده قطب‌نما</button>` : ""}
              </div>
            </div>
          </div>
          <div class="nav-controls ${isFirst || (!allCluesOpen && isLastOpen) ? "single" : ""}">
            ${isFirst ? "" : `<button class="btn-ghost" id="prev-clue-btn" type="button">→ قبلی</button>`}
            ${nextBtnHtml}
          </div>
        </article>
      `;

      document.getElementById("compass-perm-btn")?.addEventListener("click", requestCompassPermission);
      document.getElementById("prev-clue-btn")?.addEventListener("click", () => {
        ui.viewedClueIndex = Math.max(0, ui.viewedClueIndex - 1);
        saveUi();
        renderStage();
      });
      document.getElementById("next-clue-btn")?.addEventListener("click", () => {
        ui.viewedClueIndex = Math.min(maxClue, ui.viewedClueIndex + 1);
        saveUi();
        SoundFX.clueStep();
        renderStage();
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
      els.stage.innerHTML = `
        <article class="quest-card">
          <div class="radar-wait">
            <div class="radar-pulse">🔑</div>
            <h2 class="wait-title">در انتظار تایید علی...</h2>
            <p class="wait-desc">
              پیام رسیدن تو برای گوشی علی فرستاده شد! همین که علی تایید کنه،
              مهرِ <strong>${stop.mysteryTitle}</strong> می‌شکنه و رازِ این مکان باز میشه ✨
            </p>
            <div class="stack-btns">
              <button class="btn-ghost" id="reping-btn" type="button">🔔 ارسال مجدد درخواست به علی</button>
              <button class="btn-ghost" id="back-clues-btn" type="button">→ برگشت به سرنخ‌ها</button>
            </div>
            ${renderOfflineCodeBox("کد ۴ رقمی تایید از گوشی علی")}
          </div>
        </article>
      `;
      document.getElementById("reping-btn")?.addEventListener("click", (e) => {
        if (Date.now() < arrivedCooldownUntil) return;
        arrivedCooldownUntil = Date.now() + 5000;
        engine.send({ sender: "player", type: "arrived", chapter: stop.id });
        e.currentTarget.textContent = "✅ دوباره برای علی فرستاده شد!";
      });
      document.getElementById("back-clues-btn")?.addEventListener("click", () => {
        engine.send({ sender: "player", type: "back_to_clues", chapter: stop.id });
        derived.phase = "clues";
        renderStage();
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
        <article class="quest-card">
          <div class="intermission-screen">
            <div class="intermission-glow">${r.icon}</div>
            <div class="time-pill">⏱️ زمان پیشنهادی اینجا: ${r.suggestedTime}</div>
            <h2 class="intermission-title">فعلاً لذت ببر درسا جان ✨</h2>
            <p class="intermission-copy">
              عجله نکن و از این لحظه و فضای قشنگِ <strong>${r.nameEn}</strong> لذت ببر —
              مأموریت بعدی به‌زودی خودش شروع میشه!
            </p>
            <div class="intermission-actions">
              <button class="btn-ghost" id="back-to-details-btn" type="button">→ برگشت به جزئیات و مأموریت‌های اینجا</button>
              <button class="intermission-key-btn" id="toggle-code-btn" type="button" title="کد آفلاین">
                ${ui.codeBoxOpen ? "بستن ✕" : "🔑"}
              </button>
              ${ui.codeBoxOpen ? `
                <div class="code-row" style="width:100%;">
                  <input id="secret-code-input" class="code-input" type="tel" inputmode="numeric" enterkeyhint="done" maxlength="4" placeholder="••••" autocomplete="off" />
                  <button id="submit-code-btn" class="btn-gold" style="width:auto;padding:0.72rem 1.15rem;" type="button">باز کن</button>
                </div>
                <div id="code-err" class="code-err"></div>
              ` : ""}
            </div>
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

    const checked = ui.checkedTasks[stop.id] || [];
    const riddleDone = ui.riddlesSolved.includes(stop.id);

    const tasksHtml = (r.tasks || [])
      .map((t, i) => {
        const ok = checked.includes(i);
        return `<button class="task-btn ${ok ? "done" : ""}" data-task="${i}" type="button"><span class="task-check">${ok ? "✓" : ""}</span><span>${t}</span></button>`;
      })
      .join("");

    const riddleHtml = r.bonusRiddle
      ? `<details class="riddle-panel">
          <summary><span>🎲 چالش کوتاه این ایستگاه</span><span>${riddleDone ? "✅ +۵۰ XP" : "+۵۰ XP"}</span></summary>
          ${riddleDone
            ? `<div class="riddle-win">✨ ${r.bonusRiddle.winNote}</div>`
            : `<p class="riddle-q">${r.bonusRiddle.q}</p>
               ${r.bonusRiddle.options.map((o, idx) => `<button class="riddle-opt" data-ropt="${idx}" type="button">${o}</button>`).join("")}
               <div id="riddle-msg" class="code-err"></div>`}
        </details>`
      : "";

    let specialGateHtml = "";
    if (stop.hasScratchCard && derived.scratchUnlocked) {
      specialGateHtml = `<button class="btn-berry" id="open-scratch-btn" type="button">${ui.scratchScratched ? "🎁 مشاهده دوباره کارت طلایی درسا" : "✨ خراشیدن کارت طلایی هدیه!"}</button>`;
    }
    if (stop.isFinale && derived.finaleUnlocked) {
      specialGateHtml = `<button class="btn-gold" id="open-finale-btn" type="button">❤️ باز کردن نامه‌ی عاشقانه و شمع ۲۹ سالگی!</button>`;
    }

    const bottomBtnHtml = !isLastStop
      ? `<button class="btn-ghost btn-full" id="enter-intermission-btn" type="button">✨ وارد استراحت بین مراحل شو</button>`
      : (!derived.finaleUnlocked ? renderOfflineCodeBox("کد آفلاین") : "");

    els.stage.innerHTML = `
      <article class="quest-card">
        <div class="reveal-badge">✓ مهر شکسته شد · +${toFa(stop.xp)} XP</div>
        <h2 class="reveal-title">${r.icon} ${r.titleFa}</h2>
        <div class="reveal-en">${r.nameEn}</div>
        <div class="time-pill">⏱️ زمان پیشنهادی: ${r.suggestedTime}</div>
        <p class="reveal-story">${r.story}</p>
        <div class="checklist-wrap">
          <div class="section-mini-title"><span>🎯 مأموریت‌های این ایستگاه</span><span>${toFa(checked.length)} / ${toFa((r.tasks || []).length)}</span></div>
          ${tasksHtml}
        </div>
        ${riddleHtml}
        <div class="tip-box">${r.bonusTip}</div>
        <div class="stack-btns">
          ${specialGateHtml}
          ${bottomBtnHtml}
        </div>
      </article>
    `;

    document.getElementById("enter-intermission-btn")?.addEventListener("click", () => {
      ui.intermissionForStop = stop.id;
      ui.codeBoxOpen = false;
      saveUi();
      renderStage();
    });

    els.stage.querySelectorAll("[data-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.task);
        const list = ui.checkedTasks[stop.id] || [];
        const oldLvl = getRank(computeTotalXp(derived)).level;
        if (list.includes(idx)) ui.checkedTasks[stop.id] = list.filter((x) => x !== idx);
        else { ui.checkedTasks[stop.id] = [...list, idx]; SoundFX.taskCheck(); }
        saveUi();
        const newRank = getRank(computeTotalXp(derived));
        if (newRank.level > oldLvl) showToast("👑", "ارتقای سطح!", `سطح ${toFa(newRank.level)}: ${newRank.title}`);
        renderHud();
        renderStage();
      });
    });

    els.stage.querySelectorAll("[data-ropt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.ropt);
        if (idx === r.bonusRiddle.correctIndex) {
          if (!ui.riddlesSolved.includes(stop.id)) ui.riddlesSolved.push(stop.id);
          saveUi();
          SoundFX.riddleWin();
          launchConfetti();
          renderHud();
          renderStage();
        } else {
          btn.classList.remove("wrong");
          void btn.offsetWidth;
          btn.classList.add("wrong");
          const msg = document.getElementById("riddle-msg");
          if (msg) msg.textContent = r.bonusRiddle.wrongHint;
        }
      });
    });

    document.getElementById("open-scratch-btn")?.addEventListener("click", openScratchModal);
    document.getElementById("open-finale-btn")?.addEventListener("click", openFinaleModal);
    bindOfflineCodeBox();
  }

  function openVaultModal() {
    els.vaultGrid.innerHTML = STOPS.map((s) => {
      const done = derived.completedChapters.includes(s.id);
      return `<div class="vault-item ${done ? "unlocked" : ""}"><div class="vault-emoji">${done ? s.reveal.icon : "🔒"}</div><div class="vault-name">${done ? s.reveal.stampLabel : `پاکتِ ${toFa(s.id)} (مخفی)`}</div></div>`;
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
    let candleOut = false;
    const savedWish = localStorage.getItem("dorsa_wish_2027") || "";
    const renderFinaleBody = () => {
      const paras = (REWARDS.finaleLetter || []).map((p) => `<p>${p}</p>`).join("");
      els.finaleLetter.innerHTML = `
        ${paras}
        <div class="candle-stage">
          <div class="candle-wrap">
            <div id="c-flame" class="candle-flame ${candleOut ? "out" : ""}"></div>
            <div class="candle-wick"></div>
            <div class="candle-body"></div>
          </div>
          ${!candleOut
            ? `<button id="blow-candle-btn" class="btn-berry" type="button">🌬️ چشمات رو ببند، آرزو کن و شمع ۲۹ رو فوت کن!</button>`
            : savedWish
              ? `<div class="capsule-sealed">💌 کپسولِ زمانِ ۳۰ سالگی مهروموم شد!<br>تا ۱۶ دسامبر ۲۰۲۷ اینجا محفوظه ❤️</div>`
              : `<div style="text-align:right;margin-top:0.5rem;">
                   <div class="section-mini-title"><span>⏳ کپسول زمان برای تولد ۳۰ سالگی (۲۰۲۷)</span></div>
                   <textarea id="wish-input" class="capsule-input" placeholder="آرزوی ۲۹ سالگیت رو اینجا بنویس تا سال دیگه با هم بازش کنیم..."></textarea>
                   <button id="seal-wish-btn" class="btn-gold" type="button">🕯️ مهروموم کردن آرزو تا ۲۰۲۷</button>
                 </div>`}
        </div>
      `;
      document.getElementById("blow-candle-btn")?.addEventListener("click", () => {
        candleOut = true;
        SoundFX.waxBreak();
        launchConfetti();
        renderFinaleBody();
      });
      document.getElementById("seal-wish-btn")?.addEventListener("click", () => {
        const val = (document.getElementById("wish-input")?.value || "").trim();
        if (!val) return;
        localStorage.setItem("dorsa_wish_2027", val);
        SoundFX.riddleWin();
        launchConfetti();
        openFinaleModal();
      });
    };
    const xp = computeTotalXp(derived);
    els.finaleStats.textContent = `👑 ${getRank(xp).title} · ${toFa(xp)} XP · ${toFa(derived.completedChapters.length)} از ۶ مهر`;
    renderFinaleBody();
    els.finaleModal.classList.remove("hidden");
    launchConfetti();
  }

  function recompute(isHydration) {
    const next = window.DorsaSync.deriveState(serverEvents, ui.offlineOverrides);
    if (next.resetId !== ui.resetId) {
      Object.assign(ui, defaultUi(), { resetId: next.resetId });
      saveUi();
      els.app.classList.add("hidden");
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
        saveUi();
        playSealBreak();
        launchConfetti();
      } else if (next.completedChapters.length > prev.completedChapters.length) {
        ui.codeBoxOpen = false;
        saveUi();
        playSealBreak();
        launchConfetti();
      } else if (next.unlockedClueIndex > prev.unlockedClueIndex) {
        ui.viewedClueIndex = next.unlockedClueIndex;
        saveUi();
        SoundFX.clueStep();
      }
      if (next.scratchUnlocked && !prev.scratchUnlocked) {
        playSealBreak();
        launchConfetti();
        openScratchModal();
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
        showToast("💌", "پیام مخفی از علی", next.lastWhisper.text);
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
      els.syncPill.className = s === "online" ? "sync-pill" : s === "offline" ? "sync-pill offline" : "sync-pill syncing";
      els.syncPill.textContent = s === "online" ? "● متصل" : s === "offline" ? "● آفلاین" : "● همگام‌سازی...";
    },
    onEvents: (events, isHydration) => { serverEvents = events; recompute(isHydration); },
  });

  els.startBtn.addEventListener("click", () => {
    ui.introDismissed = true; saveUi();
    requestCompassPermission();
    ensureRadarStarted();
    SoundFX.clueStep(); launchConfetti();
    els.intro.classList.add("hidden"); els.app.classList.remove("hidden");
    renderHud(); renderStage();
  });
  els.vaultBtn.addEventListener("click", openVaultModal);
  els.syncPill.addEventListener("click", () => engine.resyncHard());
  els.soundBtn.addEventListener("click", () => {
    ui.soundMuted = !ui.soundMuted; saveUi();
    els.soundBtn.textContent = ui.soundMuted ? "🔇" : "🔊";
    els.soundBtn.classList.toggle("active", !ui.soundMuted);
  });
  els.snowBtn.addEventListener("click", () => { snowEnabled = !snowEnabled; els.snowBtn.classList.toggle("active", snowEnabled); });
  els.closeScratchBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.scratchDoneBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.closeVaultBtn.addEventListener("click", () => els.vaultModal.classList.add("hidden"));
  els.closeFinaleBtn.addEventListener("click", () => els.finaleModal.classList.add("hidden"));
  els.celebrateBtn.addEventListener("click", launchConfetti);

  els.soundBtn.textContent = ui.soundMuted ? "🔇" : "🔊";
  els.soundBtn.classList.toggle("active", !ui.soundMuted);
  startSnow();
  engine.start();
})();
