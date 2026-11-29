/* Pyramidion — scripts du site. Vanilla JS, aucune dépendance.
   1. Menu mobile (bouton + liste, accessible au clavier)
   2. En-tête transparent sur les pages avec hero sombre, opaque dès le scroll
   3. Filtres de la collection par famille
*/
(function () {
  "use strict";

  // 1. Menu mobile
  var btn = document.querySelector(".menu-btn");
  var nav = document.querySelector(".nav");
  if (btn && nav) {
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? (btn.dataset.close || "Close") : (btn.dataset.menu || "Menu");
    });
  }

  // 2. En-tête : transparent sur le hero, opaque ensuite
  var header = document.querySelector(".site-header");
  var hero = document.querySelector(".hero");
  if (header && hero) {
    var update = function () {
      var ref = document.querySelector(".intro") || hero;
      var past = window.scrollY > ref.offsetHeight - 72;
      header.classList.toggle("on-dark", !past);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  // 3. Filtres de la collection (boutons aria-pressed, cartes data-family)
  var filters = document.querySelector(".filters");
  if (filters) {
    // Les filtres sont des ancres : défilement vers la section, et l'état actif suit la section visible (rien n'est masqué)
    var sections = ["marble", "natural", "granite", "landscape"].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    function mark(f) { filters.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.filter === f ? "true" : "false"); }); }
    filters.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; b.blur();
      var f = b.dataset.filter, target = f === "all" ? filters : document.getElementById(f);
      if (target) { var y = target.getBoundingClientRect().top + window.pageYOffset - (f === "all" ? 96 : 84); window.scrollTo({ top: y, behavior: "smooth" }); if (f !== "all") history.replaceState(null, "", "#" + f); else history.replaceState(null, "", location.pathname); }
    });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) mark(en.target.id); });
    }, { rootMargin: "-40% 0px -55% 0px", threshold: 0 });
    sections.forEach(function (s) { spy.observe(s); });
    if (!location.hash) mark("all");
  }
})();

