/* Real-Time WebGL GLSL Shaders: Candlelit Ancient Treasure Map + Volumetric Candle Flame */
window.DorsaWebGL = (function () {
  "use strict";

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  /* Shader 1: Candlelit Antique Treasure Map (Parchment fBm + Compass Rose + Rhumb Lines + Lantern Heat + Embers) */
  const MAP_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec2 uTouch;
    uniform float uHeat; // 0=neutral, 1=cold, 2=mild, 3=warm, 4=hot

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 2.03;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

      // Aged vellum / parchment multi-scale grain
      float grain = fbm(p * 4.5 + vec2(1.7, 3.1));
      float fine = fbm(p * 18.0 - vec2(4.2, 2.3));
      float stain = fbm(p * 1.9 + vec2(8.1, -2.4));

      // Subtle antique cartographic grid & rhumb lines radiating from off-center rose
      vec2 rosePos = vec2(-0.18 * aspect, -0.26);
      vec2 rp = p - rosePos;
      float rDist = length(rp);
      float rAng = atan(rp.y, rp.x);

      float circles = smoothstep(0.004, 0.0, abs(fract(rDist * 4.2) - 0.5) - 0.492) * smoothstep(0.95, 0.08, rDist);
      float rays = smoothstep(0.012, 0.0, abs(sin(rAng * 8.0))) * smoothstep(0.06, 0.22, rDist) * smoothstep(0.95, 0.15, rDist);
      float latLon = smoothstep(0.0025, 0.0, abs(fract(p.x * 3.2) - 0.5) - 0.495)
                   + smoothstep(0.0025, 0.0, abs(fract(p.y * 3.2) - 0.5) - 0.495);
      float mapInk = clamp(circles * 0.45 + rays * 0.28 + latLon * 0.16, 0.0, 1.0);

      // Breathing candlelight + touch lantern glow
      float flicker = 0.94 + 0.04 * sin(uTime * 3.7) + 0.025 * sin(uTime * 7.3 + 1.4);
      vec2 lanternPos = mix(vec2(0.0, 0.14), (uTouch - 0.5) * vec2(aspect, 1.0), 0.32);
      float lDist = length(p - lanternPos);
      float lantern = exp(-lDist * 2.15) * flicker;

      // Base smoked antique parchment palette (warm, luxury, night-friendly)
      vec3 deepUmber = vec3(0.065, 0.043, 0.026);
      vec3 agedVellum = vec3(0.21, 0.145, 0.082);
      vec3 goldGlow = vec3(0.86, 0.64, 0.31);

      // Dynamic proximity heat tinting
      if (uHeat > 0.5 && uHeat < 1.5) {
        // Cold: moonlit indigo ink
        agedVellum = mix(agedVellum, vec3(0.09, 0.15, 0.22), 0.52);
        goldGlow = mix(goldGlow, vec3(0.55, 0.72, 0.92), 0.35);
      } else if (uHeat >= 1.5 && uHeat < 2.5) {
        // Mild: antique teal-gold
        agedVellum = mix(agedVellum, vec3(0.11, 0.18, 0.14), 0.42);
      } else if (uHeat >= 2.5 && uHeat < 3.5) {
        // Warm: rich amber firelight
        agedVellum = mix(agedVellum, vec3(0.29, 0.19, 0.08), 0.55);
      } else if (uHeat >= 3.5) {
        // Hot: glowing crimson-gold ember
        agedVellum = mix(agedVellum, vec3(0.32, 0.11, 0.11), 0.62);
        goldGlow = mix(goldGlow, vec3(0.98, 0.52, 0.36), 0.45);
      }

      vec3 col = mix(deepUmber, agedVellum, grain * 0.68 + fine * 0.22);
      col *= (0.82 + 0.32 * stain);

      // Etched gold cartographic ink lines lit by lantern
      col += goldGlow * mapInk * (0.14 + 0.32 * lantern);

      // Warm candlelit center pool + burnt-parchment vignette edges
      col += goldGlow * lantern * 0.24;
      float edge = smoothstep(1.08, 0.22, length(p * vec2(0.85, 0.95)));
      col *= (0.34 + 0.72 * edge);

      // Subtle drifting golden embers / dust motes
      float embers = 0.0;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        vec2 ep = vec2(
          fract(sin(fi * 41.3) * 432.1 + sin(uTime * 0.18 + fi) * 0.08) - 0.5,
          fract(fi * 0.19 + uTime * (0.032 + fi * 0.006)) - 0.5
        ) * vec2(aspect, 1.0);
        float d = length(p - ep);
        embers += smoothstep(0.018, 0.0, d) * (0.45 + 0.55 * sin(uTime * 2.5 + fi * 2.1));
      }
      col += vec3(1.0, 0.84, 0.52) * embers * 0.55;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* Shader 2: Volumetric Real-Time WebGL Candle Flame for the Birthday Finale */
  const CANDLE_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.05;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

      // Gentle sway & rising heat turbulence
      float t = uTime;
      float sway = (sin(t * 2.6) * 0.018 + sin(t * 6.1) * 0.008) * smoothstep(0.32, 0.92, p.y);
      float turb = (fbm(vec2(p.x * 5.0, p.y * 4.5 - t * 3.4)) - 0.5) * 0.095 * smoothstep(0.32, 0.92, p.y);

      // Flame local coords centered at wick top (y = 0.36)
      vec2 fp = vec2(p.x - sway - turb, (p.y - 0.36) / 0.54);
      float fy = fp.y;

      // Teardrop envelope: fuller belly at bottom, tapering flame tip at top
      float width = 0.155 * sin(clamp(fy, 0.0, 1.0) * 3.14159) * mix(1.25, 0.32, clamp(fy, 0.0, 1.0));
      float dFlame = length(vec2(fp.x / max(width, 0.001), (fy - 0.48) * 1.95));
      float flameMask = smoothstep(1.08, 0.18, dFlame) * step(0.0, fy) * step(fy, 1.06);

      // Inner incandescent core
      float dCore = length(vec2(fp.x / max(width * 0.52, 0.001), (fy - 0.32) * 2.7));
      float coreMask = smoothstep(0.95, 0.05, dCore) * step(0.0, fy);

      // Blue oxygen-rich wick base
      float dBlue = length(vec2(fp.x / max(width * 0.65, 0.001), (fy - 0.12) * 5.5));
      float blueMask = smoothstep(1.0, 0.15, dBlue) * smoothstep(0.28, 0.04, fy) * step(0.0, fy);

      // Breathing warm atmospheric halo
      float pulse = 0.92 + 0.06 * sin(t * 4.2) + 0.03 * sin(t * 9.7);
      float halo = exp(-length((p - vec2(sway * 0.5, 0.56)) * vec2(1.4, 1.2)) * 3.6) * pulse;
      float wideHalo = exp(-length((p - vec2(0.0, 0.52)) * vec2(1.1, 1.0)) * 2.1) * pulse;

      // Ivory wax pillar + glowing subsurface top + wick
      float waxX = smoothstep(0.105, 0.095, abs(p.x));
      float waxY = step(p.y, 0.325) * step(0.02, p.y);
      float waxMask = waxX * waxY;
      float waxShade = 0.58 + 0.42 * cos(clamp(p.x / 0.1, -1.0, 1.0) * 1.45);
      float waxTopGlow = smoothstep(0.18, 0.325, p.y) * pulse;
      vec3 waxCol = mix(vec3(0.58, 0.47, 0.34), vec3(0.98, 0.87, 0.68), waxShade);
      waxCol += vec3(1.0, 0.62, 0.22) * waxTopGlow * 0.55;

      float wickMask = smoothstep(0.009, 0.004, abs(p.x)) * step(0.32, p.y) * step(p.y, 0.385);
      vec3 wickCol = mix(vec3(0.08, 0.05, 0.03), vec3(1.0, 0.45, 0.12), smoothstep(0.34, 0.385, p.y));

      // Combine lighting & colors with premultiplied alpha transparency
      vec3 outerCol = mix(vec3(0.92, 0.25, 0.04), vec3(1.0, 0.68, 0.18), smoothstep(0.85, 0.15, fy));
      vec3 flameCol = outerCol * flameMask;
      flameCol = mix(flameCol, vec3(1.0, 0.97, 0.84), coreMask * 0.94);
      flameCol = mix(flameCol, vec3(0.24, 0.52, 1.0), blueMask * 0.72);

      vec3 col = vec3(1.0, 0.56, 0.16) * wideHalo * 0.34
               + vec3(1.0, 0.78, 0.36) * halo * 0.45
               + waxCol * waxMask
               + wickCol * wickMask
               + flameCol;

      float alpha = clamp(wideHalo * 0.42 + halo * 0.55 + waxMask + wickMask + flameMask, 0.0, 1.0);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function createProgram(gl, fragSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return prog;
  }

  function initMapShader(canvas) {
    if (!canvas) return false;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return false;
    const prog = createProgram(gl, MAP_FRAG_SRC);
    if (!prog) return false;
    gl.useProgram(prog);

    const uTime = gl.getUniformLocation(prog, "uTime");
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTouch = gl.getUniformLocation(prog, "uTouch");
    const uHeat = gl.getUniformLocation(prog, "uHeat");

    let tx = 0.5, ty = 0.62, curTx = 0.5, curTy = 0.62;
    const onMove = (e) => {
      const pt = e.touches ? e.touches[0] : e;
      if (!pt) return;
      tx = pt.clientX / Math.max(window.innerWidth, 1);
      ty = 1.0 - pt.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    const t0 = performance.now();
    let curHeat = 0.0;
    const heatMap = { cold: 1.0, mild: 2.0, warm: 3.0, hot: 4.0 };

    (function loop() {
      if (document.visibilityState === "visible") {
        const targetHeat = heatMap[document.body.dataset.heat] || 0.0;
        curHeat += (targetHeat - curHeat) * 0.06;
        curTx += (tx - curTx) * 0.06;
        curTy += (ty - curTy) * 0.06;
        gl.uniform1f(uTime, (performance.now() - t0) * 0.001);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform2f(uTouch, curTx, curTy);
        gl.uniform1f(uHeat, curHeat);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      requestAnimationFrame(loop);
    })();
    return true;
  }

  let candleRaf = null;
  function unmountCandleShader() {
    if (candleRaf) { cancelAnimationFrame(candleRaf); candleRaf = null; }
  }

  function mountCandleShader(canvas) {
    unmountCandleShader();
    if (!canvas) return false;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: true });
    if (!gl) return false;
    const prog = createProgram(gl, CANDLE_FRAG_SRC);
    if (!prog) return false;
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const uTime = gl.getUniformLocation(prog, "uTime");
    const uRes = gl.getUniformLocation(prog, "uRes");
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor((rect.width || 220) * dpr));
    canvas.height = Math.max(1, Math.floor((rect.height || 240) * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);

    const t0 = performance.now();
    (function tick() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, (performance.now() - t0) * 0.001);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      candleRaf = requestAnimationFrame(tick);
    })();
    return true;
  }

  return { initMapShader, mountCandleShader, unmountCandleShader };
})();
