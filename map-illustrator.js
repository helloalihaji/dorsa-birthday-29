/* Illustrated Vintage Christmas Treasure Map Engine (Zero-CDN Hand-Inked Rough Sketch Renderer) */
window.DorsaMapArt = (function () {
  "use strict";

  /* Built-in Rough.js-compatible hand-sketched ink + hachure pen (0ms load, 100% offline-safe) */
  function createSketchPen(ctx) {
    let seed = 1337;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const jit = (r) => (rnd() - 0.5) * 2 * (r || 1.2);

    function sketchLine(x1, y1, x2, y2, r) {
      const mx = (x1 + x2) / 2 + jit(r * 1.4);
      const my = (y1 + y2) / 2 + jit(r * 1.4);
      ctx.beginPath();
      ctx.moveTo(x1 + jit(r), y1 + jit(r));
      ctx.quadraticCurveTo(mx, my, x2 + jit(r), y2 + jit(r));
      ctx.stroke();
    }

    function drawPoly(pts, opts) {
      const o = opts || {};
      const r = o.roughness || 1.2;
      if (o.fill) {
        ctx.save();
        ctx.beginPath();
        pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
        ctx.closePath();
        ctx.fillStyle = o.fill;
        if (o.fillStyle === "hachure") {
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.clip();
          const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
          const minX = Math.min(...xs) - 20, maxX = Math.max(...xs) + 20;
          const minY = Math.min(...ys) - 20, maxY = Math.max(...ys) + 20;
          ctx.strokeStyle = "rgba(58,34,16,0.22)";
          ctx.lineWidth = o.fillWeight || 1;
          const gap = o.hachureGap || 4;
          for (let d = minX - (maxY - minY); d < maxX + (maxY - minY); d += gap) {
            sketchLine(d, minY, d + (maxY - minY) * 0.7, maxY, 0.6);
          }
        } else {
          ctx.fill();
        }
        ctx.restore();
      }
      if (o.stroke !== "none") {
        ctx.save();
        ctx.strokeStyle = o.stroke || "#422714";
        ctx.lineWidth = o.strokeWidth || 1.1;
        ctx.lineCap = "round";
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < pts.length; i++) {
            const a = pts[i], b = pts[(i + 1) % pts.length];
            sketchLine(a[0], a[1], b[0], b[1], r * (pass === 0 ? 0.8 : 1.1));
          }
        }
        ctx.restore();
      }
    }

    return {
      polygon: drawPoly,
      rectangle: (x, y, w, h, o) => drawPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o),
      ellipse: (cx, cy, w, h, o) => {
        const pts = [];
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          pts.push([cx + Math.cos(a) * (w / 2), cy + Math.sin(a) * (h / 2)]);
        }
        drawPoly(pts, o);
      },
      circle: (cx, cy, d, o) => {
        const pts = [];
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          pts.push([cx + Math.cos(a) * (d / 2), cy + Math.sin(a) * (d / 2)]);
        }
        drawPoly(pts, o);
      },
      path: (dStr, o) => {
        const coords = dStr.match(/-?\d+(\.\d+)?/g);
        if (!coords || coords.length < 4) return;
        ctx.save();
        ctx.strokeStyle = (o && o.stroke) || "#422714";
        ctx.lineWidth = (o && o.strokeWidth) || 1.2;
        ctx.lineCap = "round";
        for (let i = 0; i < coords.length - 2; i += 2) {
          sketchLine(Number(coords[i]), Number(coords[i + 1]), Number(coords[i + 2]), Number(coords[i + 3]), (o && o.roughness) || 1.3);
        }
        ctx.restore();
      },
    };
  }

  function drawPine(rc, ctx, x, y, s, decorated) {
    const g = "#2e5e3f";
    const ink = "#422714";
    // Trunk
    rc.rectangle(x - s * 0.14, y, s * 0.28, s * 0.35, { fill: "#6e4423", fillStyle: "solid", stroke: ink, strokeWidth: 1, roughness: 1.2 });
    // 3 snow-dusted evergreen tiers
    for (let i = 0; i < 3; i++) {
      const ty = y - i * s * 0.42;
      const w = s * (0.95 - i * 0.22);
      const h = s * 0.58;
      rc.polygon([[x, ty - h], [x - w, ty], [x + w, ty]], {
        fill: g, fillStyle: "hachure", hachureGap: 3.5, fillWeight: 1.4, stroke: ink, strokeWidth: 1.1, roughness: 1.4
      });
      // Snow cap on branches
      ctx.save();
      ctx.fillStyle = "rgba(255,250,240,0.85)";
      ctx.beginPath();
      ctx.moveTo(x, ty - h + 1);
      ctx.lineTo(x - w * 0.45, ty - h * 0.42);
      ctx.lineTo(x + w * 0.45, ty - h * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (decorated) {
      const dots = [[-0.3, -0.25, "#c92c2e"], [0.28, -0.35, "#f5c44d"], [-0.12, -0.78, "#f5c44d"], [0.18, -0.72, "#c92c2e"], [0, -1.48, "#ffd966"]];
      for (const [dx, dy, col] of dots) {
        ctx.beginPath();
        ctx.arc(x + dx * s, y + dy * s, dx === 0 ? s * 0.14 : s * 0.085, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      }
    }
  }

  function drawCottage(rc, ctx, x, y, s, tallChurch) {
    const ink = "#422714";
    const w = s * 1.15, h = s * (tallChurch ? 1.1 : 0.78);
    // Warm timber/gingerbread walls
    rc.rectangle(x - w / 2, y - h, w, h, {
      fill: tallChurch ? "#c86d44" : "#d99b62", fillStyle: "hachure", hachureGap: 4, stroke: ink, strokeWidth: 1.2, roughness: 1.2
    });
    // Snow-covered pitched roof
    rc.polygon([[x, y - h - s * (tallChurch ? 0.95 : 0.58)], [x - w * 0.64, y - h + 2], [x + w * 0.64, y - h + 2]], {
      fill: "#b82d2f", fillStyle: "solid", stroke: ink, strokeWidth: 1.3, roughness: 1.2
    });
    // Thick white snow ridge on roof
    ctx.save();
    ctx.strokeStyle = "#fff9ed";
    ctx.lineWidth = Math.max(2.5, s * 0.14);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.58, y - h);
    ctx.lineTo(x, y - h - s * (tallChurch ? 0.92 : 0.56));
    ctx.lineTo(x + w * 0.58, y - h);
    ctx.stroke();
    ctx.restore();

    // Glowing golden windows & arched door
    ctx.fillStyle = "#ffe082";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    const wins = tallChurch ? [[-0.24, -0.68], [0.24, -0.68], [0, -0.95]] : [[-0.26, -0.46], [0.26, -0.46]];
    for (const [wx, wy] of wins) {
      ctx.fillRect(x + wx * s - s * 0.1, y + wy * s, s * 0.2, s * 0.22);
      ctx.strokeRect(x + wx * s - s * 0.1, y + wy * s, s * 0.2, s * 0.22);
    }
    ctx.fillStyle = "#6e3819";
    ctx.fillRect(x - s * 0.11, y - s * 0.28, s * 0.22, s * 0.28);
    if (tallChurch) {
      // Golden steeple star/cross
      ctx.strokeStyle = "#f2be42";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y - h - s * 0.96);
      ctx.lineTo(x, y - h - s * 1.22);
      ctx.stroke();
    }
  }

  function drawSnowman(rc, ctx, x, y, s) {
    const ink = "#422714";
    rc.circle(x, y - s * 0.36, s * 0.72, { fill: "#fffaf0", fillStyle: "solid", stroke: ink, strokeWidth: 1.1, roughness: 1.1 });
    rc.circle(x, y - s * 0.92, s * 0.5, { fill: "#fffaf0", fillStyle: "solid", stroke: ink, strokeWidth: 1.1, roughness: 1.1 });
    // Crimson scarf
    ctx.fillStyle = "#c0292b";
    ctx.fillRect(x - s * 0.24, y - s * 0.72, s * 0.48, s * 0.11);
    ctx.fillRect(x + s * 0.12, y - s * 0.65, s * 0.11, s * 0.26);
    // Top hat
    rc.rectangle(x - s * 0.18, y - s * 1.44, s * 0.36, s * 0.28, { fill: "#382518", fillStyle: "solid", stroke: ink, strokeWidth: 1 });
    ctx.strokeStyle = ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - s * 0.28, y - s * 1.16); ctx.lineTo(x + s * 0.28, y - s * 1.16); ctx.stroke();
    // Carrot nose & eyes
    ctx.fillStyle = "#e07022";
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.93); ctx.lineTo(x + s * 0.2, y - s * 0.89); ctx.lineTo(x, y - s * 0.85); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(x - s * 0.08, y - s * 0.98, 1.3, 0, Math.PI * 2); ctx.arc(x + s * 0.08, y - s * 0.98, 1.3, 0, Math.PI * 2); ctx.fill();
  }

  function drawShip(rc, ctx, x, y, s) {
    const ink = "#3a2212";
    // Hull
    rc.polygon([[x - s * 0.72, y], [x + s * 0.72, y], [x + s * 0.48, y + s * 0.3], [x - s * 0.48, y + s * 0.3]], {
      fill: "#87532c", fillStyle: "solid", stroke: ink, strokeWidth: 1.1, roughness: 1.1
    });
    // Mast & billowing vintage sails
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 1.05); ctx.stroke();
    rc.polygon([[x - 1, y - s * 0.98], [x + s * 0.56, y - s * 0.42], [x - 1, y - s * 0.16]], {
      fill: "#fdf4e1", fillStyle: "solid", stroke: ink, strokeWidth: 1, roughness: 1.1
    });
    rc.polygon([[x - 2, y - s * 0.82], [x - s * 0.44, y - s * 0.34], [x - 2, y - s * 0.18]], {
      fill: "#f5e3be", fillStyle: "solid", stroke: ink, strokeWidth: 1, roughness: 1.1
    });
    // Water ripples
    ctx.strokeStyle = "rgba(255,250,238,0.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - s * 0.78, y + s * 0.34); ctx.quadraticCurveTo(x, y + s * 0.42, x + s * 0.78, y + s * 0.34); ctx.stroke();
  }

  function drawGiftAndHolly(rc, ctx, x, y, s) {
    const ink = "#422714";
    // Holly leaves
    rc.ellipse(x - s * 0.62, y + s * 0.12, s * 0.55, s * 0.25, { fill: "#2a633d", fillStyle: "solid", stroke: ink, strokeWidth: 1 });
    rc.ellipse(x - s * 0.45, y - s * 0.14, s * 0.48, s * 0.22, { fill: "#387c4e", fillStyle: "solid", stroke: ink, strokeWidth: 1 });
    // Gift box
    rc.rectangle(x - s * 0.42, y - s * 0.45, s * 0.84, s * 0.76, { fill: "#c42b2d", fillStyle: "hachure", hachureGap: 3.5, stroke: ink, strokeWidth: 1.3 });
    ctx.fillStyle = "#f4c54c";
    ctx.fillRect(x - s * 0.08, y - s * 0.45, s * 0.16, s * 0.76);
    ctx.fillRect(x - s * 0.42, y - s * 0.15, s * 0.84, s * 0.15);
    // Bow & holly berries
    rc.ellipse(x - s * 0.16, y - s * 0.55, s * 0.28, s * 0.18, { fill: "#f4c54c", fillStyle: "solid", stroke: ink, strokeWidth: 1 });
    rc.ellipse(x + s * 0.16, y - s * 0.55, s * 0.28, s * 0.18, { fill: "#f4c54c", fillStyle: "solid", stroke: ink, strokeWidth: 1 });
    ctx.fillStyle = "#c42b2d";
    ctx.beginPath(); ctx.arc(x - s * 0.48, y + s * 0.05, 3, 0, Math.PI * 2); ctx.arc(x - s * 0.38, y + s * 0.12, 3, 0, Math.PI * 2); ctx.fill();
  }

  function drawMapPin(ctx, x, y, r) {
    ctx.save();
    ctx.fillStyle = "#c42527";
    ctx.strokeStyle = "#4d1213";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y - r * 1.15, r, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff4df";
    ctx.beginPath();
    ctx.arc(x, y - r * 1.18, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGoldenStar(ctx, x, y, r) {
    ctx.save();
    ctx.shadowColor = "rgba(255, 212, 92, 0.9)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#ffd662";
    ctx.strokeStyle = "#8a5a18";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCornerCompass(rc, ctx, cx, cy, r) {
    const ink = "#4d2d16";
    rc.circle(cx, cy, r * 2.1, { stroke: ink, strokeWidth: 1.4, roughness: 1.1, fill: "rgba(248,236,208,0.88)", fillStyle: "solid" });
    rc.circle(cx, cy, r * 1.78, { stroke: "#8a5b32", strokeWidth: 0.9, roughness: 0.9 });
    const pts = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    pts.forEach(([dx, dy]) => {
      const px = -dy, py = dx;
      ctx.fillStyle = "#5b371d";
      ctx.beginPath(); ctx.moveTo(cx + dx * r * 0.85, cy + dy * r * 0.85); ctx.lineTo(cx + px * r * 0.18, cy + py * r * 0.18); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f9ecd0"; ctx.strokeStyle = ink; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(cx + dx * r * 0.85, cy + dy * r * 0.85); ctx.lineTo(cx - px * r * 0.18, cy - py * r * 0.18); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    ctx.fillStyle = ink; ctx.font = "700 11px 'Cormorant Garamond', Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("N", cx, cy - r * 1.12);
    ctx.fillText("S", cx, cy + r * 1.32);
    ctx.fillText("E", cx + r * 1.24, cy + 4);
    ctx.fillText("W", cx - r * 1.24, cy + 4);
  }

  function drawMountainRidge(rc, x, y, s) {
    const ink = "rgba(84, 52, 26, 0.55)";
    rc.path(`M${x - s} ${y} L${x - s * 0.25} ${y - s * 0.65} L${x + s * 0.15} ${y - s * 0.28} L${x + s * 0.62} ${y - s * 0.78} L${x + s * 1.3} ${y}`, {
      stroke: ink, strokeWidth: 1.2, roughness: 1.5
    });
  }

  function renderStaticMap(canvas) {
    if (!canvas) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rc = typeof window.rough !== "undefined" ? window.rough.canvas(canvas) : createSketchPen(ctx);
    const s = Math.max(14, Math.min(22, w * 0.044));

    // 1. Subtle hand-inked mountain ridges around map shoulders
    drawMountainRidge(rc, w * 0.14, h * 0.22, s * 1.4);
    drawMountainRidge(rc, w * 0.84, h * 0.21, s * 1.35);
    drawMountainRidge(rc, w * 0.12, h * 0.72, s * 1.3);
    drawMountainRidge(rc, w * 0.86, h * 0.68, s * 1.25);

    // 2. Crimson dashed Santa treasure route winding around the frame
    const routePts = [
      [w * 0.10, h * 0.27],
      [w * 0.22, h * 0.15],
      [w * 0.50, h * 0.12],
      [w * 0.82, h * 0.17],
      [w * 0.90, h * 0.44],
      [w * 0.87, h * 0.76],
      [w * 0.52, h * 0.89],
      [w * 0.18, h * 0.84],
      [w * 0.09, h * 0.54],
    ];
    ctx.save();
    ctx.strokeStyle = "rgba(164, 34, 38, 0.72)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(routePts[0][0], routePts[0][1]);
    for (let i = 1; i < routePts.length; i++) {
      const prev = routePts[i - 1], cur = routePts[i];
      ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + cur[0]) / 2, (prev[1] + cur[1]) / 2);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Hand-drawn storybook objects framing the edges (leaving center 100% clean for text!)
    // Top-left & mid-left coast
    drawCottage(rc, ctx, w * 0.11, h * 0.28, s * 1.15, false);
    drawPine(rc, ctx, w * 0.055, h * 0.27, s * 0.85, false);
    drawSnowman(rc, ctx, w * 0.075, h * 0.44, s * 0.95);
    drawShip(rc, ctx, w * 0.08, h * 0.62, s * 1.05);
    drawPine(rc, ctx, w * 0.10, h * 0.77, s * 1.15, true);

    // Top-right & mid-right coast
    drawCottage(rc, ctx, w * 0.88, h * 0.25, s * 1.2, true);
    drawPine(rc, ctx, w * 0.94, h * 0.28, s * 0.82, false);
    drawSnowman(rc, ctx, w * 0.915, h * 0.48, s * 0.92);
    drawShip(rc, ctx, w * 0.91, h * 0.65, s * 1.0);
    drawPine(rc, ctx, w * 0.84, h * 0.79, s * 0.9, false);

    // Bottom corners: classic Compass Rose (bottom-left) + Gift & Holly (bottom-right)
    drawCornerCompass(rc, ctx, Math.max(46, w * 0.12), h - Math.max(54, h * 0.075), Math.min(30, w * 0.068));
    drawGiftAndHolly(rc, ctx, w - Math.max(44, w * 0.11), h - Math.max(40, h * 0.06), s * 1.25);

    // 4. Glossy Red Map Pins & Glowing Golden Stars on route
    drawMapPin(ctx, w * 0.13, h * 0.27, 6.5);
    drawMapPin(ctx, w * 0.86, h * 0.26, 6.5);
    drawMapPin(ctx, w * 0.88, h * 0.75, 6.5);
    drawMapPin(ctx, w * 0.15, h * 0.78, 6.5);

    drawGoldenStar(ctx, w * 0.26, h * 0.145, 7.5);
    drawGoldenStar(ctx, w * 0.74, h * 0.155, 7.5);
    drawGoldenStar(ctx, w * 0.90, h * 0.54, 6.5);
    drawGoldenStar(ctx, w * 0.50, h * 0.91, 7.0);
    return true;
  }

  /* Live 60fps Animated Layer: Flying Santa Sleigh + Reindeer + Golden Fairy-Dust + 6-Point Snowflakes */
  function drawSnowflakeCrystal(ctx, x, y, r, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(255, 252, 244, ${alpha})`;
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.28, -r * 0.78);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.28, -r * 0.78);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSantaSleigh(ctx, x, y, scale, bob) {
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);

    // 3 Bounding Reindeer pulling rightwards
    const deerOffsets = [46, 74, 102];
    ctx.strokeStyle = "#f2c65a";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(106, -12);
    ctx.stroke();

    deerOffsets.forEach((dx, idx) => {
      const dy = Math.sin(bob * 0.4 + idx * 1.4) * 3 - 4;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = "#8a5228";
      ctx.strokeStyle = "#3f220e";
      ctx.lineWidth = 1;
      // Body & head
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.8, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(9, -6, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Antlers
      ctx.strokeStyle = "#4d2b12"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(9, -9); ctx.lineTo(11, -15); ctx.moveTo(10, -12); ctx.lineTo(14, -14); ctx.stroke();
      // Legs
      ctx.beginPath(); ctx.moveTo(-5, 3); ctx.lineTo(-9, 10); ctx.moveTo(5, 3); ctx.lineTo(9, 9); ctx.stroke();
      // Rudolph's tiny red nose on lead deer
      if (idx === 2) {
        ctx.fillStyle = "#e02d2f";
        ctx.beginPath(); ctx.arc(13, -6, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    // Golden curved sleigh runners
    ctx.strokeStyle = "#f3c550";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, 11);
    ctx.quadraticCurveTo(0, 14, 24, 9);
    ctx.quadraticCurveTo(30, 6, 28, 1);
    ctx.stroke();

    // Crimson Santa Sleigh body
    ctx.fillStyle = "#b82528";
    ctx.strokeStyle = "#4e1113";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-24, -6);
    ctx.quadraticCurveTo(-22, 9, -6, 9);
    ctx.lineTo(18, 8);
    ctx.quadraticCurveTo(25, 0, 18, -8);
    ctx.lineTo(6, -3);
    ctx.lineTo(-10, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Toy sack + Santa waving in red coat & white beard
    ctx.fillStyle = "#96612d";
    ctx.beginPath(); ctx.arc(-13, -11, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c92b2d";
    ctx.beginPath(); ctx.arc(2, -11, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffdfc4";
    ctx.beginPath(); ctx.arc(4, -18, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(5, -16, 3.6, 0, Math.PI); ctx.fill();
    // Santa hat
    ctx.fillStyle = "#c92b2d";
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(8, -20); ctx.lineTo(2, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(2, -27, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function init(staticCanvas, animCanvas) {
    renderStaticMap(staticCanvas);
    window.addEventListener("resize", () => renderStaticMap(staticCanvas));

    if (!animCanvas) return;
    const ctx = animCanvas.getContext("2d");
    let w = 0, h = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      animCanvas.width = Math.max(1, Math.floor(w * dpr));
      animCanvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const crystals = Array.from({ length: 16 }, () => ({
      x: Math.random() * (window.innerWidth || 400),
      y: Math.random() * (window.innerHeight || 800),
      r: 3.5 + Math.random() * 4.5,
      vy: 0.25 + Math.random() * 0.45,
      vx: -0.2 + Math.random() * 0.4,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.015,
      a: 0.35 + Math.random() * 0.45,
    }));

    const sparks = [];
    let sx = -140;
    const t0 = performance.now();

    (function loop() {
      if (document.visibilityState === "visible") {
        const t = (performance.now() - t0) * 0.001;
        ctx.clearRect(0, 0, w, h);

        // Gently gliding Santa sleigh across upper sky
        sx += 0.48;
        if (sx > w + 160) sx = -150;
        const sy = Math.max(54, h * 0.088) + Math.sin(sx * 0.012) * 10;

        // Spawn golden fairy-dust sparks behind sleigh
        if (Math.random() < 0.72) {
          sparks.push({
            x: sx - 24 + (Math.random() - 0.5) * 10,
            y: sy + 6 + (Math.random() - 0.5) * 10,
            vx: -0.4 - Math.random() * 0.6,
            vy: (Math.random() - 0.5) * 0.45,
            r: 1.2 + Math.random() * 2.2,
            life: 45 + Math.random() * 35,
            maxLife: 80,
          });
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.x += p.vx; p.y += p.vy; p.life--;
          if (p.life <= 0) { sparks.splice(i, 1); continue; }
          const a = Math.min(1, p.life / p.maxLife);
          ctx.fillStyle = `rgba(255, 222, 118, ${a * 0.9})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2); ctx.fill();
        }

        drawSantaSleigh(ctx, sx, sy, Math.min(0.88, Math.max(0.62, w / 520)), Math.sin(t * 2.8) * 3.5);

        // Crystalline snowflakes drifting gently
        for (const f of crystals) {
          f.y += f.vy; f.x += f.vx + Math.sin(t + f.r) * 0.2; f.rot += f.vrot;
          if (f.y > h + 12) { f.y = -12; f.x = Math.random() * w; }
          if (f.x > w + 12) f.x = -12; if (f.x < -12) f.x = w + 12;
          drawSnowflakeCrystal(ctx, f.x, f.y, f.r, f.rot, f.a);
        }
      }
      requestAnimationFrame(loop);
    })();
  }

  return { init };
})();
