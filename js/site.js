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
    var pct = (progress * 100).toFixed(2) + "%";
    fill.style.width = pct;
    plane.style.left = pct;
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { updateRoute(); ticking = false; }); }
  }, { passive: true });
  window.addEventListener("resize", updateRoute);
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
