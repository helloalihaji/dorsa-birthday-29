/* Shared 4-Layer iOS-Resilient GM-Authoritative Sync Engine (ntfy.sh) */
window.DorsaSync = (function () {
  "use strict";

  const CHANNEL = window.DORSA_CHANNEL;
  const STOPS = window.DORSA_STOPS || [];

  function stopById(id) {
    return STOPS.find((s) => s.id === Number(id));
  }

  function deriveState(events, offlineOverrides) {
    let startIdx = 0;
    let resetId = "epoch0";
    for (let i = 0; i < events.length; i++) {
      const m = events[i].msg;
      if (m && m.sender === "gm" && m.type === "reset_game") {
        startIdx = i + 1;
        resetId = events[i].id;
      }
    }

    const st = {
      resetId,
      currentChapter: 0,
      phase: "intro", // intro | waiting_start | clues | waiting_arrival | revealed
      unlockedClueIndex: 0,
      completedChapters: [],
      scratchUnlocked: false,
      finaleUnlocked: false,
      pendingArrivalChapter: null,
      pendingArrivalAt: 0,
      pendingNextClue: null,
      playerReadyToStart: false,
      cipherSlots: {},
      lastSolvedCipher: null,
      lastJumpId: null,
      lastWhisper: null,
    };

    const fillStopCipherSlots = (stopObj, upToIdx) => {
      if (!stopObj || !stopObj.clues) return;
      if (!st.cipherSlots[stopObj.id]) st.cipherSlots[stopObj.id] = {};
      stopObj.clues.forEach((c, i) => {
        if (i <= upToIdx && c.type === "cipher" && c.displayChar) {
          const key = typeof c.slotIndex === "number" ? c.slotIndex : i;
          st.cipherSlots[stopObj.id][key] = c.displayChar;
        }
      });
    };

    const applyMsg = (m, envTime, envId) => {
      if (!m || !m.type) return;
      const ch = Number(m.chapter || m.stopId || 0);
      const stop = ch ? stopById(ch) : null;

      if (m.sender === "gm") {
        if (m.type === "start_chapter" && stop) {
          if (st.completedChapters.includes(ch) && !m.force) return;
          st.currentChapter = ch;
          st.phase = "clues";
          st.unlockedClueIndex = m.clueMode === "all" ? stop.clues.length - 1 : 0;
          st.pendingArrivalChapter = null;
          st.pendingNextClue = null;
          st.playerReadyToStart = false;
        } else if (m.type === "unlock_clue" && stop && st.currentChapter === ch) {
          const idx = Number(m.clueIndex);
          const nextIdx = Math.max(
            st.unlockedClueIndex,
            Math.min(isNaN(idx) ? st.unlockedClueIndex + 1 : idx, stop.clues.length - 1)
          );
          fillStopCipherSlots(stop, nextIdx - 1);
          st.unlockedClueIndex = nextIdx;
          st.pendingNextClue = null;
        } else if (m.type === "approve_arrival" && stop) {
          if (!st.completedChapters.includes(ch)) st.completedChapters.push(ch);
          st.completedChapters.sort((a, b) => a - b);
          st.currentChapter = ch;
          st.phase = "revealed";
          st.unlockedClueIndex = stop.clues.length - 1;
          fillStopCipherSlots(stop, stop.clues.length - 1);
          if (stop.hasScratchCard) st.scratchUnlocked = true;
          st.pendingNextClue = null;
          if (st.pendingArrivalChapter === ch) st.pendingArrivalChapter = null;
        } else if (m.type === "unlock_scratch") {
          st.scratchUnlocked = true;
        } else if (m.type === "unlock_finale") {
          st.finaleUnlocked = true;
        } else if (m.type === "lock_finale") {
          st.finaleUnlocked = false;
        } else if (m.type === "jump_to") {
          st.pendingArrivalChapter = null;
          st.pendingNextClue = null;
          st.playerReadyToStart = false;
          st.lastJumpId = envId || String(m.ts || Date.now());
          if (ch === 0 || m.phase === "intro" || m.phase === "waiting_start") {
            st.currentChapter = 0;
            st.phase = m.phase === "intro" ? "intro" : "waiting_start";
            st.unlockedClueIndex = 0;
            st.completedChapters = [];
            st.cipherSlots = {};
            st.finaleUnlocked = false;
          } else if (stop) {
            st.currentChapter = ch;
            if (m.phase === "revealed" || m.phase === "finale") {
              st.completedChapters = STOPS.filter((s) => s.id <= ch).map((s) => s.id);
              st.phase = "revealed";
              st.unlockedClueIndex = stop.clues.length - 1;
              fillStopCipherSlots(stop, stop.clues.length - 1);
              st.finaleUnlocked = m.phase === "finale";
            } else {
              const cIdx = Math.max(0, Math.min(Number(m.clueIndex || 0), stop.clues.length - 1));
              st.completedChapters = STOPS.filter((s) => s.id < ch).map((s) => s.id);
              st.phase = "clues";
              st.unlockedClueIndex = cIdx;
              st.cipherSlots[ch] = {};
              if (cIdx > 0) fillStopCipherSlots(stop, cIdx - 1);
              st.finaleUnlocked = false;
            }
          }
        } else if (m.type === "lock_chapter" && stop) {
          st.completedChapters = st.completedChapters.filter((id) => id < ch);
          delete st.cipherSlots[ch];
          st.pendingArrivalChapter = null;
          st.pendingNextClue = null;
          st.lastJumpId = envId || String(m.ts || Date.now());
          if (stop.isFinale) st.finaleUnlocked = false;
          if (ch <= 1) {
            st.currentChapter = 0;
            st.phase = "waiting_start";
            st.unlockedClueIndex = 0;
            st.finaleUnlocked = false;
          } else {
            const prevStop = stopById(ch - 1);
            st.currentChapter = ch - 1;
            st.phase = "revealed";
            st.unlockedClueIndex = prevStop ? prevStop.clues.length - 1 : 0;
            if (!st.completedChapters.includes(ch - 1)) st.completedChapters.push(ch - 1);
            st.completedChapters.sort((a, b) => a - b);
          }
        } else if (m.type === "whisper" && m.text) {
          st.lastWhisper = { id: envId, text: m.text, time: envTime || Math.floor(Date.now() / 1000) };
        }
      } else if (m.sender === "player") {
        if (m.type === "ready_to_start" && st.currentChapter === 0) {
          st.phase = "waiting_start";
          st.playerReadyToStart = true;
        } else if (m.type === "cipher_solved" && stop && st.currentChapter === ch && st.phase === "clues") {
          const cIdx = Number(m.clueIndex);
          const clueObj = stop.clues[cIdx];
          if (clueObj && clueObj.type === "cipher") {
            if (!st.cipherSlots[ch]) st.cipherSlots[ch] = {};
            const key = typeof clueObj.slotIndex === "number" ? clueObj.slotIndex : cIdx;
            st.cipherSlots[ch][key] = clueObj.displayChar;
            st.lastSolvedCipher = { id: envId, chapter: ch, clueIndex: cIdx, char: clueObj.displayChar };
            st.pendingNextClue = null;
            if (cIdx < stop.clues.length - 1) {
              st.unlockedClueIndex = Math.max(st.unlockedClueIndex, cIdx + 1);
            } else {
              if (!st.completedChapters.includes(ch)) st.completedChapters.push(ch);
              st.completedChapters.sort((a, b) => a - b);
              st.phase = "revealed";
              st.unlockedClueIndex = stop.clues.length - 1;
            }
          }
        } else if (m.type === "request_clue" && stop && st.currentChapter === ch && st.phase === "clues") {
          const reqIdx = Number(m.nextIndex);
          if (!isNaN(reqIdx) && reqIdx > st.unlockedClueIndex) {
            st.pendingNextClue = { chapter: ch, nextIndex: reqIdx };
          }
        } else if (m.type === "arrived" && stop && !st.completedChapters.includes(ch)) {
          st.pendingArrivalChapter = ch;
          st.pendingArrivalAt = envTime || Math.floor(Date.now() / 1000);
          if (st.currentChapter === ch && st.phase === "clues") {
            st.phase = "waiting_arrival";
          }
        } else if (m.type === "back_to_clues" && stop && st.currentChapter === ch && st.phase === "waiting_arrival") {
          st.phase = "clues";
        }
      }
    };

    for (let i = startIdx; i < events.length; i++) {
      applyMsg(events[i].msg, events[i].time, events[i].id);
    }

    const validOverrides = (offlineOverrides || []).filter((o) => o.resetId === resetId);
    for (const ov of validOverrides) {
      applyMsg(ov.msg, ov.time || 0, ov.id || "offline");
    }

    return st;
  }

  function createEngine(opts) {
    const eventMap = new Map();
    let lastEventId = null;
    let sse = null;
    let lastSseAt = 0;
    let pollTimer = null;
    let wakeDebounce = null;
    let hydrated = false;
    let status = "connecting";

    function notifyStatus(s) {
      status = s;
      if (opts.onStatus) opts.onStatus(s);
    }

    function emit(isHydration) {
      const ordered = Array.from(eventMap.values());
      if (opts.onEvents) opts.onEvents(ordered, isHydration);
    }

    function ingestEnvelope(env) {
      if (!env || env.event !== "message" || !env.id || !env.message) return false;
      if (eventMap.has(env.id)) return false;
      try {
        const msg = JSON.parse(env.message);
        eventMap.set(env.id, { id: env.id, time: env.time || 0, msg });
        lastEventId = env.id;
        return true;
      } catch {
        return false;
      }
    }

    let lastPollAt = 0;
    let backoffUntil = 0;

    async function pollNow(fullCatchUp, force) {
      if (!navigator.onLine) {
        notifyStatus("offline");
        return false;
      }
      const now = Date.now();
      if (!force && (now < backoffUntil || now - lastPollAt < 4000)) return false;
      lastPollAt = now;
      const since = fullCatchUp || !lastEventId ? "12h" : lastEventId;
      const url = `https://ntfy.sh/${CHANNEL}/json?poll=1&since=${encodeURIComponent(since)}&_t=${now}`;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.status === 429) {
          backoffUntil = Date.now() + 45000;
          notifyStatus("syncing");
          return false;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        const text = await res.text();
        let changed = false;
        if (text && text.trim()) {
          for (const line of text.trim().split("\n")) {
            try {
              if (ingestEnvelope(JSON.parse(line))) changed = true;
            } catch {}
          }
        }
        notifyStatus("online");
        if (!hydrated) {
          hydrated = true;
          emit(true);
        } else if (changed) {
          emit(false);
        }
        return true;
      } catch {
        notifyStatus(navigator.onLine ? "syncing" : "offline");
        return false;
      }
    }

    function connectSse() {
      if (Date.now() < backoffUntil) return;
      if (sse) {
        try { sse.close(); } catch {}
        sse = null;
      }
      if (!navigator.onLine || document.visibilityState === "hidden") return;
      const since = lastEventId || "12h";
      try {
        sse = new EventSource(`https://ntfy.sh/${CHANNEL}/sse?since=${encodeURIComponent(since)}`);
        sse.onopen = () => {
          lastSseAt = Date.now();
          notifyStatus("online");
        };
        sse.addEventListener("keepalive", () => { lastSseAt = Date.now(); });
        sse.onmessage = (evt) => {
          lastSseAt = Date.now();
          try {
            if (ingestEnvelope(JSON.parse(evt.data))) emit(false);
          } catch {}
        };
        sse.onerror = () => {
          try { sse.close(); } catch {}
          sse = null;
          notifyStatus(navigator.onLine ? "syncing" : "offline");
          setTimeout(() => {
            if (document.visibilityState === "visible" && navigator.onLine && Date.now() >= backoffUntil) {
              pollNow(false, false);
              if (!sse) connectSse();
            }
          }, 4500);
        };
      } catch {}
    }

    function scheduleLoop() {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(() => {
        if (document.visibilityState !== "visible" || !navigator.onLine) return;
        const sseHealthy = sse && sse.readyState === 1 && Date.now() - lastSseAt < 90000;
        if (sseHealthy) return; // Zero polling when live SSE is healthy!
        pollNow(false, false);
        connectSse();
      }, 25000);
    }

    function resyncHard() {
      clearTimeout(wakeDebounce);
      wakeDebounce = setTimeout(async () => {
        if (document.visibilityState === "hidden") return;
        notifyStatus("syncing");
        await pollNow(false, true);
        if (!sse || sse.readyState !== 1) connectSse();
      }, 600);
    }

    async function send(payload) {
      const body = JSON.stringify(Object.assign({ v: 3, ts: Date.now() }, payload));
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(`https://ntfy.sh/${CHANNEL}`, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body,
          });
          if (res.ok) {
            await pollNow(false);
            return { ok: true };
          }
          if (res.status === 429) return { ok: false, status: 429 };
        } catch {}
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
      return { ok: false, status: 0 };
    }

    async function start() {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") resyncHard();
      });
      window.addEventListener("pageshow", (e) => { if (e.persisted) resyncHard(); });
      window.addEventListener("online", resyncHard);
      window.addEventListener("offline", () => notifyStatus("offline"));
      await pollNow(true);
      connectSse();
      scheduleLoop();
    }

    return { start, send, resyncHard, pollNow, getStatus: () => status };
  }

  return { deriveState, createEngine };
})();
