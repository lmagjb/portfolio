/*
  Live background: small "data packets" travel along the dot grid and turn at
  intersections, like signals on a circuit board. Grid dots light up near the mouse.
  Cheap to run: about 30 frames a second, only the packets are redrawn, it stops in
  hidden tabs, and it is off for visitors who turn on "reduce motion".
*/
(function () {
  const canvas = document.getElementById("live-bg");
  if (!canvas) return;
  // With the system's "reduce motion" / Windows "animation effects off" setting, run slower instead of stopping
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ctx = canvas.getContext("2d");
  const GAP = 28;                       // must match the dot grid in style.css
  const COLOR = "39, 66, 232";          // cobalt
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let w = 0, h = 0, dpr = 1, packets = [];
  const mouse = { x: -9999, y: -9999 };

  const rand = (n) => Math.floor(Math.random() * n);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function spawn(p = {}) {
    p.x = rand(Math.ceil(w / GAP) + 1) * GAP;
    p.y = rand(Math.ceil(h / GAP) + 1) * GAP;
    [p.dx, p.dy] = DIRS[rand(4)];
    p.speed = (40 + Math.random() * 50) * (calm ? 0.5 : 1);  // pixels per second
    p.trail = [[p.x, p.y]];
    p.toNext = GAP;
    p.life = 4 + Math.random() * 6;     // seconds before it fades and respawns
    p.age = 0;
    return p;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(18, Math.max(6, Math.round((w * h) / 80000)));
    packets = Array.from({ length: count }, () => spawn());
  }

  function step(p, dt) {
    p.age += dt;
    let move = p.speed * dt;
    while (move > 0) {
      const d = Math.min(move, p.toNext);
      p.x += p.dx * d; p.y += p.dy * d; move -= d; p.toNext -= d;
      if (p.toNext <= 1e-6) {           // reached a grid intersection
        p.toNext = GAP;
        p.x = Math.round(p.x / GAP) * GAP; p.y = Math.round(p.y / GAP) * GAP;
        p.trail.push([p.x, p.y]);
        if (p.trail.length > 9) p.trail.shift();
        if (Math.random() < 0.3) {       // turn left or right sometimes
          [p.dx, p.dy] = Math.random() < 0.5 ? [-p.dy, p.dx] : [p.dy, -p.dx];
        }
      }
    }
    if (p.age > p.life || p.x < -GAP || p.y < -GAP || p.x > w + GAP || p.y > h + GAP) spawn(p);
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const p of packets) {
      const fade = Math.min(1, p.age / 0.6, (p.life - p.age) / 0.8);
      const pts = p.trail.concat([[p.x, p.y]]);
      ctx.lineWidth = 2;
      for (let i = 1; i < pts.length; i++) {
        ctx.strokeStyle = `rgba(${COLOR}, ${(0.5 * i / pts.length) * fade})`;
        ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${COLOR}, ${0.85 * fade})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // Light up grid dots around the mouse
    if (finePointer && mouse.x > -999) {
      const R = 130;
      const x0 = Math.ceil((mouse.x - R) / GAP) * GAP, y0 = Math.ceil((mouse.y - R) / GAP) * GAP;
      for (let x = x0; x <= mouse.x + R; x += GAP) {
        for (let y = y0; y <= mouse.y + R; y += GAP) {
          const d = Math.hypot(x - mouse.x, y - mouse.y);
          if (d > R) continue;
          const t = 1 - d / R;
          ctx.fillStyle = `rgba(${COLOR}, ${0.55 * t})`;
          ctx.beginPath(); ctx.arc(x, y, 1.2 + 1.6 * t, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  let last = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 32) return;          // about 30 frames a second
    const dt = Math.min(0.1, (t - (last || t)) / 1000);
    last = t;
    packets.forEach((p) => step(p, dt));
    draw();
  }

  resize();
  let resizeTimer;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });
  if (finePointer) {
    window.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); }
    else { last = 0; raf = requestAnimationFrame(frame); }
  });
  raf = requestAnimationFrame(frame);
})();
