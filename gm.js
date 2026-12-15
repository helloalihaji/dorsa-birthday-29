(function () {
  "use strict";

  const STOPS = window.DORSA_STOPS || [];
  const REWARDS = window.DORSA_REWARDS || {};

  function toFa(v) { return String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]); }
  function rich(s) { return String(s || "").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }

  /* Flatten ALL screens Dorsa sees in exact sequential order into horizontal deck slides */
  function buildSlides() {
    const list = [
      {
        key: "intro_0",
        chapter: 0,
        phase: "intro",
        clueIndex: 0,
        short: "صفحه اول",
        icon: "🗺️",
        kicker: "صفحه‌ی صفر · ورود به نقشه‌ی مخفی",
        dorsaTitle: "مأموریتِ امروزِ تو، درسا!",
        dorsaEn: "Yerevan Secret Map ♥",
        dorsaText: "یک نقشه‌ی مخفی وسطِ برف و نورهای ایروان... هیچ مقصدی از قبل لو نمیره ✨ (بعد از کلیک می‌ره به مقدمه‌ی داستانی فصل صفر)",
        venue: "اولین صفحه‌ی بعد از اسکن QR",
        address: "شروع کامل از صفر",
        adminNote: "اگر روی این اسلاید «جامپ» بزنی، گوشی درسا کامل برمی‌گرده به اولین صفحه (صفحه‌ی شروع نقشه + مقدمه)!",
        coords: [40.179964, 44.508632],
      },
      {
        key: "wait_0",
        chapter: 0,
        phase: "waiting_start",
        clueIndex: 0,
        short: "انتظار",
        icon: "🕯️",
        kicker: "قدمِ انتظار · بعد از خواندن مقدمه",
        dorsaTitle: "جادوی امشب داره بیدار میشه...",
        dorsaText: "پاکتِ اول تا لحظاتی دیگه باز میشه ✨",
        venue: "شروع از خانه (درسا مقدمه رو خوند)",
        address: "Vardan Ajemyan St",
        adminNote: "وقتی درسا مقدمه رو خوند و زد «آماده‌ام»، روی همین صفحه صبر می‌کنه تا تو اسلاید بعدی (فصل ۱ · قدم ۱) رو براش باز کنی.",
        coords: [40.179964, 44.508632],
      },
    ];

    for (const stop of STOPS) {
      stop.clues.forEach((c, idx) => {
        list.push({
          key: `ch${stop.id}_c${idx}`,
          chapter: stop.id,
          phase: "clues",
          clueIndex: idx,
          short: `ف${toFa(stop.id)}·${toFa(idx + 1)}`,
          icon: c.type === "taxi" ? "🚕" : c.type === "cipher" ? "🔐" : "🧭",
          kicker: `${stop.mysteryTitle} · ${c.label}`,
          dorsaTitle: c.type === "taxi" ? "مختصاتِ مخفیِ شروع" : c.type === "cipher" ? "قفلِ رمزیِ شهر (KB69)" : stop.reveal.icon + " در حال حرکت با قطب‌نما",
          dorsaText: c.text,
          yandexQuery: c.yandexQuery || "",
          isCipher: c.type === "cipher",
          stopIsCipherHunt: Boolean(stop.isCipherHunt),
          cipherSlotIndex: typeof c.slotIndex === "number" ? c.slotIndex : -1,
          cipherAnswer: c.displayChar || "",
          storyReveal: c.storyReveal || null,
          venue: `فصل ${toFa(stop.id)}: ${stop.reveal.nameEn}`,
          address: stop.reveal.address,
          adminNote: c.gmNote || (c.type === "taxi" ? "نقطه‌ی پیاده شدن تاکسی کنار Louis Charden — بدون لو دادن اسم کافه!" : "با رسیدن درسا به این نقطه، می‌تونی اسلاید بعدی رو براش باز کنی."),
          coords: c.coords || stop.coords,
        });
      });

      list.push({
        key: `ch${stop.id}_rev`,
        chapter: stop.id,
        phase: "revealed",
        clueIndex: stop.clues.length - 1,
        short: `ف${toFa(stop.id)}·کشف`,
        icon: stop.reveal.icon,
        kicker: `فصل ${toFa(stop.id)} · صفحه‌ی کشف‌شده`,
        dorsaTitle: stop.reveal.titleFa,
        dorsaEn: stop.reveal.nameEn,
        dorsaText: stop.reveal.story,
        isDecodedReveal: Boolean(stop.isCipherHunt),
        decodedHeadline: stop.cipherMeta ? stop.cipherMeta.decodedHeadline : "",
        isTreasure: Boolean(stop.isTreasure),
        venue: `${stop.reveal.icon} ${stop.reveal.nameEn}`,
        address: `${stop.reveal.address} · ⏱️ ${stop.reveal.suggestedTime}`,
        adminNote: stop.isTreasure
          ? "🎉 لحظه‌ی فاش شدن تولد ۲۹ سالگی و ۳ موج کانفتی + خرید آزاد K-Beauty در ArinSkin (و Rouge)."
          : stop.isCipherHunt
            ? "🔓 کد KB69 به FLOOR -1 · DOOR 69 رمزگشایی می‌شه (بدون لو دادن K-Beauty!)."
            : "صفحه‌ی کشف و لذت بردن در مقصد — بعدش درسا می‌زنه «آماده برای مرحله‌ی بعد».",
        coords: stop.coords,
      });

      if (stop.isFinale) {
        list.push({
          key: "finale_letter",
          chapter: stop.id,
          phase: "finale",
          clueIndex: stop.clues.length - 1,
          short: "نامه ❤️",
          icon: "💌",
          kicker: "فینالِ ۲۹ سالگی · پاکتِ سه‌بعدی و شمع WebGL",
          dorsaTitle: REWARDS.finaleHeadline || "نامه‌ی ۲۹ سالگی درسا ❤️",
          dorsaEn: "3D Wax-Sealed Envelope + WebGL Candle",
          dorsaText: "پاکتِ موم‌شده‌ی سه‌بعدی روی آیفون درسا باز می‌شه ← مهرش رو می‌شکنه ← نامه‌ی کاملِ علیرضا با «🔐 مرحله‌ی مخفی (۳ فشار روی دست)» و شمعِ زنده‌ی WebGL ظاهر می‌شه!",
          venue: "🍷 سرِ میزِ شام در MINA",
          address: "13 Martiros Saryan St",
          adminNote: "❤️ لحظه‌ی اوج امشب! وقتی شام و واین رو خوردید و جو آروم شد، این اسلاید رو جامپ کن تا پاکت سه‌بعدی روی گوشیش باز شه.",
          coords: stop.coords,
        });
      }
    }
    return list;
  }

  const SLIDES = buildSlides();
  let derived = window.DorsaSync.deriveState([], []);
  let viewIdx = 0;
  let activeTab = "stages";
  let armReset = false;
  let scrollDebounce = null;

  const els = {
    conn: document.getElementById("conn-badge"),
    goLiveBtn: document.getElementById("go-live-btn"),
    signalBar: document.getElementById("signal-bar"),
    timeline: document.getElementById("gm-timeline"),
    prevBtn: document.getElementById("prev-slide-btn"),
    nextBtn: document.getElementById("next-slide-btn"),
    counter: document.getElementById("deck-counter"),
    carousel: document.getElementById("gm-carousel"),
    toastStages: document.getElementById("gm-toast"),
    toastWhisper: document.getElementById("whisper-toast-gm"),
    toastSettings: document.getElementById("settings-toast"),
    customWhisper: document.getElementById("custom-whisper"),
    sendWhisperBtn: document.getElementById("send-whisper-btn"),
    resetBtn: document.getElementById("reset-game-btn"),
    tabPanels: {
      stages: document.getElementById("tab-stages"),
      whisper: document.getElementById("tab-whisper"),
      settings: document.getElementById("tab-settings"),
    },
  };

  function showToast(el, msg, isErr) {
    if (!el) return;
    el.textContent = msg;
    el.className = isErr ? "toast err" : "toast";
  }

  async function sendCmd(payload, toastEl) {
    const res = await engine.send(Object.assign({ sender: "gm" }, payload));
    if (!res.ok) {
      showToast(toastEl || els.toastStages, "⚠️ خطا در ارسال! دوباره بزن.", true);
      return false;
    }
    return true;
  }

  function getLiveSlideIndex() {
    if (derived.currentChapter === 0) {
      return derived.phase === "waiting_start" ? 1 : 0;
    }
    if (derived.finaleUnlocked) return SLIDES.length - 1;
    if (derived.phase === "revealed") {
      const i = SLIDES.findIndex((s) => s.chapter === derived.currentChapter && s.phase === "revealed");
      return i >= 0 ? i : 0;
    }
    const i = SLIDES.findIndex((s) => s.chapter === derived.currentChapter && s.phase === "clues" && s.clueIndex === derived.unlockedClueIndex);
    return i >= 0 ? i : 0;
  }

  function scrollToSlide(idx, smooth) {
    viewIdx = Math.max(0, Math.min(idx, SLIDES.length - 1));
    const card = els.carousel.children[viewIdx];
    if (card) card.scrollIntoView({ behavior: smooth ? "smooth" : "auto", inline: "center", block: "nearest" });
    updateHeaderUI();
  }

  function updateHeaderUI() {
    const liveIdx = getLiveSlideIndex();
    els.counter.textContent = `صفحه ${toFa(viewIdx + 1)} از ${toFa(SLIDES.length)}`;
    els.prevBtn.disabled = viewIdx <= 0;
    els.nextBtn.disabled = viewIdx >= SLIDES.length - 1;
    els.timeline.querySelectorAll(".t-chip").forEach((chip, i) => {
      chip.classList.toggle("viewing", i === viewIdx);
      chip.classList.toggle("live", i === liveIdx);
      chip.classList.toggle("done", i < liveIdx);
    });
    const activeChip = els.timeline.children[viewIdx];
    if (activeChip) activeChip.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  function renderSignalBar() {
    const liveIdx = getLiveSlideIndex();
    let msg = "";
    let nextTargetIdx = Math.min(liveIdx + 1, SLIDES.length - 1);
    if (derived.currentChapter === 0 && derived.playerReadyToStart) {
      msg = "🔔 درسا مقدمه رو خوند و آماده‌ی شروعه!";
      nextTargetIdx = 2;
    } else if (derived.pendingArrivalChapter) {
      msg = `🔔 درسا زد «رسیدیم!» در فصل ${toFa(derived.pendingArrivalChapter)}!`;
      const revIdx = SLIDES.findIndex((s) => s.chapter === derived.pendingArrivalChapter && s.phase === "revealed");
      if (revIdx >= 0) nextTargetIdx = revIdx;
    } else if (derived.pendingNextClue) {
      msg = `🔔 درسا زد «بعدی» · منتظر قدم ${toFa(derived.pendingNextClue.nextIndex + 1)}!`;
      const cIdx = SLIDES.findIndex((s) => s.chapter === derived.pendingNextClue.chapter && s.phase === "clues" && s.clueIndex === derived.pendingNextClue.nextIndex);
      if (cIdx >= 0) nextTargetIdx = cIdx;
    }

    if (!msg) {
      els.signalBar.classList.add("hidden");
      return;
    }
    els.signalBar.classList.remove("hidden");
    els.signalBar.innerHTML = `
      <span>${msg}</span>
      <button id="signal-quick-act" class="btn btn-approve btn-sm" type="button">باز کن ←</button>
    `;
    document.getElementById("signal-quick-act")?.addEventListener("click", () => jumpToSlide(nextTargetIdx));
  }

  function renderDeck() {
    const liveIdx = getLiveSlideIndex();
    els.timeline.innerHTML = SLIDES.map((s, i) => {
      const cls = ["t-chip", i < liveIdx ? "done" : "", i === liveIdx ? "live" : "", i === viewIdx ? "viewing" : ""].filter(Boolean).join(" ");
      return `<button class="${cls}" data-tidx="${i}" type="button">${s.icon} ${s.short}</button>`;
    }).join("");

    els.timeline.querySelectorAll("[data-tidx]").forEach((b) => {
      b.addEventListener("click", () => scrollToSlide(Number(b.dataset.tidx), true));
    });

    const ch2Slots = (derived.cipherSlots && derived.cipherSlots[2]) || {};
    els.carousel.innerHTML = SLIDES.map((s, i) => {
      const isLive = i === liveIdx;
      const isDone = i < liveIdx;
      const pillText = isLive ? "🟢 الان روی گوشی درسا" : isDone ? "✓ رد شده" : "🔒 هنوز باز نشده";
      const pillCls = isLive ? "sl-pill live" : isDone ? "sl-pill done" : "sl-pill";
      const gmaps = `https://www.google.com/maps/search/?api=1&query=${s.coords[0]},${s.coords[1]}`;

      let extraPreview = "";
      if (s.yandexQuery) {
        extraPreview = `<div class="dp-coords">${s.yandexQuery}</div>`;
      } else if (s.stopIsCipherHunt && s.isCipher) {
        const slotsHtml = [0, 1, 2, 3].map((slotI) => {
          const val = ch2Slots[slotI];
          const isT = !val && s.cipherSlotIndex === slotI;
          return `<div class="dp-slot ${val ? "filled" : isT ? "target" : ""}">${val || "?"}</div>`;
        }).join("");
        extraPreview = `<div class="dp-cryptex">${slotsHtml}</div>`;
      } else if (s.isDecodedReveal && s.decodedHeadline) {
        extraPreview = `<div class="dp-coords">${s.decodedHeadline}</div>`;
      } else if (s.isTreasure && REWARDS.treasureBanner) {
        extraPreview = `<div class="dp-coords" style="direction:rtl;font-size:0.78rem;">${REWARDS.treasureBanner.headline}</div>`;
      }

      let actionBtns = "";
      if (isLive && i < SLIDES.length - 1) {
        const nxt = SLIDES[i + 1];
        actionBtns = `<button class="btn btn-approve" data-jump="${i + 1}" type="button">🚀 رفتن درسا به اسلاید بعدی (${nxt.icon} ${nxt.short}) ←</button>`;
      } else if (isLive && i === SLIDES.length - 1) {
        actionBtns = `<button class="btn btn-danger" data-jump="${i - 1}" type="button">🔒 بستنِ نامه‌ی فینال و برگشت به MINA</button>`;
      } else {
        const cls = s.phase === "finale" ? "btn-berry" : s.phase === "revealed" ? "btn-approve" : "btn-gold";
        actionBtns = `<button class="btn ${cls}" data-jump="${i}" type="button">🎯 جامپِ گوشی درسا به همین صفحه!</button>`;
      }

      return `
        <article class="slide ${isLive ? "is-live" : ""}">
          <div class="sl-top">
            <span class="${pillCls}">${pillText} · ${toFa(i + 1)}/${toFa(SLIDES.length)}</span>
            <a class="map-btn" href="${gmaps}" target="_blank" rel="noopener">🗺️ مپ</a>
          </div>

          <div class="dorsa-preview">
            <div class="dp-badge">${s.kicker}</div>
            <div class="dp-ico">${s.icon}</div>
            <h2 class="dp-title">${s.dorsaTitle}</h2>
            ${s.dorsaEn ? `<div class="dp-en">${s.dorsaEn}</div>` : ""}
            <p class="dp-text">${rich(s.dorsaText)}</p>
            ${extraPreview}
          </div>

          <div class="admin-intel">
            <div class="ai-venue"><span>📍 ${s.venue}</span><span class="ai-addr">${s.address}</span></div>
            ${s.cipherAnswer ? `<div class="ai-ans">🔑 جواب درستِ این کلید: «${s.cipherAnswer}»</div>` : ""}
            <div class="ai-note">📖 ${s.adminNote}</div>
          </div>

          ${actionBtns}
        </article>
      `;
    }).join("");

    els.carousel.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => jumpToSlide(Number(btn.dataset.jump)));
    });

    scrollToSlide(viewIdx, false);
  }

  async function jumpToSlide(idx) {
    const s = SLIDES[idx];
    if (!s) return;
    const payload = { type: "jump_to", chapter: s.chapter, phase: s.phase, clueIndex: s.clueIndex };
    if (await sendCmd(payload, els.toastStages)) {
      viewIdx = idx;
      showToast(els.toastStages, `🎯 گوشی درسا جامپ شد به: ${s.icon} ${s.kicker}`);
    }
  }

  /* Swipe scroll tracking */
  els.carousel.addEventListener("scroll", () => {
    clearTimeout(scrollDebounce);
    scrollDebounce = setTimeout(() => {
      const w = els.carousel.clientWidth || 1;
      const nearest = Math.round(Math.abs(els.carousel.scrollLeft) / w);
      if (nearest !== viewIdx && nearest >= 0 && nearest < SLIDES.length) {
        viewIdx = nearest;
        updateHeaderUI();
      }
    }, 80);
  }, { passive: true });

  els.prevBtn.addEventListener("click", () => scrollToSlide(viewIdx - 1, true));
  els.nextBtn.addEventListener("click", () => scrollToSlide(viewIdx + 1, true));
  els.goLiveBtn.addEventListener("click", () => scrollToSlide(getLiveSlideIndex(), true));
  window.addEventListener("keydown", (e) => {
    if (activeTab !== "stages" || document.activeElement?.tagName === "INPUT") return;
    if (e.key === "ArrowLeft") scrollToSlide(viewIdx + 1, true);
    if (e.key === "ArrowRight") scrollToSlide(viewIdx - 1, true);
  });

  /* Bottom Navigation */
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b === btn));
      Object.entries(els.tabPanels).forEach(([k, el]) => el.classList.toggle("hidden", k !== activeTab));
    });
  });

  /* Whisper & Reset */
  document.querySelectorAll(".chip").forEach((c) => {
    c.addEventListener("click", async () => {
      if (await sendCmd({ type: "whisper", text: c.dataset.msg }, els.toastWhisper)) {
        showToast(els.toastWhisper, "💌 نجوا روی گوشی درسا نمایش داده شد!");
      }
    });
  });
  const sendWhisper = async () => {
    const txt = (els.customWhisper.value || "").trim();
    if (!txt) return;
    if (await sendCmd({ type: "whisper", text: txt }, els.toastWhisper)) {
      els.customWhisper.value = "";
      showToast(els.toastWhisper, "💌 پیام اختصاصی فرستاده شد!");
    }
  };
  els.sendWhisperBtn.addEventListener("click", sendWhisper);
  els.customWhisper.addEventListener("keydown", (e) => { if (e.key === "Enter") sendWhisper(); });

  els.resetBtn.addEventListener("click", async () => {
    if (!armReset) {
      armReset = true;
      els.resetBtn.textContent = "⚠️ مطمئنی؟ دوباره بزن تا کل بازی ریست بشه!";
      setTimeout(() => { armReset = false; els.resetBtn.textContent = "🔄 ریست کامل بازی روی هر دو گوشی"; }, 4500);
      return;
    }
    armReset = false;
    els.resetBtn.textContent = "🔄 ریست کامل بازی روی هر دو گوشی";
    if (await sendCmd({ type: "reset_game", resetNonce: Date.now() }, els.toastSettings)) {
      viewIdx = 0;
      showToast(els.toastSettings, "🔄 بازی روی هر دو گوشی از نو ریست شد!");
    }
  });

  els.conn.addEventListener("click", () => engine.resyncHard());

  const engine = window.DorsaSync.createEngine({
    onStatus: (s) => {
      els.conn.className = s === "online" ? "conn" : s === "offline" ? "conn offline" : "conn syncing";
      els.conn.textContent = s === "online" ? "● متصل" : s === "offline" ? "● آفلاین" : "● همگام‌سازی...";
    },
    onEvents: (events, isHydration) => {
      const prevLive = getLiveSlideIndex();
      const prevCipherId = derived.lastSolvedCipher ? derived.lastSolvedCipher.id : null;
      derived = window.DorsaSync.deriveState(events, []);
      const nextLive = getLiveSlideIndex();
      if (isHydration || nextLive !== prevLive) viewIdx = nextLive;
      if (!isHydration && derived.lastSolvedCipher && derived.lastSolvedCipher.id !== prevCipherId) {
        showToast(els.toastStages, `🔓 درسا نشانه‌ی «${derived.lastSolvedCipher.char}» رو کشف کرد!`);
        if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
      }
      renderSignalBar();
      renderDeck();
    },
  });

  engine.start();
})();
