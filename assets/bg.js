/*
  Live background.
  Draws moving contour lines (like a topographic map of a changing data field) over soft blue
  color, on the graphics card with WebGL. The mouse raises a "hill" in the field, so the lines
  bend around the pointer.

  Kept light on purpose:
  - draws at a reduced resolution (at most about 0.9 megapixels) and lets the browser scale it up
  - about 30 frames a second, and stops completely when the tab is hidden
  - with the system's "reduce motion" setting it moves at a third of the speed
  If WebGL isn't available, the CSS color fields in style.css ("Live background") show instead.
*/
(function () {
  const canvas = document.getElementById("live-gl");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return;                                   // CSS fallback stays visible
  const deriv = gl.getExtension("OES_standard_derivatives");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const vert = `
    attribute vec2 p;
    void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

  const frag = `
    ${deriv ? "#extension GL_OES_standard_derivatives : enable" : ""}
    precision mediump float;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec3 uMouse;          // x, y in canvas pixels, z = strength 0..1
    uniform float uScroll;        // page scroll in screen heights

    const vec3 PAPER  = vec3(0.933, 0.945, 0.961);  // #eef1f5
    const vec3 SKY    = vec3(0.780, 0.855, 1.000);
    const vec3 COBALT = vec3(0.153, 0.259, 0.910);  // #2742e8
    const vec3 SUN    = vec3(1.000, 0.902, 0.700);

    // 2D simplex noise (Ashima Arts / Stefan Gustavson, MIT license)
    vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
    float snoise(vec2 v) {
      const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
      vec2 i = floor(v + dot(v, C.yy));
      vec2 x0 = v - i + dot(i, C.xx);
      vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec4 x12 = x0.xyxy + C.xxzz;
      x12.xy -= i1;
      i = mod(i, 289.0);
      vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
      vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
      m = m * m; m = m * m;
      vec3 x = 2.0 * fract(p * C.www) - 1.0;
      vec3 h = abs(x) - 0.5;
      vec3 ox = floor(x + 0.5);
      vec3 a0 = x - ox;
      m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
      vec3 g;
      g.x = a0.x * x0.x + h.x * x0.y;
      g.yz = a0.yz * x12.xz + h.yz * x12.yw;
      return 130.0 * dot(m, g);
    }

    void main() {
      vec2 px = gl_FragCoord.xy;
      float s = min(uRes.x, uRes.y);
      vec2 uv = px / s;
      float t = uTime;

      // the field: two layers of slowly flowing noise
      vec2 q = uv * 1.6 + vec2(0.0, uScroll * 0.15);
      float n = 0.62 * snoise(q + vec2(t * 0.05, -t * 0.035))
              + 0.38 * snoise(q * 2.1 + vec2(-t * 0.04, t * 0.06) + 7.3);
      n = n * 0.5 + 0.5;

      // the mouse raises a hill
      vec2 md = (px - uMouse.xy) / s;
      float hill = exp(-dot(md, md) * 14.0) * uMouse.z;
      float h = n + hill * 0.35;

      // soft color: sky in the valleys, a warm hint on the peaks
      vec3 col = PAPER;
      col = mix(col, SKY, smoothstep(0.25, 0.85, 1.0 - h) * 0.55);
      col = mix(col, SUN, smoothstep(0.72, 0.98, h) * 0.35);

      // contour lines, every 5th one stronger (like index lines on a map)
      float k = h * 16.0;
      float f = fract(k);
      float d = min(f, 1.0 - f);
      ${deriv ? "float w = fwidth(k) * 1.1;" : "float w = 0.06;"}
      float line = 1.0 - smoothstep(0.0, w, d);
      float major = step(4.5, mod(floor(k + 0.5), 5.0));
      float a = line * mix(0.13, 0.30, major);
      a += line * hill * 0.5;                         // lines near the mouse glow
      col = mix(col, COBALT, a);

      // calmer edges
      vec2 c = px / uRes - 0.5;
      col = mix(col, PAPER, smoothstep(0.35, 0.9, length(c * vec2(1.0, 1.3))) * 0.35);

      gl_FragColor = vec4(col, 1.0);
    }`;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("Background shader failed:", gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }
  const vs = compile(gl.VERTEX_SHADER, vert), fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, "uRes");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uMouse = gl.getUniformLocation(prog, "uMouse");
  const uScroll = gl.getUniformLocation(prog, "uScroll");

  // Working resolution: at most ~0.9 megapixels, never above the screen's own
  let scale = 1;
  function resize() {
    const cssW = window.innerWidth, cssH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    scale = Math.min(dpr, Math.sqrt(900000 / (cssW * cssH)));
    canvas.width = Math.max(1, Math.round(cssW * scale));
    canvas.height = Math.max(1, Math.round(cssH * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
  }
  resize();
  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 120); });

  // Mouse, smoothed so the hill glides
  const target = { x: -1e4, y: -1e4, on: 0 }, m = { x: -1e4, y: -1e4, z: 0 };
  if (finePointer) {
    addEventListener("pointermove", (e) => { target.x = e.clientX; target.y = e.clientY; target.on = 1; }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { target.on = 0; });
  }

  document.documentElement.classList.add("gl-bg");  // hides the CSS fallback
  const speed = calm ? 0.33 : 1;
  let time = Math.random() * 100, last = 0, raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return;                     // ~30 fps
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    time += dt * speed;
    if (m.x < -1e3 && target.on) { m.x = target.x; m.y = target.y; }
    m.x += (target.x - m.x) * 0.15; m.y += (target.y - m.y) * 0.15;
    m.z += (target.on - m.z) * 0.08;
    gl.uniform1f(uTime, time);
    gl.uniform3f(uMouse, m.x * scale, (window.innerHeight - m.y) * scale, m.z);
    gl.uniform1f(uScroll, window.scrollY / window.innerHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); cancelAnimationFrame(raf);
    document.documentElement.classList.remove("gl-bg");
  });
  raf = requestAnimationFrame(frame);
})();
