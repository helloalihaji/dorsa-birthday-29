(function () {
  "use strict";

  const STORAGE_KEY = "dorsa_yerevan_29_quest_v1";
  const STOPS = window.DORSA_STOPS || [];

  const state = loadState();
  let map = null;
  let markers = {};
  let sideMarker = null;
  let routeLine = null;
  let userMarker = null;
  let userCoords = null;
  let watchId = null;
  let snowEnabled = true;

  const els = {
    intro: document.getElementById("intro-screen"),
    app: document.getElementById("app-shell"),
    startBtn: document.getElementById("start-quest-btn"),
    hudSub: document.getElementById("hud-subtitle"),
    starsCount: document.getElementById("stars-count"),
    starsBtn: document.getElementById("stars-btn"),
    gpsBtn: document.getElementById("gps-btn"),
    snowToggleBtn: document.getElementById("snow-toggle-btn"),
    stepStrip: document.getElementById("step-strip"),
    sheet: document.getElementById("quest-sheet"),
    sheetToggle: document.getElementById("sheet-toggle"),
    sheetContent: document.getElementById("sheet-content"),
    scratchModal: document.getElementById("scratch-modal"),
    closeScratchBtn: document.getElementById("close-scratch-btn"),
    scratchCanvas: document.getElementById("scratch-canvas"),
    scratchStatus: document.getElementById("scratch-status"),
    scratchDoneBtn: document.getElementById("scratch-done-btn"),
    finaleModal: document.getElementById("finale-modal"),
    closeFinaleBtn: document.getElementById("close-finale-btn"),
    finaleStats: document.getElementById("finale-stats"),
    celebrateAgainBtn: document.getElementById("celebrate-again-btn"),
    resetQuestBtn: document.getElementById("reset-quest-btn"),
  };

  function defaultState() {
    return {
      started: false,
      unlockedUpTo: 1,
      completedIds: [],
      selectedId: 1,
      scratchRevealed: false,
      riddleOpenFor: null,
      sheetMinimized: false,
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

  function toFaDigits(num) {
    return String(num).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  }

  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function formatDistance(meters) {
    if (meters < 1000) return `${toFaDigits(meters)} متر تا مقصد`;
    return `${toFaDigits((meters / 1000).toFixed(1))} کیلومتر تا مقصد`;
  }

  function initMap() {
    if (map) return;
    map = L.map("yerevan-map", {
      center: [40.1848, 44.5135],
      zoom: 15,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap &copy; CARTO",
    }).addTo(map);

    renderMapLayers();
  }

  function renderMapLayers() {
    if (!map) return;
    Object.values(markers).forEach((m) => m.remove());
    markers = {};
    if (sideMarker) {
      sideMarker.remove();
      sideMarker = null;
    }
    if (routeLine) {
      routeLine.remove();
      routeLine = null;
    }

    const unlockedCoords = [];

    STOPS.forEach((stop) => {
      const isUnlocked = stop.id <= state.unlockedUpTo;
      const isDone = state.completedIds.includes(stop.id);
      const isSelected = state.selectedId === stop.id;

      if (isUnlocked) unlockedCoords.push(stop.coords);

      const cls = isDone
        ? "pin-marker done"
        : isSelected && isUnlocked
        ? "pin-marker active"
        : isUnlocked
        ? "pin-marker"
        : "pin-marker locked";

      const html = `<div class="${cls}">${isUnlocked ? (isDone ? "✓" : stop.icon) : "❓"}</div>`;
      const icon = L.divIcon({
        html,
        className: "",
        iconSize: isUnlocked ? [42, 42] : [34, 34],
        iconAnchor: isUnlocked ? [21, 21] : [17, 17],
      });

      const marker = L.marker(stop.coords, { icon }).addTo(map);
      marker.on("click", () => {
        state.selectedId = stop.id;
        state.sheetMinimized = false;
        state.riddleOpenFor = null;
        saveState();
        renderAll();
        focusOnStop(stop);
      });
      markers[stop.id] = marker;

      if (isUnlocked && stop.sideQuest && state.selectedId === stop.id) {
        const sqIcon = L.divIcon({
          html: `<div class="pin-marker" style="width:36px;height:36px;font-size:1rem;border-style:dashed;">🚕</div>`,
          className: "",
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });
        sideMarker = L.marker(stop.sideQuest.coords, { icon: sqIcon })
          .addTo(map)
          .bindTooltip("سایدکوئست تاکسی: Sirun Ankyun (Rio Mall)", { direction: "top" });
      }
    });

    if (unlockedCoords.length > 1) {
      routeLine = L.polyline(unlockedCoords, {
        color: "#e5c178",
        weight: 3.5,
        opacity: 0.9,
        dashArray: "8, 8",
      }).addTo(map);
    }
  }

  function focusOnStop(stop) {
    if (!map || !stop) return;
    map.flyTo([stop.coords[0] - 0.0022, stop.coords[1]], 16, {
      duration: 0.75,
    });
  }

  function renderHudAndChips() {
    const doneCount = state.completedIds.length;
    els.starsCount.textContent = `${toFaDigits(doneCount)} / ${toFaDigits(STOPS.length)}`;

    const nextStop = STOPS.find((s) => !state.completedIds.includes(s.id));
    els.hudSub.textContent = nextStop
      ? `ایستگاه ${toFaDigits(nextStop.order)}: ${nextStop.nameEn}`
      : "همه ۶ ایستگاه کشف شد! 🎉";

    els.stepStrip.innerHTML = STOPS.map((stop) => {
      const isUnlocked = stop.id <= state.unlockedUpTo;
      const isDone = state.completedIds.includes(stop.id);
      const isCurrent = state.selectedId === stop.id;
      const cls = [
        "step-chip",
        isCurrent ? "current" : "",
        isDone ? "done" : "",
        !isUnlocked ? "locked" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const label = isUnlocked ? `${stop.icon} ${toFaDigits(stop.order)}` : `🔒 ${toFaDigits(stop.order)}`;
      return `<button class="${cls}" data-stop-id="${stop.id}" type="button">${label}</button>`;
    }).join("");

    els.stepStrip.querySelectorAll(".step-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.stopId);
        state.selectedId = id;
        state.sheetMinimized = false;
        state.riddleOpenFor = null;
        saveState();
        renderAll();
        const s = STOPS.find((x) => x.id === id);
        if (s && s.id <= state.unlockedUpTo) focusOnStop(s);
      });
    });
  }

  function renderSheet() {
    els.sheet.classList.toggle("minimized", !!state.sheetMinimized);
    const stop = STOPS.find((s) => s.id === state.selectedId) || STOPS[0];
    const isUnlocked = stop.id <= state.unlockedUpTo;
    const isDone = state.completedIds.includes(stop.id);

    if (!isUnlocked) {
      els.sheetContent.innerHTML = `
        <div class="locked-card">
          <div class="locked-icon">🔒❄️</div>
          <h2 class="stop-title">ایستگاه ${toFaDigits(stop.order)} هنوز در مهِ کریسمس پنهانه!</h2>
          <p class="stop-story">اول مأموریت ایستگاه ${toFaDigits(state.unlockedUpTo)} رو کامل کن و معماش رو حل کن تا این مکان مخفی روی نقشه روشن بشه ✨</p>
          <button class="btn-gold" id="jump-active-btn" type="button">برگرد به ایستگاه فعلی (${toFaDigits(state.unlockedUpTo)})</button>
        </div>
      `;
      document.getElementById("jump-active-btn")?.addEventListener("click", () => {
        state.selectedId = state.unlockedUpTo;
        saveState();
        renderAll();
        focusOnStop(STOPS.find((x) => x.id === state.unlockedUpTo));
      });
      return;
    }

    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${stop.coords[0]},${stop.coords[1]}`;
    const yandexUrl = `https://yandex.com/maps/?pt=${stop.coords[1]},${stop.coords[0]}&z=17&l=map`;
    const distHtml = userCoords
      ? `<span class="meta-pill gps-live">📍 ${formatDistance(haversineMeters(userCoords[0], userCoords[1], stop.coords[0], stop.coords[1]))}</span>`
      : "";

    const scratchButtonHtml = stop.hasScratchCard
      ? `<button class="btn-berry" id="open-scratch-btn" type="button">${
          state.scratchRevealed ? "🎁 مشاهده دوباره کارت طلایی خرید آزاد" : "✨ خراشیدن کارت طلایی هدیه درسا!"
        }</button>`
      : "";

    const sideQuestHtml = stop.sideQuest
      ? `<a class="btn-ghost" href="https://www.google.com/maps/search/?api=1&query=${stop.sideQuest.coords[0]},${stop.sideQuest.coords[1]}" target="_blank" rel="noopener">🚕 مسیر تاکسی به ${stop.sideQuest.name}</a>`
      : "";

    let primaryBtnHtml = "";
    if (stop.isFinale) {
      primaryBtnHtml = `<button class="btn-gold" id="open-finale-btn" type="button">❤️ باز کردن نامه پایانی تولد ۲۹ سالگی!</button>`;
    } else if (!isDone) {
      primaryBtnHtml = `<button class="btn-gold" id="arrived-btn" type="button">رسیدیم و انجام شد! کشف ایستگاه بعدی ✨</button>`;
    } else {
      primaryBtnHtml = `<button class="btn-gold" id="go-next-btn" type="button">رفتن به ایستگاه ${toFaDigits(stop.order + 1)} ←</button>`;
    }

    let riddleHtml = "";
    if (state.riddleOpenFor === stop.id && stop.riddle && !isDone) {
      riddleHtml = `
        <div class="riddle-box">
          <div class="riddle-title">🔐 معمای باز کردن ایستگاه ${toFaDigits(stop.order + 1)}</div>
          <p class="riddle-q">${stop.riddle.prompt}</p>
          <div class="riddle-options">
            ${stop.riddle.options
              .map((opt, idx) => `<button class="riddle-opt" data-opt="${idx}" type="button">${opt}</button>`)
              .join("")}
          </div>
          <div id="riddle-feedback" class="riddle-feedback"></div>
        </div>
      `;
    }

    els.sheetContent.innerHTML = `
      <div class="stop-header">
        <span class="stop-badge">${stop.badge}${isDone ? " · ✓" : ""}</span>
        <span class="stop-time">${stop.time}</span>
      </div>
      <h2 class="stop-title">${stop.icon} ${stop.titleFa}</h2>
      <div class="stop-en">${stop.nameEn}</div>
      <div class="stop-meta">
        <span class="meta-pill">🕒 ${stop.hours}</span>
        ${distHtml}
      </div>
      <p class="stop-story">${stop.story}</p>
      <div class="mission-box">
        <div class="mission-label">🎯 مأموریت این ایستگاه</div>
        <p class="mission-text">${stop.mission}</p>
      </div>
      <div class="tip-box">${stop.photoTip}</div>
      <div class="action-stack">
        ${scratchButtonHtml}
        ${primaryBtnHtml}
        <div class="action-row">
          <a class="btn-ghost" href="${gmapsUrl}" target="_blank" rel="noopener">🗺️ Google Maps</a>
          <a class="btn-ghost" href="${yandexUrl}" target="_blank" rel="noopener">🚕 Yandex Map</a>
        </div>
        ${sideQuestHtml}
      </div>
      ${riddleHtml}
    `;

    document.getElementById("open-scratch-btn")?.addEventListener("click", openScratchModal);

    document.getElementById("arrived-btn")?.addEventListener("click", () => {
      if (stop.riddle) {
        state.riddleOpenFor = stop.id;
        renderSheet();
        els.sheetContent.scrollTo({ top: els.sheetContent.scrollHeight, behavior: "smooth" });
      } else {
        completeStop(stop.id);
      }
    });

    document.getElementById("go-next-btn")?.addEventListener("click", () => {
      const next = STOPS.find((s) => s.id === stop.id + 1);
      if (!next) return;
      state.selectedId = next.id;
      saveState();
      renderAll();
      focusOnStop(next);
    });

    document.getElementById("open-finale-btn")?.addEventListener("click", () => {
      if (!state.completedIds.includes(stop.id)) {
        state.completedIds.push(stop.id);
        saveState();
        renderAll();
      }
      openFinaleModal();
    });

    els.sheetContent.querySelectorAll(".riddle-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.opt);
        if (idx === stop.riddle.correctIndex) {
          completeStop(stop.id);
        } else {
          btn.classList.add("wrong");
          const fb = document.getElementById("riddle-feedback");
          if (fb) fb.textContent = stop.riddle.wrongHint;
        }
      });
    });
  }

  function completeStop(stopId) {
    if (!state.completedIds.includes(stopId)) state.completedIds.push(stopId);
    const nextId = Math.min(STOPS.length, stopId + 1);
    if (nextId > state.unlockedUpTo) state.unlockedUpTo = nextId;
    state.riddleOpenFor = null;
    state.selectedId = nextId;
    saveState();
    launchConfetti();
    renderAll();
    const nextStop = STOPS.find((s) => s.id === nextId);
    if (nextStop) focusOnStop(nextStop);
  }

  function renderAll() {
    renderHudAndChips();
    renderMapLayers();
    renderSheet();
  }

  /* GPS Live Tracking */
  function toggleGps() {
    if (!navigator.geolocation) return;
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
      els.gpsBtn.classList.remove("active");
      return;
    }
    els.gpsBtn.classList.add("active");
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        userCoords = [pos.coords.latitude, pos.coords.longitude];
        if (!map) return;
        const icon = L.divIcon({
          html: '<div class="user-gps-dot"></div>',
          className: "",
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });
        if (!userMarker) {
          userMarker = L.marker(userCoords, { icon }).addTo(map);
        } else {
          userMarker.setLatLng(userCoords);
        }
        renderSheet();
      },
      () => {
        els.gpsBtn.classList.remove("active");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  }

  /* Golden Scratch Card Canvas */
  function openScratchModal() {
    els.scratchModal.classList.remove("hidden");
    initScratchCanvas();
  }

  function initScratchCanvas() {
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
    grad.addColorStop(0.45, "#d8a84d");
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

    function scratchAt(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fill();
      strokes += 1;
      if (strokes > 26 && !state.scratchRevealed) {
        state.scratchRevealed = true;
        saveState();
        ctx.clearRect(0, 0, r.width, r.height);
        els.scratchStatus.textContent = "🎉 تبریک! کارت خرید آزاد درسا فعال شد!";
        els.scratchDoneBtn.classList.remove("hidden");
        launchConfetti();
        renderSheet();
      }
    }

    canvas.onpointerdown = (e) => {
      drawing = true;
      canvas.setPointerCapture?.(e.pointerId);
      scratchAt(e.clientX, e.clientY);
    };
    canvas.onpointermove = (e) => {
      if (drawing) scratchAt(e.clientX, e.clientY);
    };
    canvas.onpointerup = () => {
      drawing = false;
    };
    canvas.onpointercancel = () => {
      drawing = false;
    };
  }

  /* Finale Modal */
  function openFinaleModal() {
    els.finaleStats.textContent = `⭐ ${toFaDigits(state.completedIds.length)} از ${toFaDigits(STOPS.length)} ایستگاه کریسمسی تکمیل شد · ۱۶ دسامبر ۲۰۲۶`;
    els.finaleModal.classList.remove("hidden");
    launchConfetti();
  }

  /* Gentle Christmas Snowfall */
  function startSnow() {
    const canvas = document.getElementById("snow-canvas");
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const flakes = Array.from({ length: 42 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1 + Math.random() * 2.4,
      vy: 0.4 + Math.random() * 0.9,
      vx: -0.25 + Math.random() * 0.5,
      a: 0.25 + Math.random() * 0.5,
    }));

    window.addEventListener("resize", () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    function tick() {
      ctx.clearRect(0, 0, w, h);
      if (snowEnabled) {
        for (const f of flakes) {
          f.y += f.vy;
          f.x += f.vx + Math.sin(f.y * 0.012) * 0.25;
          if (f.y > h) {
            f.y = -6;
            f.x = Math.random() * w;
          }
          if (f.x > w) f.x = 0;
          if (f.x < 0) f.x = w;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 240, ${f.a})`;
          ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* Confetti Celebration Burst */
  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = ["#f6dfaa", "#e5c178", "#d8435d", "#4cc38a", "#ffffff"];
    const parts = Array.from({ length: 75 }, () => ({
      x: w * (0.2 + Math.random() * 0.6),
      y: h * 0.35,
      vx: (Math.random() - 0.5) * 11,
      vy: -6 - Math.random() * 9,
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 95 + Math.random() * 45,
    }));

    function frame() {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of parts) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.rot += p.vrot;
        p.life -= 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.life / 30);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    }
    requestAnimationFrame(frame);
  }

  function enterApp() {
    state.started = true;
    saveState();
    els.intro.classList.add("hidden");
    els.app.classList.remove("hidden");
    initMap();
    renderAll();
    const cur = STOPS.find((s) => s.id === state.selectedId) || STOPS[0];
    setTimeout(() => {
      map.invalidateSize();
      focusOnStop(cur);
    }, 120);
  }

  /* Bind Events */
  els.startBtn.addEventListener("click", () => {
    launchConfetti();
    enterApp();
  });

  els.sheetToggle.addEventListener("click", () => {
    state.sheetMinimized = !state.sheetMinimized;
    saveState();
    els.sheet.classList.toggle("minimized", state.sheetMinimized);
  });

  els.gpsBtn.addEventListener("click", toggleGps);

  els.snowToggleBtn.addEventListener("click", () => {
    snowEnabled = !snowEnabled;
    els.snowToggleBtn.classList.toggle("active", snowEnabled);
  });

  els.starsBtn.addEventListener("click", () => {
    if (state.completedIds.length === STOPS.length) {
      openFinaleModal();
    } else {
      state.selectedId = state.unlockedUpTo;
      state.sheetMinimized = false;
      saveState();
      renderAll();
      focusOnStop(STOPS.find((s) => s.id === state.unlockedUpTo));
    }
  });

  els.closeScratchBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.scratchDoneBtn.addEventListener("click", () => els.scratchModal.classList.add("hidden"));
  els.closeFinaleBtn.addEventListener("click", () => els.finaleModal.classList.add("hidden"));
  els.celebrateAgainBtn.addEventListener("click", launchConfetti);

  els.resetQuestBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    Object.assign(state, defaultState(), { started: true });
    els.finaleModal.classList.add("hidden");
    renderAll();
    focusOnStop(STOPS[0]);
  });

  els.snowToggleBtn.classList.add("active");
  startSnow();
  if (state.started) enterApp();
})();