/* ---------- Mouvement -------------------------------------------------
   4. Apparitions au scroll : les blocs reçoivent .reveal et un délai en cascade
   5. Compteurs sur les chiffres clés
   6. Parallaxe douce du hero de fiche, zoom lent des photos pleine largeur,
      effacement du texte du hero d'accueil au scroll
   7. En-tête qui se cache en descendant
   8. Phrase d'accroche (.statement) qui s'allume mot à mot au fil du scroll
   Tout est désactivé si l'utilisateur préfère réduire les animations.
*/
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  // 4. Marquage des blocs à révéler (en cascade à l'intérieur d'une même grille)
  var groups = [".section-head", ".grid", ".split", ".rows", ".spec", ".facts", ".filters", ".form", ".site-footer .top", ".matrix tbody"];
  document.querySelectorAll(groups.join(",")).forEach(function (g) {
    var kids = g.children.length > 1 ? Array.prototype.slice.call(g.children) : [g];
    kids.forEach(function (k, i) { k.classList.add("reveal"); k.style.setProperty("--d", Math.min(i * 70, 560) + "ms"); });
  });
  document.querySelectorAll(".statement, .lead, .breadcrumb, .full, .cap, .stone-title, .good, .note, .rule, .thumb, h1, main > .section > .wrap > h2").forEach(function (el) {
    if (!el.classList.contains("reveal") && !el.closest(".hero")) el.classList.add("reveal");
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      if (e.target.parentElement) e.target.parentElement.classList.add("in");
      io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.06 });
  document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });

  // 5. Compteurs : "50+", "6+", "300 × 195", "1 – 20" comptent depuis zéro en 1,4 s
  function count(el) {
    var txt = el.textContent.trim(), m = txt.match(/^(\d[\d ]*)(.*)$/);
    if (!m) return;
    var target = parseInt(m[1].replace(/\s/g, ""), 10), suffix = m[2], t0 = null, dur = 1400;
    function tick(t) {
      if (!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1), ease = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(target * ease).toLocaleString("en-GB").replace(/,/g, " ") + suffix;
      if (p < 1) requestAnimationFrame(tick); else el.textContent = txt;
    }
    requestAnimationFrame(tick);
  }
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { count(e.target); cio.unobserve(e.target); } });
  }, { threshold: 0.5 });
  document.querySelectorAll(".facts .n").forEach(function (n) { cio.observe(n); });

  // 8. Phrase d'accroche : chaque mot s'allume quand la phrase passe le centre de l'écran
  var statements = [];
  document.querySelectorAll(".statement").forEach(function (s) {
    if (s.querySelector(".w")) return;
    var words = s.textContent.trim().split(/\s+/);
    s.innerHTML = words.map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");
    statements.push({ el: s, words: s.querySelectorAll(".w") });
  });

  // 6 + 8. Tout ce qui dépend de la position de scroll, dans un seul rAF
  var sh = document.querySelector(".stone-hero img:not(.contain)");
  var hero = document.querySelector(".hero");
  var intro = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? null : document.querySelector(".intro");
  // (un <g> n'est pas pris en compte dans un clipPath : la transformation est posée sur chaque polygone du monogramme)
  var mark = document.getElementById("pyr-clip") ? document.querySelectorAll("#pyr-clip .m") : null;
  var fulls = document.querySelectorAll(".full");
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY, vh = window.innerHeight;
      if (sh) sh.style.setProperty("--py", Math.round(y * 0.22) + "px");
      if (hero) hero.style.setProperty("--hp", Math.max(0, Math.min(1, y / (hero.offsetHeight * 0.7))).toFixed(3));
      if (intro) {
        // progression de l'ouverture : 0 en haut de page, 1 quand le bloc collant arrive en fin de course, avec un palier au début et à la fin
        var raw = Math.max(0, Math.min(1, y / (intro.offsetHeight - vh)));
        var t = Math.max(0, Math.min(1, (raw - 0.08) / 0.78));
        intro.style.setProperty("--t", t.toFixed(4));
        // Le monogramme (deux plaques, unités du logo : 1190 x 1060, centre 594 x 526, hauteur 956) est posé sous le titre,
        // il grandit légèrement pendant la première moitié, puis sa silhouette pleine s'étend jusqu'à couvrir l'écran
        if (mark) {
          // Phase 1 (t 0 à 0.45) : le monogramme apparaît sous le titre et grandit légèrement.
          // Phase 2 (t 0.45 à 1) : c'est le logo lui-même qui s'ouvre : il grossit autour d'un point de la plaque haute
          // (594 x 100, entre le bord et la pointe de la coiffe) jusqu'à ce que cette zone remplisse l'écran.
          var W = intro.clientWidth, u = (vh * 0.44) / 956;
          var a = Math.min(1, t / 0.45), b = Math.max(0, Math.min(1, (t - 0.45) / 0.53));
          a = 1 - Math.pow(1 - a, 3); b = b < 0.5 ? 4 * b * b * b : 1 - Math.pow(-2 * b + 2, 3) / 2;
          var k1 = u * (0.72 + 0.28 * a), cx = W / 2, cy = vh * 0.64;
          var ax = cx, ay = cy + (100 - 526) * k1;                      // position écran du point d'ancrage
          var K = Math.max(ay / 52, (vh - ay) / 57, (W / 2) / 551) * 1.08;  // échelle finale : la bande 48..157 couvre l'écran
          var k = b > 0 ? k1 * Math.pow(K / k1, b) : k1;                 // zoom géométrique (vitesse perçue constante)
          var tm = "translate(" + (ax - 594 * k) + " " + (ay - 100 * k) + ") scale(" + k + ")";
          mark.forEach(function (pg) { pg.setAttribute("transform", tm); });
          hero.style.clipPath = b >= 1 ? "none" : "polygon(50% 50%, 50% 50%, 50% 50%)";
        }
      }
      fulls.forEach(function (f) {
        var r = f.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, 1 - (r.top + r.height / 2) / (vh + r.height)));
        f.style.setProperty("--z", (1 + p * 0.05).toFixed(3));
      });
      statements.forEach(function (s) {
        var r = s.el.getBoundingClientRect();
        // 0 quand le haut de la phrase entre dans le tiers bas de l'écran, 1 quand il atteint le tiers haut
        var p = Math.max(0, Math.min(1, (vh * 0.78 - r.top) / (vh * 0.45)));
        var n = Math.round(p * s.words.length);
        s.words.forEach(function (w, i) { w.classList.toggle("on", i < n); });
      });
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("resize", onScroll); onScroll();

  // 7. En-tête : disparaît en descendant, revient dès qu'on remonte
  var header = document.querySelector(".site-header"), last = window.scrollY;
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    if (header && !document.querySelector(".nav.open")) header.classList.toggle("hide", y > last && y > 160);
    last = y;
  }, { passive: true });
})();

