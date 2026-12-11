/*
  Shared code for every page. Each page's <body data-page="..."> picks what to draw.
  Content comes from data/resume.js; certificates load live via certificates-live.js.
  You should not need to edit this file to change content.
*/
(function () {
  const R = window.RESUME || {};
  const PROJECTS = R.projects || [];
  const page = document.body.dataset.page;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tags = (list, max) => {
    const s = list || [];
    const shown = max ? s.slice(0, max) : s;
    const more = max && s.length > max ? `<span class="tag">+${s.length - max}</span>` : "";
    return s.length ? `<div class="tags">${shown.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}${more}</div>` : "";
  };
  const fmtDate = (d) => {
    if (!d) return "";
    const [y, m] = String(d).split("-");
    if (!m) return y;
    return new Date(Number(y), Number(m) - 1).toLocaleString("en", { month: "short", year: "numeric" });
  };
  const projectUrl = (p) => `project.html?id=${encodeURIComponent(p.id)}`;

  /* ---------- Skill to project matching ---------- */
  // "Node.js & Express" -> ["Node.js", "Express"]; matches project tags as whole words.
  const skillTokens = (name) => String(name).replace(/\(.*?\)/g, "").split(/\s*[&/]\s*/).map((t) => t.trim()).filter(Boolean);
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tagMatches = (tag, token) =>
    new RegExp(`(^|[^a-z0-9])${reEsc(token.toLowerCase())}($|[^a-z0-9])`).test(String(tag).toLowerCase());
  const projectsUsing = (tech) => {
    const toks = skillTokens(tech);
    return PROJECTS.filter((p) => (p.tags || []).some((t) => toks.some((k) => tagMatches(t, k))));
  };
  // Tags that link to the projects page filtered by that tech (plain tag if no project uses it)
  const techLinks = (list, showCount) => {
    const s = list || [];
    if (!s.length) return "";
    return `<div class="tags">${s.map((t) => {
      const n = projectsUsing(t).length;
      if (!n) return `<span class="tag">${esc(t)}</span>`;
      return `<a class="tag tag-link" href="projects.html?tech=${encodeURIComponent(t)}" title="See projects that use ${esc(t)}">${esc(t)}${showCount ? `<span class="tag-count">${n}</span>` : ""}</a>`;
    }).join("")}</div>`;
  };

  /* ---------- Toast & copy ---------- */
  function toast(msg) {
    let t = $("#toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), 2000);
  }
  function copyText(text, msg) {
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      toast(ok ? (msg || "Copied") : "Couldn't copy. Please select and copy it instead.");
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast(msg || "Copied"), fallback);
    } else fallback();
  }

  /* ---------- Header & footer (same on every page) ---------- */
  const NAV = [
    ["index.html", "Home", "home"],
    ["about.html", "About", "about"],
    ["projects.html", "Projects", "projects"],
    ["certificates.html", "Certificates", "certificates"],
    ["contact.html", "Contact", "contact"]
  ];
  const navPage = page === "project" ? "projects" : page;
  $("#site-header").innerHTML = `
    <header class="nav">
      <a href="index.html" class="logo">${esc(R.name || "Portfolio")}</a>
      <button class="search-btn" type="button" aria-label="Search the site (Ctrl K)"><span class="search-icon" aria-hidden="true">⌕</span><span class="search-label">Search</span><kbd>Ctrl K</kbd></button>
      <button class="nav-toggle" aria-label="Open menu" aria-expanded="false">☰</button>
      <nav>${NAV.map(([href, label, key]) =>
        `<a href="${href}"${key === navPage ? ' class="active" aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
      <div class="progress" aria-hidden="true"><span id="progress-bar"></span></div>
    </header>`;
  $("#site-footer").innerHTML = `
    <footer class="footer">
      <span>&copy; ${new Date().getFullYear()} ${esc(R.name || "")}</span>
      <span class="footer-links">
        ${R.email ? `<span><a href="mailto:${esc(R.email)}">${esc(R.email)}</a> <button class="copy" type="button" data-copy="${esc(R.email)}">Copy</button></span>` : ""}
        ${R.links?.github ? `<a href="${esc(R.links.github)}" target="_blank" rel="noopener">GitHub</a>` : ""}
        ${R.links?.linkedin ? `<a href="${esc(R.links.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : ""}
      </span>
    </footer>`;
  const toggle = $(".nav-toggle"), nav = $(".nav nav");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });

  $("#site-footer").addEventListener("click", (e) => {
    const b = e.target.closest(".copy");
    if (b) copyText(b.dataset.copy, "Email copied");
  });

  const resumeButton = (cls = "btn") => R.resumePdf
    ? `<a class="${cls} resume-btn" href="${esc(R.resumePdf)}" download>Download resume</a>` : "";
  // Hide resume buttons if the PDF isn't there (can't check when opened from disk)
  let resumeOk = !!R.resumePdf;
  function checkResume() {
    if (!R.resumePdf || location.protocol === "file:") return;
    fetch(R.resumePdf, { method: "HEAD" }).then((r) => {
      if (!r.ok) { resumeOk = false; document.querySelectorAll(".resume-btn").forEach((b) => b.remove()); }
    }).catch(() => {});
  }

  /* ---------- Project cards ---------- */
  const projectCard = (p) => `
    <a class="card project-card reveal${p.featured ? " featured" : ""}" href="${projectUrl(p)}">
      <div class="card-top"><span class="type">${esc(p.type || "")}</span>${p.year ? `<span class="muted card-year">${esc(p.year)}</span>` : ""}</div>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.summary || p.description)}</p>
      ${tags(p.tags, 4)}
      <span class="card-more">View project →</span>
    </a>`;

  /* ---------- Certificates ---------- */
  const live = window.CertificatesLive;
  const certsLoaded = live ? live.load().catch((e) => { console.error(e); return []; }) : Promise.resolve([]);
  let CERTS = [];
  const thumbIo = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      thumbIo.unobserve(en.target);
      const c = CERTS[Number(en.target.dataset.index)];
      const box = $(".cert-thumb", en.target);
      live.preview(c, 520).then((url) => {
        const img = new Image();
        img.alt = `${c.title} certificate`;
        img.src = url;
        $(".loading", box)?.replaceWith(img);
      }).catch(() => {
        const l = $(".loading", box);
        if (l) l.textContent = c.isPdf ? "PDF" : "File";
      });
    });
  }, { rootMargin: "300px" });

  function drawCerts(grid, list) {
    grid.innerHTML = list.map((c) => `
      <button class="cert" data-index="${CERTS.indexOf(c)}">
        <div class="cert-thumb"><span class="pdf loading">Loading…</span><span class="cert-cat">${esc(c.category || "")}</span></div>
        <div class="cert-info">
          <h3>${esc(c.title)}</h3>
          <div class="meta">${esc([c.issuer, fmtDate(c.date)].filter(Boolean).join(" · "))}</div>
          ${tags(c.skills, 3)}
        </div>
      </button>`).join("");
    grid.querySelectorAll(".cert").forEach((el) => thumbIo.observe(el));
    grid.onclick = (e) => {
      const card = e.target.closest(".cert");
      if (card) openCert(CERTS[Number(card.dataset.index)], list);
    };
  }

  let modalList = [], modalIndex = -1;
  function openCert(c, list) {
    const modal = $("#modal");
    modalList = list && list.length ? list : CERTS;
    modalIndex = modalList.indexOf(c);
    const nav = modalList.length > 1 ? `
      <div class="modal-nav">
        <button class="btn ghost" type="button" data-step="-1">← Previous</button>
        <span class="muted mono">${modalIndex + 1} / ${modalList.length}</span>
        <button class="btn ghost" type="button" data-step="1">Next →</button>
      </div>` : "";
    $("#modal-content").innerHTML = `${nav}
      <div class="modal-media"><span class="pdf">Loading…</span></div>
      <h3>${esc(c.title)}</h3>
      <div class="muted">${esc([c.issuer, fmtDate(c.date), c.credentialId ? `ID ${c.credentialId}` : ""].filter(Boolean).join(" · "))}</div>
      ${tags(c.skills)}
      <p class="btn-row">
        <a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener">Open file</a>
        ${c.verifyUrl ? `<a class="btn primary" href="${esc(c.verifyUrl)}" target="_blank" rel="noopener">Verify credential</a>` : ""}
      </p>`;
    live.preview(c, 1400).then((url) => {
      const box = $("#modal-content .modal-media");
      if (box) box.innerHTML = `<img src="${esc(url)}" alt="${esc(c.title)} certificate">`;
    }).catch(() => {
      const box = $("#modal-content .modal-media .pdf");
      if (box) box.textContent = "Preview unavailable. Use Open file.";
    });
    const wasOpen = modal.classList.contains("open");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    if (!wasOpen) $(".modal-close").focus();
  }
  function stepCert(dir) {
    if (modalList.length < 2) return;
    openCert(modalList[(modalIndex + dir + modalList.length) % modalList.length], modalList);
  }
  function setupModal() {
    const modal = $("#modal");
    if (!modal) return;
    const close = () => {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      $("#modal-content").innerHTML = "";
    };
    $(".modal-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
      const step = e.target.closest("[data-step]");
      if (step) stepCert(Number(step.dataset.step));
    });
    document.addEventListener("keydown", (e) => {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") stepCert(1);
      if (e.key === "ArrowLeft") stepCert(-1);
    });
  }

  /* ---------- Pages ---------- */
  const pages = {};

  pages.home = function () {
    decodeText($("#hero-name"), R.name || "");
    $("#hero-title").textContent = R.title || "";
    $("#hero-pitch").textContent = R.pitch || "";
    $("#hero-actions").innerHTML = `
      <a class="btn primary" href="projects.html">See my projects</a>
      <a class="btn" href="contact.html">Contact me</a>
      ${resumeButton("btn ghost")}`;
    const avatar = $("#avatar");
    if (R.photo) {
      avatar.onload = () => { avatar.hidden = false; };
      avatar.alt = `Photo of ${R.name || ""}`;
      avatar.src = R.photo;
    }

    // Stats
    const renderStats = (counts) => {
      if (!$("#stats")) return;
      $("#stats").innerHTML = (R.stats || []).map((s) => {
        const v = String(s.value).replace(/\{(\w+)\}/g, (m, k) => counts[k] ?? "…");
        return `<div class="stat"><div class="stat-value">${esc(v)}</div><div class="stat-label">${esc(s.label)}</div></div>`;
      }).join("");
    };
    renderStats({ projects: PROJECTS.length });

    // Core tech: the short list from resume.js
    $("#core-tech").innerHTML = techLinks(R.coreTech || []);

    // Featured projects only
    $("#featured-projects").innerHTML = PROJECTS.filter((p) => p.featured).slice(0, 3).map(projectCard).join("");

    // Latest certificates
    certsLoaded.then((list) => {
      CERTS = list;
      const issuers = new Set(list.map((c) => String(c.issuer || "").replace(/\s*\(.*\)$/, "")).filter(Boolean));
      renderStats({ projects: PROJECTS.length, certs: list.length, issuers: issuers.size });
      $("#cert-link").textContent = list.length ? `See all ${list.length} →` : "See all →";
      drawCerts($("#latest-certs"), list.slice(0, 3));
    });

    typeTerminal();
  };

  pages.about = function () {
    $("#about-summary").innerHTML = (R.about || [R.summary || ""]).map((t) => `<p class="lead">${esc(t)}</p>`).join("");
    const avatar = $("#avatar");
    if (R.photo) {
      avatar.onload = () => { avatar.hidden = false; };
      avatar.alt = `Photo of ${R.name || ""}`;
      avatar.src = R.photo;
    }
    $("#about-facts").innerHTML = [
      R.location && ["Based in", R.location],
      (R.education || [])[0] && ["Studying", `${R.education[0].degree}, ${R.education[0].school}`],
      R.languages && ["Languages", R.languages]
    ].filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
    $("#skills-grid").innerHTML = (R.skills || []).map((g) => `
      <div class="skill-group reveal">
        <h3>${esc(g.group)}</h3>
        ${techLinks(g.items.map((s) => s.name), true)}
      </div>`).join("");
    $("#timeline").innerHTML = (R.experience || []).map((j) => `
      <div class="job reveal">
        <h3>${esc(j.role)} <span class="accent">· ${esc(j.company)}</span></h3>
        <div class="meta">${esc(j.period)}</div>
        <ul>${(j.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      </div>`).join("");
    $("#education").innerHTML = (R.education || []).map((e) => `
      <div class="edu reveal"><strong>${esc(e.degree)}</strong><span class="muted">${esc(e.school)} · ${esc(e.period)}</span></div>`).join("");
    $("#about-actions").innerHTML = `<a class="btn primary" href="projects.html">See my projects</a>${resumeButton()}`;
  };

  pages.projects = function () {
    const types = ["All", ...new Set(PROJECTS.map((p) => p.type).filter(Boolean))];
    const params = new URLSearchParams(location.search);
    let active = "All", tech = params.get("tech") || "", q = params.get("q") || "";
    const search = $("#project-search");
    if (search) search.value = q;
    const matchesQuery = (p) => {
      const hay = [p.name, p.subtitle, p.summary, p.type, ...(p.tags || [])].join(" ").toLowerCase();
      return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
    };
    const draw = () => {
      $("#project-filters").innerHTML = types.map((t) =>
        `<button class="filter${t === active ? " active" : ""}" data-type="${esc(t)}">${esc(t)}</button>`).join("");
      let list = active === "All" ? PROJECTS : PROJECTS.filter((p) => p.type === active);
      if (tech) { const using = projectsUsing(tech); list = list.filter((p) => using.includes(p)); }
      if (q) list = list.filter(matchesQuery);
      const notes = [];
      if (tech) notes.push(`<span class="chip">Uses ${esc(tech)} <button class="chip-x" data-clear="tech" aria-label="Clear ${esc(tech)} filter">✕</button></span>`);
      if (tech || q || active !== "All") notes.push(`<span class="muted">Showing ${list.length} of ${PROJECTS.length} projects</span>`);
      $("#project-note").innerHTML = notes.join("");
      $("#project-cards").innerHTML = list.length ? list.map(projectCard).join("")
        : `<p class="empty">No projects match that yet. <button class="link-btn" data-clear="all">Clear the filters</button></p>`;
      observeReveal();
    };
    $("#project-filters").addEventListener("click", (e) => {
      const b = e.target.closest(".filter");
      if (!b) return;
      active = b.dataset.type;
      draw();
    });
    document.querySelector("main").addEventListener("click", (e) => {
      const c = e.target.closest("[data-clear]");
      if (!c) return;
      tech = "";
      if (c.dataset.clear === "all") { q = ""; active = "All"; if (search) search.value = ""; }
      history.replaceState(null, "", location.pathname);
      draw();
    });
    if (search) search.addEventListener("input", () => { q = search.value.trim(); draw(); });
    draw();
  };

  pages.project = function () {
    const id = new URLSearchParams(location.search).get("id");
    const i = PROJECTS.findIndex((p) => p.id === id);
    const p = PROJECTS[i];
    if (!p) {
      $("#project").innerHTML = `<h1>Project not found</h1><p><a href="projects.html">← Back to all projects</a></p>`;
      return;
    }
    document.title = `${p.name} | ${R.name || "Portfolio"}`;
    const next = PROJECTS[(i + 1) % PROJECTS.length];
    const links = (p.links || []).map((l, n) =>
      `<a class="btn${n === 0 ? " primary" : ""}" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join("");
    $("#project").innerHTML = `
      <a class="back" href="projects.html">← All projects</a>
      <div class="project-head">
        <span class="type">${esc(p.type || "")}</span>
        <h1>${esc(p.name)}</h1>
        ${p.subtitle ? `<p class="lead">${esc(p.subtitle)}</p>` : ""}
        ${links ? `<div class="btn-row">${links}</div>` : ""}
      </div>
      <div class="project-body">
        <div class="project-main">
          <h2>Overview</h2>
          <p>${esc(p.description || p.summary)}</p>
          ${(p.highlights || []).length ? `<h2>What I built</h2><ul class="highlights">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
          ${p.note ? `<p class="muted">${esc(p.note)}</p>` : ""}
        </div>
        <aside class="project-side">
          ${p.role ? `<div><dt>Role</dt><dd>${esc(p.role)}</dd></div>` : ""}
          ${p.year ? `<div><dt>Year</dt><dd>${esc(p.year)}</dd></div>` : ""}
          <div><dt>Tech</dt><dd>${techLinks(p.tags)}</dd></div>
          ${!links ? `<div><dt>Code</dt><dd class="muted">Private or class repo. Ask me for a walkthrough.</dd></div>` : ""}
        </aside>
      </div>
      <a class="next-project" href="${projectUrl(next)}"><span class="muted">Next project</span><strong>${esc(next.name)} →</strong></a>`;
  };

  pages.certificates = function () {
    let categories = ["All"], active = "All";
    let q = new URLSearchParams(location.search).get("q") || "";
    const src = live ? live.source : {};
    const search = $("#cert-search");
    if (search) search.value = q;
    const filtered = () => {
      let list = active === "All" ? CERTS : CERTS.filter((c) => c.category === active);
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length) list = list.filter((c) => {
        const hay = [c.title, c.issuer, c.category, ...(c.skills || [])].join(" ").toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      return list;
    };
    const draw = () => {
      $("#cert-filters").innerHTML = categories.map((c) =>
        `<button class="filter${c === active ? " active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
      const list = filtered();
      $("#cert-note").innerHTML = (q || active !== "All") && CERTS.length
        ? `<span class="muted">Showing ${list.length} of ${CERTS.length} certificates</span>` : "";
      if (!list.length && CERTS.length) {
        $("#cert-grid").innerHTML = `<p class="empty">No certificates match that.</p>`;
        return;
      }
      drawCerts($("#cert-grid"), list);
    };
    $("#cert-filters").addEventListener("click", (e) => {
      const b = e.target.closest(".filter");
      if (!b) return;
      active = b.dataset.cat;
      draw();
    });
    if (search) search.addEventListener("input", () => { q = search.value.trim(); draw(); });
    $("#cert-count").textContent = "Loading certificates…";
    certsLoaded.then((list) => {
      CERTS = list;
      categories = ["All", ...new Set(list.map((c) => c.category).filter(Boolean))];
      $("#cert-count").innerHTML = list.length
        ? `${list.length} certificates, loaded from <a href="https://github.com/${esc(src.owner)}/${esc(src.repo)}" target="_blank" rel="noopener">my GitHub</a>. Click one to view it or verify it.`
        : "Couldn't load certificates right now. Try refreshing the page.";
      draw();
    });
  };

  pages.contact = function () {
    const rows = [];
    if (R.email) rows.push(`
      <div class="contact-row"><dt>Email</dt>
        <dd><a href="mailto:${esc(R.email)}">${esc(R.email)}</a> <button class="copy" data-copy="${esc(R.email)}">Copy</button></dd></div>`);
    if (R.links?.github) rows.push(`<div class="contact-row"><dt>GitHub</dt><dd><a href="${esc(R.links.github)}" target="_blank" rel="noopener">${esc(R.links.github.replace(/^https?:\/\//, ""))}</a></dd></div>`);
    if (R.links?.linkedin) rows.push(`<div class="contact-row"><dt>LinkedIn</dt><dd><a href="${esc(R.links.linkedin)}" target="_blank" rel="noopener">${esc(R.links.linkedin.replace(/^https?:\/\//, ""))}</a></dd></div>`);
    if (R.phone) rows.push(`<div class="contact-row"><dt>Phone</dt><dd>${esc(R.phone)}</dd></div>`);
    if (R.location) rows.push(`<div class="contact-row"><dt>Location</dt><dd>${esc(R.location)}</dd></div>`);
    $("#contact-list").innerHTML = rows.join("");
    $("#contact-actions").innerHTML = `${R.email ? `<a class="btn primary" href="mailto:${esc(R.email)}">Send me an email</a>` : ""}${resumeButton()}`;
    $("#contact-list").addEventListener("click", (e) => {
      const b = e.target.closest(".copy");
      if (!b) return;
      copyText(b.dataset.copy, "Email copied");
    });
  };

  /* ---------- Terminal on the home page (types an intro, then takes commands) ---------- */
  async function typeTerminal() {
    const term = $("#terminal");
    if (!term) return;
    const user = esc(R.handle || "user");
    $("#term-title").textContent = `${R.handle || "user"}@portfolio: ~`;
    const prompt = `<span class="prompt">${user}@portfolio</span>:<span class="path">~</span>$ `;
    const featured = PROJECTS.filter((p) => p.featured).map((p) => `  ★ ${p.name}`).join("\n");
    await certsLoaded;
    const intro = [
      ["whoami", `${R.name || ""}\n${R.title || ""}`],
      ["ls projects/ --featured", featured],
      ["ls certificates/ | wc -l", `${CERTS.length}`]
    ];
    let html = "";
    const show = (extra = "") => { term.innerHTML = html + extra; term.scrollTop = term.scrollHeight; };
    if (reduceMotion) {
      html = intro.map(([c, o]) => `${prompt}${esc(c)}\n${esc(o)}\n`).join("\n") + "\n";
    } else {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const [cmd, out] of intro) {
        html += prompt;
        for (const ch of cmd) {
          html += esc(ch);
          show(`<span class="cursor"></span>`);
          await wait(40 + Math.random() * 35);
        }
        await wait(220);
        html += `\n${esc(out)}\n\n`;
        show(`<span class="cursor"></span>`);
        await wait(420);
      }
    }
    html += `<span class="muted">Type a command and press Enter. Try "help".</span>\n\n`;
    show();
    startShell(term, prompt, () => html, (h) => { html = h; show(); });
  }

  function startShell(term, prompt, getHtml, setHtml) {
    const box = term.closest(".terminal");
    const form = document.createElement("form");
    form.className = "term-input mono";
    form.innerHTML = `<label for="term-cmd">${prompt}</label><input id="term-cmd" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Type a terminal command">`;
    box.appendChild(form);
    const chips = document.createElement("div");
    chips.className = "term-chips";
    chips.innerHTML = `<span class="muted">Try:</span>` + ["help", "projects", "skills", "certs", "contact"]
      .map((c) => `<button type="button" class="term-chip mono" data-cmd="${c}">${c}</button>`).join("");
    box.after(chips);
    const input = $("input", form);
    const history = [];
    let hIndex = 0;

    const link = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`;
    const findProject = (arg) => {
      const a = arg.toLowerCase();
      return PROJECTS.find((p) => p.id === a || p.name.toLowerCase() === a) ||
        PROJECTS.find((p) => p.id.startsWith(a) || p.name.toLowerCase().includes(a));
    };
    const commands = {
      help: () => [
        "Commands:",
        "  about        who I am",
        "  projects     list my projects",
        "  open <name>  open a project, e.g. open hakbang",
        "  skills       what I work with",
        "  certs        my certificates",
        "  contact      how to reach me",
        "  email        copy my email address",
        "  resume       download my resume",
        "  github       open my GitHub",
        "  clear        clear the screen"
      ].map(esc).join("\n"),
      about: () => esc(R.summary || R.pitch || "") + `\nMore: ${link("about.html", "about.html")}`,
      whoami: () => esc(`${R.name || ""}\n${R.title || ""}`),
      projects: () => PROJECTS.map((p) =>
        `  ${p.featured ? "★" : " "} ${link(projectUrl(p), p.id.padEnd(16))} ${esc(p.name)}`).join("\n") +
        `\nType "open &lt;name&gt;" to see one, e.g. open ${esc(PROJECTS[0]?.id || "")}`,
      open: (arg) => {
        if (!arg) return `Usage: open &lt;name&gt;. Type "projects" to see the names.`;
        const p = findProject(arg);
        if (!p) return `No project called "${esc(arg)}". Type "projects" to see the list.`;
        setTimeout(() => { location.href = projectUrl(p); }, 500);
        return `Opening ${esc(p.name)}…`;
      },
      skills: () => (R.skills || []).map((g) =>
        `<span class="path">${esc(g.group)}</span>\n  ${esc(g.items.map((i) => i.name).join(", "))}`).join("\n"),
      certs: () => CERTS.length
        ? `${CERTS.length} certificates. Latest:\n` + CERTS.slice(0, 3).map((c) => `  - ${esc(c.title)}${c.issuer ? ` (${esc(c.issuer)})` : ""}`).join("\n") +
          `\nAll of them: ${link("certificates.html", "certificates.html")}`
        : `Certificates are still loading. See ${link("certificates.html", "certificates.html")}`,
      contact: () => [
        R.email && `Email   ${link("mailto:" + R.email, R.email)}`,
        R.links?.github && `GitHub  <a href="${esc(R.links.github)}" target="_blank" rel="noopener">${esc(R.links.github.replace(/^https?:\/\//, ""))}</a>`,
        R.links?.linkedin && `LinkedIn <a href="${esc(R.links.linkedin)}" target="_blank" rel="noopener">${esc(R.links.linkedin.replace(/^https?:\/\//, ""))}</a>`,
        `Or type "email" to copy my address.`
      ].filter(Boolean).join("\n"),
      email: () => {
        if (!R.email) return "No email set.";
        copyText(R.email, "Email copied");
        return `Copied ${esc(R.email)} to your clipboard.`;
      },
      resume: () => {
        if (!R.resumePdf || !resumeOk) return "My resume isn't uploaded here yet. Email me and I'll send it.";
        const a = document.createElement("a");
        a.href = R.resumePdf; a.download = ""; document.body.appendChild(a); a.click(); a.remove();
        return "Downloading resume…";
      },
      github: () => {
        if (!R.links?.github) return "No GitHub link set.";
        window.open(R.links.github, "_blank", "noopener");
        return `Opening ${esc(R.links.github)}`;
      },
      sudo: (arg) => {
        if (/hire/.test(arg)) {
          setTimeout(() => { location.href = "contact.html"; }, 900);
          return `<span class="prompt">Permission granted.</span> Taking you to my contact page…`;
        }
        return "Nice try. Maybe \"sudo hire-me\"?";
      },
      ls: (arg) => (/cert/.test(arg) ? commands.certs() : commands.projects()),
      cat: (arg) => (/about|summary/.test(arg) ? commands.about() : `cat: ${esc(arg || "")}: try "about"`),
      date: () => esc(new Date().toString())
    };
    commands.certificates = commands.certs;
    commands.cd = (arg) => {
      const map = { about: "about.html", projects: "projects.html", certificates: "certificates.html", certs: "certificates.html", contact: "contact.html" };
      const key = (arg || "").replace(/[/.~]/g, "").toLowerCase();
      if (!map[key]) return `cd: ${esc(arg || "")}: try about, projects, certificates or contact`;
      setTimeout(() => { location.href = map[key]; }, 400);
      return `Going to ${esc(key)}…`;
    };

    const run = (raw) => {
      const line = raw.trim();
      let html = getHtml() + prompt + esc(line) + "\n";
      if (line) {
        history.push(line);
        hIndex = history.length;
        const [name, ...rest] = line.split(/\s+/);
        const cmd = name.toLowerCase();
        if (cmd === "clear") { setHtml(""); return; }
        const fn = Object.prototype.hasOwnProperty.call(commands, cmd) ? commands[cmd] : null;
        html += (fn ? fn(rest.join(" ")) : `command not found: ${esc(name)}. Type "help" to see what I understand.`) + "\n";
      }
      setHtml(html + "\n");
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      run(input.value);
      input.value = "";
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" && history.length) {
        hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex]; e.preventDefault();
      } else if (e.key === "ArrowDown" && history.length) {
        hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ""; e.preventDefault();
      } else if (e.key === "Tab" && input.value.trim()) {
        const hit = Object.keys(commands).find((c) => c.startsWith(input.value.trim().toLowerCase()));
        if (hit) { input.value = hit + " "; e.preventDefault(); }
      }
    });
    box.addEventListener("click", (e) => {
      if (!e.target.closest("a") && !window.getSelection().toString()) input.focus({ preventScroll: true });
    });
    chips.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cmd]");
      if (b) { run(b.dataset.cmd); }
    });
  }

  /* ---------- Name "decoding" effect ---------- */
  function decodeText(el, text) {
    if (!el) return;
    el.setAttribute("aria-label", text);
    if (reduceMotion || !text) { el.textContent = text; return; }
    const glyphs = "01<>/{}[]#$%&*+=";
    const start = performance.now(), dur = 900;
    const tick = (now) => {
      const done = Math.min(1, (now - start) / dur);
      const fixed = Math.floor(done * text.length);
      el.textContent = text.split("").map((ch, i) =>
        i < fixed || ch === " " ? ch : glyphs[Math.floor(Math.random() * glyphs.length)]).join("");
      if (done < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Search palette (Ctrl K or /) ---------- */
  function setupPalette() {
    const el = document.createElement("div");
    el.className = "palette";
    el.hidden = true;
    el.innerHTML = `
      <div class="palette-box" role="dialog" aria-modal="true" aria-label="Search the site">
        <input class="palette-input" type="text" placeholder="Search pages, projects, skills, certificates…" aria-label="Search" autocomplete="off" spellcheck="false">
        <ul class="palette-list" role="listbox"></ul>
        <div class="palette-foot muted"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>`;
    document.body.appendChild(el);
    const input = $(".palette-input", el), listEl = $(".palette-list", el);
    let shown = [], sel = 0, lastFocus = null;
    const go = (href) => () => { location.href = href; };

    const items = () => {
      const a = NAV.map(([href, label]) => ({ group: "Page", label, hint: "", run: go(href) }));
      PROJECTS.forEach((p) => a.push({ group: "Project", label: p.name, hint: (p.tags || []).slice(0, 4).join(", "), run: go(projectUrl(p)) }));
      const seen = new Set();
      (R.skills || []).forEach((g) => g.items.forEach((s) => {
        const n = projectsUsing(s.name).length;
        if (!n || seen.has(s.name)) return;
        seen.add(s.name);
        a.push({ group: "Skill", label: s.name, hint: `${n} project${n > 1 ? "s" : ""}`, run: go(`projects.html?tech=${encodeURIComponent(s.name)}`) });
      }));
      CERTS.forEach((c) => a.push({
        group: "Certificate", label: c.title, hint: c.issuer || "",
        run: () => (live && $("#modal") ? openCert(c, CERTS) : go(`certificates.html?q=${encodeURIComponent(c.title)}`)())
      }));
      if (R.email) a.push({ group: "Action", label: "Copy my email", hint: R.email, run: () => copyText(R.email, "Email copied") });
      if (R.resumePdf && resumeOk) a.push({ group: "Action", label: "Download resume", hint: "PDF", run: () => {
        const l = document.createElement("a"); l.href = R.resumePdf; l.download = ""; document.body.appendChild(l); l.click(); l.remove();
      } });
      if (R.links?.github) a.push({ group: "Action", label: "Open my GitHub", hint: R.links.github.replace(/^https?:\/\//, ""), run: () => window.open(R.links.github, "_blank", "noopener") });
      return a;
    };

    const draw = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      const all = items();
      shown = words.length
        ? all.filter((it) => { const h = `${it.label} ${it.hint} ${it.group}`.toLowerCase(); return words.every((w) => h.includes(w)); })
            .sort((x, y) => (y.label.toLowerCase().startsWith(words[0]) ? 1 : 0) - (x.label.toLowerCase().startsWith(words[0]) ? 1 : 0))
        : all.filter((it) => it.group === "Page" || it.group === "Project" || it.group === "Action");
      shown = shown.slice(0, 40);
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      listEl.innerHTML = shown.length ? shown.map((it, i) => `
        <li role="option" id="pal-${i}" class="palette-item${i === sel ? " active" : ""}" aria-selected="${i === sel}" data-i="${i}">
          <span class="pi-group">${esc(it.group)}</span>
          <span class="pi-label">${esc(it.label)}</span>
          ${it.hint ? `<span class="pi-hint">${esc(it.hint)}</span>` : ""}
        </li>`).join("") : `<li class="palette-empty muted">Nothing found for "${esc(input.value)}"</li>`;
      input.setAttribute("aria-activedescendant", shown.length ? `pal-${sel}` : "");
      listEl.querySelector(".active")?.scrollIntoView({ block: "nearest" });
    };
    const open = () => {
      if (!el.hidden) return;
      lastFocus = document.activeElement;
      el.hidden = false;
      input.value = ""; sel = 0;
      draw();
      input.focus();
      certsLoaded.then(() => { if (!el.hidden) draw(); });
    };
    const close = () => {
      if (el.hidden) return;
      el.hidden = true;
      lastFocus?.focus?.();
    };
    const choose = (i) => { const it = shown[i]; if (!it) return; close(); it.run(); };

    input.addEventListener("input", () => { sel = 0; draw(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { sel = Math.min(shown.length - 1, sel + 1); draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
      else if (e.key === "Enter") { choose(sel); e.preventDefault(); }
      else if (e.key === "Escape") { close(); e.stopPropagation(); }
    });
    listEl.addEventListener("mousemove", (e) => {
      const li = e.target.closest("[data-i]");
      if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); draw(); }
    });
    listEl.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) choose(Number(li.dataset.i)); });
    el.addEventListener("click", (e) => { if (e.target === el) close(); });
    document.querySelector(".search-btn")?.addEventListener("click", open);
    document.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); el.hidden ? open() : close(); }
      else if (e.key === "/" && !typing && el.hidden) { e.preventDefault(); open(); }
    });
    if (/Mac|iPhone|iPad/.test(navigator.platform || "")) {
      const k = $(".search-btn kbd"); if (k) k.textContent = "⌘ K";
    }
  }

  /* ---------- Scroll progress & back to top ---------- */
  function setupScroll() {
    const bar = $("#progress-bar");
    const top = document.createElement("button");
    top.className = "to-top"; top.type = "button"; top.setAttribute("aria-label", "Back to top"); top.textContent = "↑";
    document.body.appendChild(top);
    top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }));
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.width = max > 0 ? `${(window.scrollY / max) * 100}%` : "0";
      top.classList.toggle("show", window.scrollY > 600);
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Card glow that follows the mouse, light tilt on project cards ---------- */
  function setupSpotlight() {
    if (reduceMotion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest?.(".card, .cert, .skill-group");
      if (!card) return;
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
      if (card.classList.contains("project-card")) {
        const rx = (y / r.height - 0.5) * -5, ry = (x / r.width - 0.5) * 5;
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
      }
    });
    document.addEventListener("pointerout", (e) => {
      const card = e.target.closest?.(".project-card");
      if (card && !card.contains(e.relatedTarget)) card.style.transform = "";
    });
  }

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("visible");
      io.unobserve(en.target);
    });
  }, { threshold: 0.1 });
  function observeReveal() {
    document.querySelectorAll(".reveal:not(.visible)").forEach((el) => io.observe(el));
  }
  window.__observeReveal = observeReveal;

  /* ---------- Matrix rain background (reacts to the mouse; pauses in hidden tabs) ---------- */
  function matrix() {
    const canvas = $("#matrix");
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    const chars = "01アイウエオカキクケコ<>/{}[]$#";
    const size = 16;
    let drops, speed, cols;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      cols = Math.floor(canvas.width / size);
      drops = Array.from({ length: cols }, () => Math.random() * -50);
      speed = Array.from({ length: cols }, () => 0.6 + Math.random() * 0.6);
      ctx.fillStyle = "#0b0f14";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);
    ctx.font = `${size}px monospace`;
    let last = 0;
    const frame = (t) => {
      requestAnimationFrame(frame);
      if (t - last < 45) return;            // about 22 frames a second is plenty for rain
      last = t;
      const m = window.FX && window.FX.mouse;
      const mx = m && m.active ? m.x : -9999, my = m && m.active ? m.y : -9999;
      ctx.fillStyle = "rgba(11, 15, 20, 0.12)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${size}px monospace`;
      for (let i = 0; i < cols; i++) {
        const x = i * size, y = drops[i] * size;
        const dx = x - mx, dy = y - my;
        const near = dx * dx + dy * dy < 140 * 140;
        ctx.fillStyle = near ? "#4cc9f0" : "#39d98a";
        ctx.fillText(chars[(Math.random() * chars.length) | 0], x, y);
        drops[i] = y > canvas.height && Math.random() > 0.975 ? 0 : drops[i] + speed[i] * (near ? 2.2 : 1);
      }
    };
    requestAnimationFrame(frame);
  }

  (pages[page] || (() => {}))();
  setupModal();
  setupPalette();
  setupScroll();
  setupSpotlight();
  checkResume();
  observeReveal();
  matrix();
})();
