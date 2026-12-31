(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  const VS = `#version 300 es
  layout(location = 0) in vec2 aPos;
  out vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  // Calibrated anti-washout Bloom: ONLY sample uEmissive with soft-knee compression (DESIGN.md 3.2)
  const FS_EXTRACT = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uEmissive;
  out vec4 fragColor;
  void main() {
    vec3 em = texture(uEmissive, vUv).rgb;
    vec3 e = em * 0.78;
    float maxC = max(e.r, max(e.g, e.b));
    vec3 bright = e / (1.0 + maxC * 0.45);
    fragColor = vec4(bright, 1.0);
  }`;

  const FS_BLUR = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  out vec4 fragColor;
  void main() {
    vec3 sum = texture(uTex, vUv).rgb * 0.227027;
    sum += texture(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
    sum += texture(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
    sum += texture(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
    sum += texture(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
    fragColor = vec4(sum, 1.0);
  }`;

  const FS_COMPOSITE = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uScene;
  uniform sampler2D uEmissive;
  uniform sampler2D uBloomTight;
  uniform sampler2D uBloomWide;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uChroma;
  uniform float uFlash;
  uniform vec4 uFlashColor;
  uniform vec4 uShadowGrade;
  uniform vec4 uHighGrade;
  uniform vec4 uHeatPoints[2];   // uvX, uvY, radius, strength
  uniform vec4 uWaterZones[2];   // uvX0, uvY0, uvX1, uvY1 (GL bottom-up UV)
  uniform vec4 uWaves[4];        // uvX, uvY, radius, strength
  out vec4 fragColor;

  vec3 aces(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uRes.x / max(1.0, uRes.y);
    float ringHighlight = 0.0;

    // 1. 2.5D elliptical shockwave refraction
    for (int i = 0; i < 4; i++) {
      vec4 w = uWaves[i];
      if (w.w <= 0.0005) continue;
      vec2 diff = uv - w.xy;
      vec2 pDiff = vec2(diff.x * aspect, diff.y * 1.82);
      float d = length(pDiff);
      float delta = d - w.z;
      float band = exp(-(delta * delta) / 0.0020);
      float wave = sin(delta * 46.0) * band * w.w;
      vec2 dir = d > 0.0001 ? normalize(diff) : vec2(0.0);
      uv += dir * wave;
      ringHighlight += band * w.w * 2.1;
    }

    // 2. Campfire / Alchemy furnace heat-haze distortion
    for (int i = 0; i < 2; i++) {
      vec4 hp = uHeatPoints[i];
      if (hp.w <= 0.001) continue;
      vec2 hDiff = uv - hp.xy;
      float hDist = length(vec2(hDiff.x * aspect, (hDiff.y - 0.06) * 1.35));
      float hMask = smoothstep(hp.z, 0.0, hDist) * smoothstep(-0.02, 0.04, hDiff.y);
      uv.x += sin(uv.y * 92.0 - uTime * 9.5) * 0.0025 * hMask * hp.w;
      uv.y += cos(uv.x * 78.0 - uTime * 7.2) * 0.0012 * hMask * hp.w;
    }

    // 3. Localized creek/spring UV ripple shimmer
    for (int i = 0; i < 2; i++) {
      vec4 wz = uWaterZones[i];
      if (wz.z <= wz.x || wz.w <= wz.y) continue;
      float inside =
        smoothstep(wz.x - 0.02, wz.x + 0.02, uv.x) *
        smoothstep(wz.z + 0.02, wz.z - 0.02, uv.x) *
        smoothstep(wz.y - 0.02, wz.y + 0.02, uv.y) *
        smoothstep(wz.w + 0.02, wz.w - 0.02, uv.y);
      if (inside > 0.001) {
        uv.x += sin(uv.y * 118.0 + uTime * 3.8 + float(i)) * 0.00085 * inside;
        uv.y += cos(uv.x * 96.0 + uTime * 2.9) * 0.00045 * inside;
      }
    }

    uv = clamp(uv, 0.0, 1.0);

    // 4. Radial chromatic aberration
    vec2 fromCenter = uv - 0.5;
    float ca = (0.0005 + uChroma * 0.0068) * length(fromCenter) * 1.55;
    vec2 caVec = normalize(fromCenter + vec2(1e-5)) * ca;

    vec3 sc;
    sc.r = texture(uScene, clamp(uv + caVec, 0.0, 1.0)).r;
    sc.g = texture(uScene, uv).g;
    sc.b = texture(uScene, clamp(uv - caVec, 0.0, 1.0)).b;

    vec3 em = texture(uEmissive, uv).rgb;
    vec3 bTight = texture(uBloomTight, uv).rgb;
    vec3 bWide = texture(uBloomWide, uv).rgb;

    // Conservative calibrated combine (DESIGN.md 3.2: prevents washed-out whites)
    vec3 col = sc + em * 0.10 + bTight * 0.42 + bWide * 0.24;
    col += vec3(0.95, 0.90, 0.72) * ringHighlight;
    col += uFlashColor.rgb * uFlash * 0.34;

    col = aces(col * 1.02);
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col *= mix(uShadowGrade.rgb, uHighGrade.rgb, smoothstep(0.18, 0.78, lum));
    col = mix(vec3(lum), col, 1.08);

    float vig = smoothstep(0.98, 0.36, length(fromCenter * vec2(1.06, 1.15)));
    col *= mix(0.80, 1.0, vig);

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error('WebGL2 shader compile failed: ' + (gl.getShaderInfoLog ? gl.getShaderInfoLog(s) : 'unknown'));
    }
    return s;
  }

  function makeProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('WebGL2 program link failed: ' + (gl.getProgramInfoLog ? gl.getProgramInfoLog(p) : 'unknown'));
    }
    return p;
  }

  function createTex(gl, w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w && h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    return t;
  }

  function createFbo(gl, w, h) {
    const tex = createTex(gl, w, h);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fbo, tex, w, h };
  }

  function createWebGL2Post(canvas) {
    const api = {
      available: false,
      fallbackReason: '',
      render: () => false,
      destroy: () => {},
    };

    if (!canvas || typeof canvas.getContext !== 'function') {
      api.fallbackReason = 'no-canvas';
      return api;
    }

    let gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      });
    } catch (_) {
      gl = null;
    }

    if (!gl) {
      api.fallbackReason = 'no-webgl2';
      return api;
    }

    let progExtract;
    let progBlur;
    let progComp;
    let vao;
    let buf;
    let sceneTex;
    let emissiveTex;
    let halfA = null;
    let halfB = null;
    let quartA = null;
    let quartB = null;
    let resourcesReady = false;

    const u = {};

    try {
      progExtract = makeProgram(gl, VS, FS_EXTRACT);
      progBlur = makeProgram(gl, VS, FS_BLUR);
      progComp = makeProgram(gl, VS, FS_COMPOSITE);

      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      u.exEmissive = gl.getUniformLocation(progExtract, 'uEmissive');
      u.blTex = gl.getUniformLocation(progBlur, 'uTex');
      u.blDir = gl.getUniformLocation(progBlur, 'uDir');
      u.cpScene = gl.getUniformLocation(progComp, 'uScene');
      u.cpEmissive = gl.getUniformLocation(progComp, 'uEmissive');
      u.cpTight = gl.getUniformLocation(progComp, 'uBloomTight');
      u.cpWide = gl.getUniformLocation(progComp, 'uBloomWide');
      u.cpRes = gl.getUniformLocation(progComp, 'uRes');
      u.cpTime = gl.getUniformLocation(progComp, 'uTime');
      u.cpChroma = gl.getUniformLocation(progComp, 'uChroma');
      u.cpFlash = gl.getUniformLocation(progComp, 'uFlash');
      u.cpFlashColor = gl.getUniformLocation(progComp, 'uFlashColor');
      u.cpShadowGrade = gl.getUniformLocation(progComp, 'uShadowGrade');
      u.cpHighGrade = gl.getUniformLocation(progComp, 'uHighGrade');
      u.cpHeat = gl.getUniformLocation(progComp, 'uHeatPoints');
      u.cpWater = gl.getUniformLocation(progComp, 'uWaterZones');
      u.cpWaves = gl.getUniformLocation(progComp, 'uWaves');
    } catch (err) {
      api.available = false;
      api.fallbackReason = 'shader-init-failed';
      return api;
    }

    const onLost = (ev) => {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      api.available = false;
      api.fallbackReason = 'context-lost';
    };
    if (typeof canvas.addEventListener === 'function') {
      canvas.addEventListener('webglcontextlost', onLost, false);
    }

    function ensureFramebuffers() {
      if (resourcesReady) return;
      sceneTex = createTex(gl, 0, 0);
      emissiveTex = createTex(gl, 0, 0);
      // Fixed internal bloom pyramid matching DESIGN.md 3.2 (640x360 & 320x180)
      halfA = createFbo(gl, 640, 360);
      halfB = createFbo(gl, 640, 360);
      quartA = createFbo(gl, 320, 180);
      quartB = createFbo(gl, 320, 180);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      resourcesReady = true;
    }

    function drawQuad() {
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    const waveArr = new Float32Array(16);
    const heatArr = new Float32Array(8);
    const waterArr = new Float32Array(8);
    const flashColArr = new Float32Array([0.85, 0.93, 1.0, 1.0]);
    const shadowArr = new Float32Array([0.93, 0.95, 1.05, 1.0]);
    const highArr = new Float32Array([1.05, 1.01, 0.94, 1.0]);

    api.available = true;

    api.render = function (frameData) {
      if (!api.available || !frameData || !frameData.sceneCanvas || !frameData.emissiveCanvas) {
        return false;
      }
      try {
        ensureFramebuffers();

        const W = canvas.width || 1280;
        const H = canvas.height || 720;

        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sceneTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frameData.sceneCanvas);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, emissiveTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frameData.emissiveCanvas);

        // Pass 1: Extract emissive-only soft-knee highlights -> halfA (640x360)
        gl.bindFramebuffer(gl.FRAMEBUFFER, halfA.fbo);
        gl.viewport(0, 0, halfA.w, halfA.h);
        gl.useProgram(progExtract);
        gl.uniform1i(u.exEmissive, 1);
        drawQuad();

        // Pass 2: Tight 1-round separable blur (640x360)
        gl.useProgram(progBlur);
        gl.uniform1i(u.blTex, 0);
        gl.activeTexture(gl.TEXTURE0);

        gl.bindFramebuffer(gl.FRAMEBUFFER, halfB.fbo);
        gl.bindTexture(gl.TEXTURE_2D, halfA.tex);
        gl.uniform2f(u.blDir, 1.4 / halfA.w, 0.0);
        drawQuad();

        gl.bindFramebuffer(gl.FRAMEBUFFER, halfA.fbo);
        gl.bindTexture(gl.TEXTURE_2D, halfB.tex);
        gl.uniform2f(u.blDir, 0.0, 1.4 / halfA.h);
        drawQuad();

        // Pass 3: Wide 1-round separable blur (320x180)
        gl.viewport(0, 0, quartA.w, quartA.h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, quartB.fbo);
        gl.bindTexture(gl.TEXTURE_2D, halfA.tex);
        gl.uniform2f(u.blDir, 2.0 / quartA.w, 0.0);
        drawQuad();

        gl.bindFramebuffer(gl.FRAMEBUFFER, quartA.fbo);
        gl.bindTexture(gl.TEXTURE_2D, quartB.tex);
        gl.uniform2f(u.blDir, 0.0, 2.0 / quartA.h);
        drawQuad();

        // Pass 4: Final composite to default framebuffer
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, W, H);
        gl.useProgram(progComp);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sceneTex);
        gl.uniform1i(u.cpScene, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, emissiveTex);
        gl.uniform1i(u.cpEmissive, 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, halfA.tex);
        gl.uniform1i(u.cpTight, 2);

        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, quartA.tex);
        gl.uniform1i(u.cpWide, 3);

        gl.uniform2f(u.cpRes, W, H);
        gl.uniform1f(u.cpTime, frameData.time || 0);
        gl.uniform1f(u.cpChroma, frameData.chroma || 0);
        gl.uniform1f(u.cpFlash, frameData.flash || 0);

        const fc = frameData.flashColor || [0.85, 0.93, 1.0];
        flashColArr[0] = fc[0]; flashColArr[1] = fc[1]; flashColArr[2] = fc[2]; flashColArr[3] = 1.0;
        gl.uniform4fv(u.cpFlashColor, flashColArr);

        const sg = frameData.shadowGrade || [0.93, 0.95, 1.05];
        shadowArr[0] = sg[0]; shadowArr[1] = sg[1]; shadowArr[2] = sg[2]; shadowArr[3] = 1.0;
        gl.uniform4fv(u.cpShadowGrade, shadowArr);

        const hg = frameData.highGrade || [1.05, 1.01, 0.94];
        highArr[0] = hg[0]; highArr[1] = hg[1]; highArr[2] = hg[2]; highArr[3] = 1.0;
        gl.uniform4fv(u.cpHighGrade, highArr);

        heatArr.fill(0);
        const hps = frameData.heatPoints || [];
        for (let i = 0; i < Math.min(2, hps.length); i++) {
          heatArr[i * 4 + 0] = hps[i].x;
          heatArr[i * 4 + 1] = hps[i].y;
          heatArr[i * 4 + 2] = hps[i].radius || 0.14;
          heatArr[i * 4 + 3] = hps[i].strength == null ? 1.0 : hps[i].strength;
        }
        gl.uniform4fv(u.cpHeat, heatArr);

        waterArr.fill(0);
        const wzs = frameData.waterZones || [];
        for (let i = 0; i < Math.min(2, wzs.length); i++) {
          waterArr[i * 4 + 0] = wzs[i].x0;
          waterArr[i * 4 + 1] = wzs[i].y0;
          waterArr[i * 4 + 2] = wzs[i].x1;
          waterArr[i * 4 + 3] = wzs[i].y1;
        }
        gl.uniform4fv(u.cpWater, waterArr);

        waveArr.fill(0);
        const ws = frameData.waves || [];
        for (let i = 0; i < Math.min(4, ws.length); i++) {
          waveArr[i * 4 + 0] = ws[i].x;
          waveArr[i * 4 + 1] = ws[i].y;
          waveArr[i * 4 + 2] = ws[i].radius;
          waveArr[i * 4 + 3] = ws[i].strength;
        }
        gl.uniform4fv(u.cpWaves, waveArr);

        drawQuad();
        return true;
      } catch (err) {
        api.available = false;
        const msg = String((err && err.message) || err || '');
        api.fallbackReason = msg.indexOf('SecurityError') >= 0 || msg.indexOf('tainted') >= 0 ? 'security-error' : 'webgl-error';
        return false;
      }
    };

    api.destroy = function () {
      api.available = false;
    };

    return api;
  }

  XX.createWebGL2Post = createWebGL2Post;
})(typeof window !== 'undefined' ? window : globalThis);