/* Sélecteur de langue : panneau flottant, fermé au clic ailleurs ou à Échap */
(function () {
  var dd = document.querySelector(".lang-dd"); if (!dd) return;
  var btn = dd.querySelector(".lang-btn"), menu = dd.querySelector(".lang-menu");
  function set(open) { btn.setAttribute("aria-expanded", open); menu.hidden = !open; }
  btn.addEventListener("click", function (e) { e.stopPropagation(); set(menu.hidden); });
  document.addEventListener("click", function (e) { if (!dd.contains(e.target)) set(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
})();

/* Sous-menus de navigation : se referment au clic sur un lien (ancre de la même page comprise) et se réarment au prochain survol */
(function () {
  document.querySelectorAll(".nav-item").forEach(function (item) {
    var sub = item.querySelector(".sub"); if (!sub) return;
    sub.addEventListener("click", function (e) { if (e.target.closest("a")) { item.classList.add("closed"); if (document.activeElement) document.activeElement.blur(); } });
    item.addEventListener("mouseleave", function () { item.classList.remove("closed"); });
  });
  var lm = document.querySelector(".lang-menu");
  if (lm) lm.addEventListener("click", function (e) { if (e.target.closest("a")) { lm.hidden = true; } });
})();

/* Formulaire : chaque <select> est habillé en menu flottant (même dessin que le sélecteur de langue) ; le select natif reste la source de vérité */
(function () {
  var selects = document.querySelectorAll(".form select"); if (!selects.length) return;
  var open = null;
  function closeAll() { if (open) { open.menu.hidden = true; open.btn.setAttribute("aria-expanded", "false"); open = null; } }
  selects.forEach(function (sel) {
    var wrap = document.createElement("div"); wrap.className = "dd";
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "dd-btn"; btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
    var menu = document.createElement("ul"); menu.className = "dd-menu"; menu.hidden = true; menu.setAttribute("role", "listbox");
    function render() {
      btn.textContent = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : "";
      menu.innerHTML = "";
      Array.prototype.forEach.call(sel.options, function (o, i) {
        var li = document.createElement("li"); li.setAttribute("role", "option"); li.textContent = o.text;
        if (i === sel.selectedIndex) li.setAttribute("aria-selected", "true");
        li.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); sel.selectedIndex = i; sel.dispatchEvent(new Event("change")); render(); closeAll(); btn.blur(); });
        menu.appendChild(li);
      });
    }
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); var was = open === state; closeAll(); if (!was) { menu.hidden = false; btn.setAttribute("aria-expanded", "true"); open = state; } });
    var state = { btn: btn, menu: menu };
    sel.classList.add("visually-hidden"); sel.tabIndex = -1;
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(btn); wrap.appendChild(menu); wrap.appendChild(sel);
    sel.addEventListener("change", render); render();
    document.addEventListener("form:prefilled", render);
  });
  document.addEventListener("click", closeAll);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });
})();

/* Consentement cookies : rien n'est chargé avant l'accord ; choix conservé 6 mois ; analytics (GA4) seulement si un identifiant est configuré */
(function () {
  var box = document.getElementById("consent"); if (!box) return;
  var KEY = "pyr_consent";
  function read() { try { var m = document.cookie.match(/(?:^|; )pyr_consent=([^;]*)/); return m ? m[1] : null; } catch (e) { return null; } }
  function write(v) { try { document.cookie = KEY + "=" + v + "; max-age=" + 180 * 24 * 3600 + "; path=/; SameSite=Lax"; } catch (e) {} }
  function loadAnalytics() {
    var id = window.PYR && window.PYR.ga; if (!id || window.__ga) return; window.__ga = true;
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + id; document.head.appendChild(s);
    window.dataLayer = window.dataLayer || []; function gtag() { dataLayer.push(arguments); } window.gtag = gtag;
    gtag("js", new Date()); gtag("config", id, { anonymize_ip: true });
  }
  function show() { box.hidden = false; } function hide() { box.hidden = true; }
  var c = read();
  if (c === "accept") loadAnalytics(); else if (c !== "reject") show();
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-consent]"); if (!b) return;
    var a = b.getAttribute("data-consent");
    if (a === "open") { e.preventDefault(); show(); return; }
    write(a); hide(); if (a === "accept") loadAnalytics();
  });
})();
