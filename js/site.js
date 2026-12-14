// brenovit.github.io: timeline progress, reveal on scroll, live GitHub stats.
(function () {
  "use strict";

  var USER = "brenovit";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- reveal chapters and cards as they scroll in ---------- */
  var revealables = document.querySelectorAll(".chapter, .project, .cabinet");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -10% 0px" });
    revealables.forEach(function (el) { el.classList.add("reveal"); io.observe(el); });
  }

  /* ---------- Salvador → Utrecht route follows the timeline scroll ---------- */
  var timeline = document.querySelector(".timeline");
  var fill = document.getElementById("routeFill");
  var plane = document.getElementById("routePlane");
  function updateRoute() {
    if (!timeline) return;
    var r = timeline.getBoundingClientRect();
    var vh = window.innerHeight;
    var progress = (vh * 0.6 - r.top) / r.height;
    progress = Math.max(0, Math.min(1, progress));
    // The plane travels inside the track, so it never overlaps the "Utrecht, NL" label.
    var travel = fill.parentNode.clientWidth - plane.offsetWidth;
    var x = progress * travel;
    fill.style.width = (x + plane.offsetWidth / 2) + "px";
    plane.style.left = x + "px";
  }

  /* ---------- top bar: blend colours with the section underneath, highlight the section in view ---------- */
  var topbar = document.querySelector(".topbar");
  var THEMES = {               // background rgb, ink, accent
    top:       [[243, 237, 226], [29, 27, 24], [224, 87, 31]],
    story:     [[243, 237, 226], [29, 27, 24], [224, 87, 31]],
    timeline:  [[235, 227, 212], [29, 27, 24], [224, 87, 31]],
    dashboard: [[18, 20, 23], [230, 237, 243], [126, 231, 135]],
    arcade:    [[7, 6, 13], [233, 230, 255], [255, 79, 216]]
  };
  var sections = Object.keys(THEMES).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var navLinks = {};
  document.querySelectorAll('.topbar nav a[href^="#"]').forEach(function (a) { navLinks[a.getAttribute("href").slice(1)] = a; });

  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }
  function rgb(c) { return "rgb(" + c.join(",") + ")"; }
  function lum(c) { return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000; }

  function updateBar() {
    var barH = topbar.offsetHeight;
    document.documentElement.style.setProperty("--topbar-h", barH + "px");
    var vh = window.innerHeight, blend = 90;

    // Colours: the section under the bar, fading into the next one over the last `blend` px.
    var cur = 0;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= barH) cur = i;
    }
    var a = THEMES[sections[cur].id], b = a, t = 0;
    var next = sections[cur + 1];
    if (next) {
      var dist = next.getBoundingClientRect().top - barH;
      if (dist < blend) { b = THEMES[next.id]; t = 1 - Math.max(0, dist) / blend; }
    }
    var bg = mix(a[0], b[0], t), acc = mix(a[2], b[2], t);
    // Ink flips with the blended background so the menu stays readable mid-blend.
    var dark = (bg[0] * 299 + bg[1] * 587 + bg[2] * 114) / 1000 < 128;
    var ink = dark ? (lum(a[0]) < 128 ? a[1] : b[1]) : (lum(a[0]) >= 128 ? a[1] : b[1]);
    if (!dark && lum(acc) > 170) acc = [224, 87, 31];
    topbar.style.setProperty("--bar-bg", bg.join(","));
    topbar.style.setProperty("--bar-ink", rgb(ink));
    topbar.style.setProperty("--bar-accent", rgb(acc));
    topbar.style.setProperty("--bar-rule", dark ? "rgba(255,255,255,.12)" : "rgba(29,27,24,.14)");

    // Highlight: each link's weight is how much of the viewport its section fills.
    var weights = {}, max = 0;
    Object.keys(navLinks).forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      var r = el.getBoundingClientRect();
      var seen = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, barH));
      var w = seen / (vh - barH);                 // share of the screen this section fills
      weights[id] = w; if (w > max) max = w;
    });
    Object.keys(navLinks).forEach(function (id) {
      var w = max > 0 ? Math.pow((weights[id] || 0) / max, 3) : 0;   // sharpen so one link leads
      if ((weights[id] || 0) < 0.15) w = 0;
      navLinks[id].style.setProperty("--w", w.toFixed(3));
      if (w > 0.99) navLinks[id].setAttribute("aria-current", "true"); else navLinks[id].removeAttribute("aria-current");
    });
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { updateRoute(); updateBar(); ticking = false; }); }
  }, { passive: true });
  window.addEventListener("resize", function () { updateRoute(); updateBar(); });
  updateBar();
  updateRoute();

  /* ---------- live GitHub dashboard ---------- */
  var LANG_COLORS = {
    Java: "#e76f00", TypeScript: "#3178c6", JavaScript: "#f1e05a", Kotlin: "#a97bff",
    Svelte: "#ff3e00", Python: "#3572a5", "C#": "#9b6bd6", HTML: "#e34c26", CSS: "#663399",
    Shell: "#89e051", Dart: "#00b4ab", GDScript: "#478cbf", Vue: "#41b883", Go: "#00add8"
  };
  var CACHE_KEY = "brenovit-gh-v1";
  var CACHE_MS = 60 * 60 * 1000;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function getJSON(url) {
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  function timeAgo(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    var units = [["y", 31536000], ["mo", 2592000], ["d", 86400], ["h", 3600], ["m", 60]];
    for (var i = 0; i < units.length; i++) {
      var n = Math.floor(s / units[i][1]);
      if (n >= 1) return n + units[i][0] + " ago";
    }
    return "just now";
  }
  function countUp(el, to) {
    if (typeof to !== "number" || isNaN(to)) { el.textContent = "–"; return; }
    if (reduceMotion) { el.textContent = to; return; }
    var start = performance.now(), dur = 900;
    (function step(t) {
      var p = Math.min(1, (t - start) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }

  function render(data) {
    var u = data.user, repos = data.repos, events = data.events;
    countUp($("statRepos"), u.public_repos);
    countUp($("statFollowers"), u.followers);
    $("statSince").textContent = new Date(u.created_at).getFullYear();

    // Languages across own (non-fork) public repos, weighted by repo count
    var tally = {}, total = 0;
    repos.forEach(function (r) {
      if (r.fork || !r.language) return;
      tally[r.language] = (tally[r.language] || 0) + 1; total++;
    });
    var langs = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; });
    var top = langs.slice(0, 5), other = langs.slice(5).reduce(function (s, l) { return s + tally[l]; }, 0);
    var bar = $("langBar"), legend = $("langLegend");
    bar.innerHTML = ""; legend.innerHTML = "";
    var parts = top.map(function (l) { return [l, tally[l], LANG_COLORS[l] || "#8b949e"]; });
    if (other) parts.push(["Other", other, "#484f58"]);
    parts.forEach(function (p) {
      var pct = total ? (p[1] / total * 100) : 0;
      var seg = document.createElement("span");
      seg.style.background = p[2]; seg.style.width = pct + "%"; seg.title = p[0];
      bar.appendChild(seg);
      legend.insertAdjacentHTML("beforeend",
        '<li><i style="background:' + p[2] + '"></i>' + esc(p[0]) + "<b>" + Math.round(pct) + "%</b></li>");
    });
    bar.setAttribute("aria-label", parts.map(function (p) { return p[0] + " " + Math.round(p[1] / total * 100) + "%"; }).join(", "));

    // Latest pushes, newest first, one line per repo
    var feed = $("feed"), seen = {}, rows = [];
    events.forEach(function (e) {
      if (e.type !== "PushEvent" && e.type !== "CreateEvent") return;
      if (seen[e.repo.name] || rows.length >= 6) return;
      seen[e.repo.name] = true;
      var verb = e.type === "PushEvent" ? "pushed to" : "created";
      rows.push('<li><time datetime="' + esc(e.created_at) + '">' + timeAgo(e.created_at) + "</time><span>" + verb +
        ' <a href="https://github.com/' + esc(e.repo.name) + '">' + esc(e.repo.name.replace(USER + "/", "")) + "</a></span></li>");
    });
    if (!rows.length) {
      repos.slice().sort(function (a, b) { return new Date(b.pushed_at) - new Date(a.pushed_at); })
        .slice(0, 6).forEach(function (r) {
          rows.push('<li><time datetime="' + esc(r.pushed_at) + '">' + timeAgo(r.pushed_at) + '</time><span>pushed to <a href="' +
            esc(r.html_url) + '">' + esc(r.name) + "</a></span></li>");
        });
    }
    feed.innerHTML = rows.join("") || '<li class="muted">Quiet week. Probably gaming.</li>';
  }

  function fail() {
    $("dashNote").hidden = false;
    $("feed").innerHTML = '<li class="muted">Couldn\'t reach GitHub. <a href="https://github.com/' + USER + '">See the profile</a>.</li>';
  }

  function load() {
    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached && Date.now() - cached.at < CACHE_MS) { render(cached.data); return; }
    } catch (e) { /* ignore storage errors */ }
    var base = "https://api.github.com/users/" + USER;
    Promise.all([
      getJSON(base),
      getJSON(base + "/repos?per_page=100&sort=pushed"),
      getJSON(base + "/events/public?per_page=50").catch(function () { return []; })
    ]).then(function (res) {
      var data = {
        user: { public_repos: res[0].public_repos, followers: res[0].followers, created_at: res[0].created_at },
        repos: res[1].map(function (r) {
          return { name: r.name, fork: r.fork, language: r.language, pushed_at: r.pushed_at, html_url: r.html_url };
        }),
        events: res[2].map(function (e) {
          return { type: e.type, created_at: e.created_at, repo: { name: e.repo.name } };
        })
      };
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) { /* full */ }
      render(data);
    }).catch(fail);
  }

  var dash = document.getElementById("dashboard");
  if ("IntersectionObserver" in window) {
    var dio = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { dio.disconnect(); load(); }
    }, { rootMargin: "400px 0px" });
    dio.observe(dash);
  } else {
    load();
  }
})();
