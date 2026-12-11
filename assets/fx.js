/*
  Motion and interaction effects. Loaded after site.js on every page.
  Everything animates transform/opacity only and runs from one requestAnimationFrame loop,
  which stops when the tab is hidden. Visitors with "reduce motion" turned on get none of it.
*/
(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const R = window.RESUME || {};
  const page = document.body.dataset.page;
  document.documentElement.classList.add("fx");
  if (reduceMotion) return;

  /* ---------- One shared animation loop ---------- */
  const tasks = new Set();
  let running = false;
  const loop = (t) => {
    if (document.hidden) { running = false; return; }
    tasks.forEach((fn) => fn(t));
    requestAnimationFrame(loop);
  };
  const startLoop = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) startLoop(); });
  const lerp = (a, b, n) => a + (b - a) * n;

  const mouse = { x: innerWidth / 2, y: innerHeight / 2, active: false };
  addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.active = false; });
  window.FX = { mouse };

  /* ---------- Boot screen (once per visit, home page only, skippable) ---------- */
  function boot() {
    let seen = false;
    try { seen = sessionStorage.getItem("booted") === "1"; sessionStorage.setItem("booted", "1"); } catch (e) { seen = true; }
    if (seen || page !== "home") return;
    const el = document.createElement("div");
    el.className = "boot mono";
    el.setAttribute("aria-hidden", "true");
    const lines = [
      `> booting ${R.handle || "portfolio"}…`,
      "> loading projects ............ ok",
      "> fetching certificates ....... ok",
      "> ready"
    ];
    el.innerHTML = `<div class="boot-lines">${lines.map((l, i) => `<div style="--i:${i}">${l}</div>`).join("")}</div><div class="boot-bar"><span></span></div>`;
    document.body.appendChild(el);
    const done = () => {
      if (el.classList.contains("out")) return;
      el.classList.add("out");
      setTimeout(() => el.remove(), 600);
    };
    setTimeout(done, 1300);
    el.addEventListener("click", done);
    addEventListener("keydown", done, { once: true });
  }

  /* ---------- Cursor ring that trails the pointer ---------- */
  function cursor() {
    if (!finePointer) return;
    const ring = document.createElement("div");
    ring.className = "cursor-ring";
    const dot = document.createElement("div");
    dot.className = "cursor-dot";
    document.body.append(ring, dot);
    let x = mouse.x, y = mouse.y;
    const hoverSel = "a, button, input, .cert, .card, [data-cmd]";
    document.addEventListener("pointerover", (e) => {
      const t = e.target.closest?.(hoverSel);
      ring.classList.toggle("hover", !!t);
      ring.classList.toggle("text", !!e.target.closest?.("input, .terminal"));
    });
    document.addEventListener("pointerdown", () => ring.classList.add("down"));
    document.addEventListener("pointerup", () => ring.classList.remove("down"));
    tasks.add(() => {
      x = lerp(x, mouse.x, 0.2); y = lerp(y, mouse.y, 0.2);
      ring.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      dot.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
      ring.style.opacity = dot.style.opacity = mouse.active ? "" : "0";
    });
  }

  /* ---------- Magnetic buttons ---------- */
  function magnetic() {
    if (!finePointer) return;
    const sel = ".btn, .search-btn, .term-chip, .filter, .to-top, .nav nav a";
    let current = null;
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest?.(sel);
      if (current && current !== el) { current.style.transform = ""; current = null; }
      if (!el) return;
      current = el;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * 0.22}px, ${dy * 0.3}px)`;
    }, { passive: true });
  }

  /* ---------- Ripple + spark burst on click ---------- */
  function ripples() {
    document.addEventListener("pointerdown", (e) => {
      const el = e.target.closest?.(".btn, .filter, .term-chip, .search-btn, .copy, .cert");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const size = Math.max(r.width, r.height) * 2;
      const s = document.createElement("span");
      s.className = "ripple";
      s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
      el.appendChild(s);
      s.addEventListener("animationend", () => s.remove());
      if (el.classList.contains("primary")) sparks(e.clientX, e.clientY);
    });
  }
  function sparks(x, y) {
    for (let i = 0; i < 10; i++) {
      const p = document.createElement("span");
      p.className = "spark";
      const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
      const d = 40 + Math.random() * 40;
      p.style.cssText = `left:${x}px;top:${y}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`;
      document.body.appendChild(p);
      p.addEventListener("animationend", () => p.remove());
    }
  }

  /* ---------- Home: hero parallax, scroll fade, rotating roles, tech marquee ---------- */
  function hero() {
    const heroEl = $(".hero");
    if (!heroEl) return;
    const text = $(".hero-text"), term = $(".terminal-col");
    let tx = 0, ty = 0, sy = 0;
    tasks.add(() => {
      const nx = finePointer && mouse.active ? mouse.x / innerWidth - 0.5 : 0;
      const ny = finePointer && mouse.active ? mouse.y / innerHeight - 0.5 : 0;
      tx = lerp(tx, nx, 0.08); ty = lerp(ty, ny, 0.08);
      sy = lerp(sy, Math.min(scrollY, innerHeight), 0.2);
      if (sy > innerHeight) return;
      const fade = Math.max(0, 1 - sy / (innerHeight * 0.8));
      if (term) term.style.transform = `perspective(1000px) rotateY(${tx * 10}deg) rotateX(${-ty * 8}deg) translate3d(${tx * -14}px, ${sy * -0.08}px, 0)`;
      if (text) {
        text.style.transform = `translate3d(${tx * 12}px, ${sy * 0.18}px, 0)`;
        text.style.opacity = fade;
      }
    });

    // Rotating "I build ..." line
    const roles = R.roles || ["full-stack web apps", "iOS apps in SwiftUI", "Android apps in Jetpack Compose", "systems people actually test", "APIs and databases"];
    const title = $("#hero-title");
    if (title && roles.length) {
      const line = document.createElement("p");
      line.className = "roles mono";
      line.innerHTML = `I build <span class="role"></span><span class="role-caret"></span>`;
      line.setAttribute("aria-label", `I build ${roles.join(", ")}`);
      title.after(line);
      const out = $(".role", line);
      let i = 0, n = 0, deleting = false, wait = 0;
      let last = 0;
      tasks.add((t) => {
        if (t - last < (deleting ? 28 : 55)) return;
        last = t;
        if (wait > 0) { wait--; return; }
        const word = roles[i];
        n += deleting ? -1 : 1;
        out.textContent = word.slice(0, n);
        if (!deleting && n === word.length) { deleting = true; wait = 30; }
        else if (deleting && n === 0) { deleting = false; i = (i + 1) % roles.length; wait = 6; }
      });
    }

    // Tech strip becomes an endless marquee
    const strip = $("#core-tech");
    const tags = strip && $(".tags", strip);
    if (tags) {
      tags.classList.add("marquee-track");
      const copy = tags.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      $$("a", copy).forEach((a) => a.setAttribute("tabindex", "-1"));
      strip.classList.add("marquee");
      strip.appendChild(copy);
    }
  }

  /* ---------- Headings reveal word by word ---------- */
  function splitHeadings() {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      io.unobserve(en.target);
    }), { threshold: 0.3 });
    $$(".section-title, .page-head h1, .cta h2, .project-head h1").forEach((h) => {
      if (h.dataset.split || h.children.length) return;
      h.dataset.split = "1";
      h.setAttribute("aria-label", h.textContent);
      h.innerHTML = h.textContent.trim().split(/\s+/).map((w, i) =>
        `<span class="w" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`).join(" ");
      io.observe(h);
    });
  }

  /* ---------- Stagger cards that appear together ---------- */
  function stagger() {
    const apply = () => {
      $$(".cards, .cert-grid, .skills-grid").forEach((grid) => {
        Array.from(grid.children).forEach((c, i) => {
          if (!c.classList.contains("reveal")) c.classList.add("reveal");
          c.style.setProperty("--stagger", `${(i % 6) * 70}ms`);
        });
      });
      if (window.__observeReveal) window.__observeReveal();
    };
    apply();
    const mo = new MutationObserver(() => { mo.disconnect(); apply(); watch(); });
    const watch = () => $$(".cards, .cert-grid, .skills-grid").forEach((g) => mo.observe(g, { childList: true }));
    watch();
  }

  boot();
  cursor();
  magnetic();
  ripples();
  if (page === "home") {
    // wait until site.js has filled the hero
    requestAnimationFrame(hero);
  }
  splitHeadings();
  // project page heading is drawn by site.js; split again after it renders
  setTimeout(splitHeadings, 50);
  stagger();
  startLoop();
})();
