/* Realistic Antique Maritime Brass Pocket Compass with Spring-Damped Magnetic Needle Physics */
window.DorsaCompass = (function () {
  "use strict";

  let curAngle = 0;
  let targetAngle = 0;
  let velocity = 0;
  let hasLock = false;
  let rafId = null;

  function renderHtml(initialAngle, isCompact) {
    const cls = isCompact ? "brass-compass-shell compact" : "brass-compass-shell";
    const ticks = [];
    for (let deg = 0; deg < 360; deg += 6) {
      const isCard = deg % 90 === 0;
      const isMajor = deg % 30 === 0;
      const r1 = isCard ? 74 : isMajor ? 77 : 80;
      const r2 = 85;
      const rad = (deg * Math.PI) / 180;
      const x1 = (100 + Math.sin(rad) * r1).toFixed(1);
      const y1 = (100 - Math.cos(rad) * r1).toFixed(1);
      const x2 = (100 + Math.sin(rad) * r2).toFixed(1);
      const y2 = (100 - Math.cos(rad) * r2).toFixed(1);
      const sw = isCard ? 2.2 : isMajor ? 1.5 : 0.85;
      const col = isCard ? "#8f1d20" : isMajor ? "#4a2c15" : "rgba(74,44,21,0.48)";
      ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`);
    }

    return `
      <div class="${cls}" aria-label="قطب‌نمای برنجی">
        <div class="compass-crown-ring" aria-hidden="true"></div>
        <div class="compass-big ${isCompact ? "compact" : ""}">
          <svg class="compass-dial-svg" viewBox="0 0 200 200" fill="none" aria-hidden="true">
            <defs>
              <radialGradient id="dialPaper" cx="46%" cy="38%" r="62%">
                <stop offset="0%" stop-color="#fffaf0" />
                <stop offset="68%" stop-color="#f2dfb8" />
                <stop offset="100%" stop-color="#cfa96e" />
              </radialGradient>
              <linearGradient id="brassRim" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#fff0c2" />
                <stop offset="28%" stop-color="#d49b42" />
                <stop offset="56%" stop-color="#8b5a1e" />
                <stop offset="82%" stop-color="#e8bc68" />
                <stop offset="100%" stop-color="#613a10" />
              </linearGradient>
              <linearGradient id="glassGlare" x1="15%" y1="5%" x2="72%" y2="68%">
                <stop offset="0%" stop-color="rgba(255,255,255,0.42)" />
                <stop offset="42%" stop-color="rgba(255,255,255,0.08)" />
                <stop offset="100%" stop-color="rgba(255,255,255,0)" />
              </linearGradient>
              <filter id="needleDrop" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" flood-color="#2b1608" flood-opacity="0.48" />
              </filter>
            </defs>

            <!-- Heavy 3D Machined Brass Outer Casing -->
            <circle cx="100" cy="100" r="97" fill="url(#brassRim)" stroke="#4a2b0d" stroke-width="2" />
            <circle cx="100" cy="100" r="89" fill="#5e3914" />
            <circle cx="100" cy="100" r="87" fill="url(#dialPaper)" stroke="#7a4c20" stroke-width="1.2" />

            <!-- Fine 360-Degree Brass Degree Ring -->
            ${ticks.join("")}
            <circle cx="100" cy="100" r="71" stroke="rgba(94,57,30,0.25)" stroke-width="0.9" />

            <!-- Subtle Watermarked Antique Compass Rose (low contrast so needle pops!) -->
            <g opacity="0.22">
              <polygon points="100,36 109,91 100,100" fill="#5b371d" />
              <polygon points="100,36 91,91 100,100" fill="#a8763e" />
              <polygon points="100,164 91,109 100,100" fill="#5b371d" />
              <polygon points="100,164 109,109 100,100" fill="#a8763e" />
              <polygon points="164,100 109,109 100,100" fill="#5b371d" />
              <polygon points="164,100 109,91 100,100" fill="#a8763e" />
              <polygon points="36,100 91,91 100,100" fill="#5b371d" />
              <polygon points="36,100 91,109 100,100" fill="#a8763e" />
            </g>

            <!-- Crisp Engraved Cardinal Letters -->
            <text x="100" y="62" text-anchor="middle" fill="#9c1e22" font-family="Cormorant Garamond, Georgia, serif" font-size="16" font-weight="700">N</text>
            <text x="100" y="150" text-anchor="middle" fill="#543318" font-family="Cormorant Garamond, Georgia, serif" font-size="14" font-weight="700">S</text>
            <text x="144" y="105" text-anchor="middle" fill="#543318" font-family="Cormorant Garamond, Georgia, serif" font-size="14" font-weight="700">E</text>
            <text x="56" y="105" text-anchor="middle" fill="#543318" font-family="Cormorant Garamond, Georgia, serif" font-size="14" font-weight="700">W</text>

            <!-- GIANT 3D Faceted Magnetic Target Needle (Spans 82% of Dial!) -->
            <g id="compass-arrow" filter="url(#needleDrop)" style="transform-origin:100px 100px;transform:rotate(${Math.round(initialAngle || 0)}deg);">
              <!-- Bold Front Target Arrowhead (Bright Crimson + Deep Ruby 3D Facets) -->
              <polygon points="100,16 116,100 100,92" fill="#e03034" stroke="#5e0f12" stroke-width="1" stroke-linejoin="round" />
              <polygon points="100,16 84,100 100,92" fill="#9e171b" stroke="#5e0f12" stroke-width="1" stroke-linejoin="round" />
              <!-- Luminous Tip Accent for Instant Night Readability -->
              <polygon points="100,20 104,40 100,36 96,40" fill="#fff4cf" opacity="0.92" />

              <!-- Counter-Balanced Tail Half (Burnished Antique Bronze) -->
              <polygon points="100,174 111,100 100,108" fill="#7c5b36" stroke="#3c2612" stroke-width="1" />
              <polygon points="100,174 89,100 100,108" fill="#462e16" stroke="#3c2612" stroke-width="1" />

              <!-- 3D Embossed Brass Center Pivot Jewel -->
              <circle cx="100" cy="100" r="12.5" fill="url(#brassRim)" stroke="#4a2b0d" stroke-width="1.6" />
              <circle cx="100" cy="100" r="5.5" fill="#fff0c2" stroke="#7d4f1b" stroke-width="1.1" />
            </g>

            <!-- Convex Crystal Glass Lens Specular Highlight -->
            <ellipse cx="78" cy="64" rx="48" ry="28" transform="rotate(-24 78 64)" fill="url(#glassGlare)" />
            <circle cx="100" cy="100" r="87" stroke="rgba(42,22,8,0.22)" stroke-width="3" />
          </svg>
        </div>
      </div>
    `;
  }

  function setTarget(angle, locked) {
    targetAngle = Number(angle) || 0;
    hasLock = Boolean(locked);
    ensureLoop();
  }

  function ensureLoop() {
    if (rafId !== null) return;
    const t0 = performance.now();
    (function step() {
      const el = document.getElementById("compass-arrow");
      if (!el) {
        rafId = null;
        return;
      }
      const t = (performance.now() - t0) * 0.001;
      // Gentle magnetic search sway before GPS lock, live subtle magnetic tremor when locked
      const goal = hasLock
        ? targetAngle + Math.sin(t * 2.4) * 0.75 + Math.sin(t * 5.7) * 0.35
        : Math.sin(t * 0.9) * 32 + Math.sin(t * 2.1) * 10;

      const delta = ((goal - curAngle + 540) % 360) - 180;
      velocity = (velocity + delta * 0.14) * 0.76;
      curAngle = (curAngle + velocity + 360) % 360;
      el.style.transform = `rotate(${curAngle.toFixed(2)}deg)`;
      rafId = requestAnimationFrame(step);
    })();
  }

  return { renderHtml, setTarget, ensureLoop };
})();
