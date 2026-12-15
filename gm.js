(function () {
  "use strict";

  const STOPS = window.DORSA_STOPS || [];
  const SPECIAL = window.DORSA_SPECIAL_CODES || {};

  let derived = window.DorsaSync.deriveState([], []);
  let selectedId = 1;
  let activeTab = "stages";
  let armReset = false;

  const els = {
    conn: document.getElementById("conn-badge"),
    stepper: document.getElementById("gm-stepper"),
    focus: document.getElementById("stage-focus"),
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

  function toFa(v) { return String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]); }

  function showToast(targetEl, msg, isErr) {
    if (!targetEl) return;
    targetEl.textContent = msg;
    targetEl.className = isErr ? "toast err" : "toast";
  }

  async function sendCmd(payload, toastEl) {
    const res = await engine.send(Object.assign({ sender: "gm" }, payload));
    if (!res.ok) {
      showToast(toastEl || els.toastStages, "⚠️ خطا در ارسال! دوباره بزن.", true);
      return false;
    }
    return true;
  }

  function renderStepper() {
    els.stepper.innerHTML = STOPS.map((s) => {
      const done = derived.completedChapters.includes(s.id);
      const isLive = derived.currentChapter === s.id;
      const isSel = selectedId === s.id;
      const cls = ["step-node", done ? "done" : "", isLive ? "live" : "", isSel ? "selected" : ""].filter(Boolean).join(" ");
      const ico = done ? "✓" : s.reveal.icon;
      return `<button class="${cls}" data-step="${s.id}" type="button"><span class="s-ico">${ico}</span><span class="s-num">فصل ${toFa(s.id)}</span></button>`;
    }).join("");

    els.stepper.querySelectorAll("[data-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedId = Number(btn.dataset.step);
        renderStepper();
        renderFocusedStage();
      });
    });
  }

  function renderFocusedStage() {
    const stop = STOPS.find((s) => s.id === selectedId) || STOPS[0];
    const done = derived.completedChapters.includes(stop.id);
    const isLive = derived.currentChapter === stop.id;
    const isWaitingArr = isLive && (derived.phase === "waiting_arrival" || derived.pendingArrivalChapter === stop.id);
    const isClues = isLive && derived.phase === "clues";
    const totalClues = stop.clues.length;
    const openIdx = isLive ? derived.unlockedClueIndex : -1;
    const gmaps = `https://www.google.com/maps/search/?api=1&query=${stop.coords[0]},${stop.coords[1]}`;

    const isReadyStart = stop.id === 1 && derived.currentChapter === 0 && derived.playerReadyToStart;
    const isWantingClue = derived.pendingNextClue && derived.pendingNextClue.chapter === stop.id;
    let statusPill = "🔒 هنوز شروع نشده";
    if (done) statusPill = "✓ تکمیل شده";
    else if (isReadyStart) statusPill = "🔔 درسا قصه رو خوند و آماده‌ست!";
    else if (isWaitingArr) statusPill = "🔔 درسا رسید! منتظر تایید";
    else if (isWantingClue) statusPill = `🔔 درسا زد «بعدی» · منتظر قدم ${toFa(derived.pendingNextClue.nextIndex + 1)}!`;
    else if (isClues) statusPill = `🧭 فعال · قدم ${toFa(openIdx + 1)} از ${toFa(totalClues)}`;

    const substepsHtml = stop.clues.map((c, idx) => {
      const stepDone = done || (isLive && idx < openIdx);
      const stepCur = isLive && !done && idx === openIdx;
      const cls = stepDone ? "substep done" : stepCur ? "substep open" : "substep";
      const tag = stepCur ? "● فعلی" : stepDone ? "✓ باز" : "🔒";
      const plain = c.text.replace(/\*\*/g, "");
      const gmGuideHtml = c.gmNote ? `<div class="gm-note">📖 راهنمای علی: ${c.gmNote}</div>` : "";
      return `
        <div class="${cls}">
          <div class="substep-row">
            <span>${c.label}: ${plain}</span>
            <div style="display:flex;align-items:center;gap:0.35rem;flex-shrink:0;">
              <span class="substep-tag">${tag}</span>
              <button class="jump-chip" data-act="jump_clue" data-ch="${stop.id}" data-clue="${idx}" type="button">🎯 جامپ</button>
            </div>
          </div>
          ${gmGuideHtml}
        </div>
      `;
    }).join("");

    let gmCryptexHtml = "";
    if (stop.isCipherHunt && stop.cipherMeta) {
      const slots = (derived.cipherSlots && derived.cipherSlots[stop.id]) || {};
      gmCryptexHtml = `<div class="gm-cryptex">${Array.from({ length: stop.cipherMeta.slots }, (_, i) => {
        const ch = slots[i];
        return `<div class="gm-cslot ${ch ? "on" : ""}">${ch || "?"}</div>`;
      }).join("")}</div>`;
    }

    let primaryBtn = "";
    let secondaryBtn = "";

    if (!isLive && !done) {
      primaryBtn = `<button class="btn btn-gold" data-act="start" data-ch="${stop.id}" type="button">🚀 شروع فصل ${toFa(stop.id)} (باز کردن قدم ۱)</button>`;
    } else if (isClues && openIdx < totalClues - 1) {
      const nextStep = stop.clues[openIdx + 1];
      primaryBtn = `<button class="btn btn-gold" data-act="clue" data-ch="${stop.id}" data-clue="${openIdx + 1}" type="button">🔓 باز کردن دستیِ ${nextStep.label} ←</button>`;
      secondaryBtn = `<button class="btn btn-approve btn-sm" data-act="approve" data-ch="${stop.id}" type="button">✅ تایید مستقیم فصل</button>`;
    } else if ((isClues || isWaitingArr) && !done) {
      const approveLabel = stop.isTreasure
        ? `✅ تایید رسیدن و جشنِ کشفِ گنج K-Beauty! 🎉`
        : `✅ تایید رسیدن و باز کردن راز فصل ${toFa(stop.id)}!`;
      primaryBtn = `<button class="btn btn-approve" data-act="approve" data-ch="${stop.id}" type="button">${approveLabel}</button>`;
    } else if (done) {
      if (stop.isFinale && !derived.finaleUnlocked) {
        primaryBtn = `<button class="btn btn-berry" data-act="finale" type="button">❤️ باز کردن نامه ۲۹ سالگی و شمع!</button>`;
      } else if (stop.id < STOPS.length) {
        const nxt = STOPS.find((x) => x.id === stop.id + 1);
        primaryBtn = `<button class="btn btn-gold" data-act="start" data-ch="${nxt.id}" type="button">🚀 رفتن به فصل ${toFa(nxt.id)} (${nxt.reveal.nameEn}) ←</button>`;
      } else {
        primaryBtn = `<div style="text-align:center;font-weight:800;color:#a8f0ca;padding:0.5rem;">👑 همه‌ی ${toFa(STOPS.length)} فصل کامل شد!</div>`;
      }
    }

    const freeControlsHtml = `
      <div class="ctrl-grid">
        <button class="ctrl-btn" data-act="jump_clue" data-ch="${stop.id}" data-clue="0" type="button">🎯 جامپ به شروع فصل ${toFa(stop.id)}</button>
        <button class="ctrl-btn" data-act="jump_reveal" data-ch="${stop.id}" type="button">👁️ جامپ به صفحه‌ی کشف</button>
        <button class="ctrl-btn lock" data-act="lock_ch" data-ch="${stop.id}" type="button">🔒 قفل کردن فصل ${toFa(stop.id)}</button>
        ${stop.isFinale && derived.finaleUnlocked
          ? `<button class="ctrl-btn lock" data-act="lock_finale" type="button">🔒 قفل مجدد نامه</button>`
          : stop.isFinale
            ? `<button class="ctrl-btn" data-act="finale" type="button">❤️ باز کردن مستقیم نامه</button>`
            : `<button class="ctrl-btn" data-act="approve" data-ch="${stop.id}" type="button">✅ آنلاک کامل فصل ${toFa(stop.id)}</button>`}
      </div>
    `;

    els.focus.innerHTML = `
      <div class="stage-card ${isWaitingArr || isReadyStart || isWantingClue ? "alert" : ""}">
        <div class="st-top">
          <span class="st-pill ${done ? "done" : ""}">${statusPill}</span>
          <a class="btn btn-outline btn-sm" href="${gmaps}" target="_blank" rel="noopener">🗺️ مپ علی</a>
        </div>
        <h2 class="st-title">${stop.reveal.icon} فصل ${toFa(stop.id)}: ${stop.reveal.nameEn}</h2>
        <div class="st-addr">${stop.reveal.address}</div>
        ${gmCryptexHtml}
        <div class="substeps">${substepsHtml}</div>
        ${primaryBtn}
        ${secondaryBtn ? `<div class="meta-bar" style="justify-content:center;">${secondaryBtn}</div>` : ""}
        ${freeControlsHtml}
      </div>
    `;

    els.focus.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => handleAction(btn.dataset.act, Number(btn.dataset.ch || 0), Number(btn.dataset.clue || 0)));
    });
  }

  async function handleAction(act, ch, clueIdx) {
    if (act === "start") {
      if (await sendCmd({ type: "start_chapter", chapter: ch, clueMode: "step", force: true })) {
        selectedId = ch;
        showToast(els.toastStages, `🚀 فصل ${toFa(ch)} (قدم ۱) روی گوشی درسا باز شد!`);
      }
    } else if (act === "clue") {
      if (await sendCmd({ type: "unlock_clue", chapter: ch, clueIndex: clueIdx })) {
        showToast(els.toastStages, `🔓 قدم ${toFa(clueIdx + 1)} روی گوشی درسا باز شد!`);
      }
    } else if (act === "approve") {
      if (await sendCmd({ type: "approve_arrival", chapter: ch })) {
        showToast(els.toastStages, `✅ راز فصل ${toFa(ch)} روی گوشی درسا باز شد!`);
      }
    } else if (act === "jump_clue") {
      if (await sendCmd({ type: "jump_to", chapter: ch, phase: "clues", clueIndex: clueIdx })) {
        selectedId = ch;
        showToast(els.toastStages, `🎯 گوشی درسا جامپ شد به فصل ${toFa(ch)} · قدم ${toFa(clueIdx + 1)}!`);
      }
    } else if (act === "jump_reveal") {
      if (await sendCmd({ type: "jump_to", chapter: ch, phase: "revealed" })) {
        selectedId = ch;
        showToast(els.toastStages, `👁️ گوشی درسا جامپ شد به صفحه‌ی کشفِ فصل ${toFa(ch)}!`);
      }
    } else if (act === "lock_ch") {
      if (await sendCmd({ type: "lock_chapter", chapter: ch })) {
        showToast(els.toastStages, `🔒 فصل ${toFa(ch)} قفل شد و درسا برگشت عقب!`);
      }
    } else if (act === "finale") {
      if (await sendCmd({ type: "unlock_finale" })) {
        showToast(els.toastStages, "❤️ نامه ۲۹ سالگی روی گوشی درسا باز شد!");
      }
    } else if (act === "lock_finale") {
      if (await sendCmd({ type: "lock_finale" })) {
        showToast(els.toastStages, "🔒 نامه‌ی فینال دوباره قفل شد!");
      }
    }
  }

  /* Bottom Navigation */
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b === btn));
      Object.entries(els.tabPanels).forEach(([k, el]) => el.classList.toggle("hidden", k !== activeTab));
    });
  });

  /* Whisper Tab */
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

  /* Settings Reset */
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
      selectedId = 1;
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
      const prevCh = derived.currentChapter;
      const prevPending = derived.pendingArrivalChapter;
      const prevCipherId = derived.lastSolvedCipher ? derived.lastSolvedCipher.id : null;
      derived = window.DorsaSync.deriveState(events, []);
      if (derived.currentChapter >= 1 && (isHydration || derived.currentChapter !== prevCh)) {
        selectedId = derived.currentChapter;
      }
      if (!isHydration && derived.pendingArrivalChapter && derived.pendingArrivalChapter !== prevPending) {
        selectedId = derived.pendingArrivalChapter;
        if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
      }
      if (!isHydration && derived.lastSolvedCipher && derived.lastSolvedCipher.id !== prevCipherId) {
        showToast(els.toastStages, `🔓 درسا نشانه‌ی «${derived.lastSolvedCipher.char}» رو توی شهر کشف کرد!`);
        if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
      }
      renderStepper();
      renderFocusedStage();
    },
  });

  engine.start();
})();
