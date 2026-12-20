/* Places list, place detail pages and the trip budget planner. Everything runs in the browser; no server or database.
   Budget figures are indicative estimates from js/places-data.js. All text is inserted with textContent. */
(function () {
  "use strict";
  var D = window.KT_PLACES; if (!D) return;
  var T = D.templates, LIST = D.list, BY = {};
  LIST.forEach(function (p) { BY[p.id] = p; });
  var TIERS = ["Budget", "Comfort", "Luxury"], KEYS = [["stay", "Stay"], ["food", "Food"], ["move", "Local transport"], ["do", "Entry and activities"]];
  var CATS = [["all", "All"], ["heritage", "Heritage"], ["nature", "Nature"], ["hills", "Hills"], ["wildlife", "Wildlife"], ["beach", "Beaches"], ["pilgrim", "Pilgrimage"], ["adventure", "Adventure"], ["city", "Cities"]];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function rs(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }
  function parts(p, tier) {                                   // per person per day, with this place's overrides applied
    var t = T[p.bt], o = p.bx || {}, r = {};
    KEYS.forEach(function (k) { r[k[0]] = (o[k[0]] || t[k[0]])[tier]; });
    r.total = r.stay + r.food + r.move + r.do; return r;
  }
  function firstNum(s) { var m = /\d+/.exec(s || ""); return m ? +m[0] : 1; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------- picture: your own photo first, then Wikipedia, then a drawn landscape ---------- */
  var NS = "http://www.w3.org/2000/svg";
  function art(name) {
    var h = hash(name), hue = [345, 352, 338, 20, 36][h % 5];
    function s(t, a) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); return e; }
    var v = s("svg", { viewBox: "0 0 320 200", preserveAspectRatio: "xMidYMid slice", role: "img", "aria-label": name });
    var d = s("defs", {}), g = s("linearGradient", { id: "pg" + h, x1: 0, y1: 0, x2: 0, y2: 1 });
    g.appendChild(s("stop", { offset: "0", "stop-color": "hsl(" + hue + ",55%,22%)" })); g.appendChild(s("stop", { offset: "1", "stop-color": "hsl(" + ((hue + 25) % 360) + ",40%,70%)" }));
    d.appendChild(g); v.appendChild(d); v.appendChild(s("rect", { width: 320, height: 200, fill: "url(#pg" + h + ")" }));
    v.appendChild(s("circle", { cx: 50 + (h % 220), cy: 55, r: 16, fill: "rgba(255,240,200,.85)" }));
    for (var l = 0; l < 3; l++) { var pts = "0,200", x = 0, hh = h >>> l; while (x <= 340) { pts += " " + x + "," + (120 + l * 20 - ((hh = Math.imul(hh, 1103515245) + 12345 >>> 0) % 60)); x += 40 + (hh % 20); } v.appendChild(s("polygon", { points: pts + " 320,200", fill: "hsla(" + (hue + 10) + ",35%," + (30 - l * 9) + "%,.85)" })); }
    return v;
  }
  var CK = "kt_wiki_p1", cache = {};
  try { cache = JSON.parse(localStorage.getItem(CK) || "{}"); } catch (e) {}
  function save() { try { localStorage.setItem(CK, JSON.stringify(cache)); } catch (e) {} }
  function wiki(p) {
    var hit = cache[p.id]; if (hit && Date.now() - hit.t < 7 * 864e5) return Promise.resolve(hit.v);
    return fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(p.w.replace(/ /g, "_")), { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        var img = j.thumbnail && j.thumbnail.source; if (img) img = img.replace(/\/\d+px-/, "/1000px-");
        var v = { img: img, url: j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page, extract: (j.extract || "").slice(0, 380) };
        cache[p.id] = { t: Date.now(), v: v }; save(); return v;
      });
  }
  function picture(p, box, cap) {
    box.textContent = "";
    if (p.img) { var im = document.createElement("img"); im.src = "images/" + p.img; im.alt = p.n; im.decoding = "async"; box.appendChild(im); if (cap) cap.textContent = ""; return; }
    box.appendChild(art(p.n));
    if (!p.w) return;
    wiki(p).then(function (v) {
      if (v.img) { var im = document.createElement("img"); im.alt = p.n + " (photo from Wikipedia)"; im.referrerPolicy = "no-referrer"; im.decoding = "async";
        im.addEventListener("load", function () { box.textContent = ""; box.appendChild(im); }); im.src = v.img; }
      if (cap && v.url) { cap.textContent = ""; var a = el("a", "", "Photo and summary: Wikipedia"); a.href = v.url; a.target = "_blank"; a.rel = "noopener noreferrer"; cap.appendChild(a); }
    }).catch(function () { /* offline or no article: keep the drawing */ });
  }
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.__go(); } }); }, { rootMargin: "250px" }) : null;
  function lazy(node, fn) { node.__go = fn; if (io) io.observe(node); else fn(); }

  /* ---------- places.html ---------- */
  var grid = document.getElementById("placeGrid");
  if (grid) {
    var q = document.getElementById("placeSearch"), sortSel = document.getElementById("placeSort"), count = document.getElementById("placeCount"), chips = document.getElementById("placeChips"), cat = "all";
    var param = new URLSearchParams(location.search); if (param.get("cat")) cat = param.get("cat"); if (param.get("q")) q.value = param.get("q");
    CATS.forEach(function (c) { var b = el("button", "chip", c[1]); b.type = "button"; b.setAttribute("aria-pressed", String(c[0] === cat)); b.addEventListener("click", function () { cat = c[0]; Array.prototype.forEach.call(chips.children, function (o) { o.setAttribute("aria-pressed", String(o === b)); }); render(); }); chips.appendChild(b); });
    var render = function () {
      var term = q.value.trim().toLowerCase();
      var list = LIST.filter(function (p) { return (cat === "all" || p.cat.indexOf(cat) !== -1) && (!term || (p.n + " " + p.reg + " " + p.tag + " " + p.cat.join(" ")).toLowerCase().indexOf(term) !== -1); });
      var s = sortSel.value;
      if (s === "low") list.sort(function (a, b) { return parts(a, 0).total - parts(b, 0).total; });
      else if (s === "high") list.sort(function (a, b) { return parts(b, 0).total - parts(a, 0).total; });
      else list.sort(function (a, b) { return a.n.localeCompare(b.n); });
      grid.textContent = "";
      list.forEach(function (p) {
        var w = el("div", "reveal in"), c = el("article", "card place"), media = el("div", "trek-media"), cp = el("p", "wiki");
        media.appendChild(art(p.n)); media.appendChild(el("span", "badge", p.reg)); c.appendChild(media);
        var a = el("a", "", p.n); a.href = "place.html?id=" + p.id; var h = el("h3"); h.appendChild(a); c.appendChild(h);
        c.appendChild(el("p", "", p.tag));
        c.appendChild(el("p", "price", "From " + rs(parts(p, 0).total) + " per person per day"));
        var tg = el("div", "tags"); p.cat.forEach(function (k) { tg.appendChild(el("span", "tag", k)); }); c.appendChild(tg);
        var more = el("a", "", "Details and budget"); more.href = "place.html?id=" + p.id; c.appendChild(more); c.appendChild(cp);
        w.appendChild(c); grid.appendChild(w);
        lazy(c, function () { var box = document.createElement("div"); picture(p, box, null); var m = c.querySelector(".trek-media"); var old = m.querySelector("svg"); /* swap when the photo is ready */
          var obs = new MutationObserver(function () { var im = box.querySelector("img"); if (im) { if (old) old.remove(); m.insertBefore(im, m.firstChild); obs.disconnect(); } }); obs.observe(box, { childList: true }); var im0 = box.querySelector("img"); if (im0) { if (old) old.remove(); m.insertBefore(im0, m.firstChild); } });
      });
      count.textContent = list.length + " of " + LIST.length + " places";
      if (!list.length) grid.appendChild(el("p", "sub", "No places match. Try clearing the search."));
      if (window.KT_bindTilt) window.KT_bindTilt(grid);
    };
    q.addEventListener("input", render); sortSel.addEventListener("change", render); render();
  }

  /* ---------- place.html ---------- */
  var detail = document.getElementById("placeDetail");
  if (detail) {
    var id = new URLSearchParams(location.search).get("id"), p = BY[id];
    if (!p) { detail.appendChild(el("p", "sub", "That place was not found. ")); var back = el("a", "btn", "See all places"); back.href = "places.html"; detail.appendChild(back); }
    else {
      document.title = p.n + " — Karnataka Tourism";
      var set = function (i, t) { var e = document.getElementById(i); if (e) e.textContent = t; };
      set("pdName", p.n); set("pdKn", p.kn); set("pdTag", p.tag); set("pdAbout", p.about); set("pdBest", p.best); set("pdDays", p.days + " days"); set("pdReg", p.reg); set("pdFrom", p.from); set("pdTip", p.tip);
      var see = document.getElementById("pdSee"); p.see.forEach(function (s) { see.appendChild(el("li", "", s)); });
      picture(p, document.getElementById("pdPhoto"), document.getElementById("pdCredit"));
      if (p.w) wiki(p).then(function (v) { if (v.extract) { var e = document.getElementById("pdWiki"); e.textContent = v.extract + (v.extract.length >= 380 ? "…" : ""); } }).catch(function () {});
      var tbl = document.getElementById("pdBudget"), calc = { days: document.getElementById("pdDaysIn"), people: document.getElementById("pdPeopleIn"), out: document.getElementById("pdTotals") };
      var drawBudget = function () {
        tbl.textContent = ""; var hr = el("tr"); hr.appendChild(el("th", "", "Per person per day")); TIERS.forEach(function (t) { hr.appendChild(el("th", "", t)); }); tbl.appendChild(hr);
        KEYS.forEach(function (k) { var r = el("tr"); r.appendChild(el("th", "", k[1])); [0, 1, 2].forEach(function (i) { r.appendChild(el("td", "", rs(parts(p, i)[k[0]]))); }); tbl.appendChild(r); });
        var tr = el("tr", "tot"); tr.appendChild(el("th", "", "Total per day")); [0, 1, 2].forEach(function (i) { tr.appendChild(el("td", "", rs(parts(p, i).total))); }); tbl.appendChild(tr);
        var gr = el("tr"); gr.appendChild(el("th", "", "Getting there from Bengaluru (return)")); [0, 1, 2].forEach(function (i) { gr.appendChild(el("td", "", p.reach[i] ? rs(p.reach[i]) : "Not applicable")); }); tbl.appendChild(gr);
        var d = Math.max(1, Math.min(30, +calc.days.value || 1)), n = Math.max(1, Math.min(20, +calc.people.value || 1)); calc.out.textContent = "";
        TIERS.forEach(function (t, i) { var per = parts(p, i).total * d * (n === 1 ? 1 : 1) + p.reach[i]; var stayExtra = n === 1 ? parts(p, i).stay * d * 0.6 : 0; var tot = (per + stayExtra) * n;
          var li = el("li"); li.appendChild(el("strong", "", t + ": " + rs(tot))); li.appendChild(el("span", "", " for " + n + (n === 1 ? " traveller" : " travellers") + ", " + d + (d === 1 ? " day" : " days") + " (" + rs(per + stayExtra) + " each)")); calc.out.appendChild(li); });
      };
      calc.days.value = firstNum(p.days); calc.days.addEventListener("input", drawBudget); calc.people.addEventListener("input", drawBudget); drawBudget();
      var add = document.getElementById("pdPlan"); add.href = "budget.html#p=" + p.id + ":" + firstNum(p.days);
      var rel = document.getElementById("pdRelated"); LIST.filter(function (o) { return o.id !== p.id && o.cat.some(function (c) { return p.cat.indexOf(c) !== -1; }); }).slice(0, 3).forEach(function (o) { var a = el("a", "chip", o.n); a.href = "place.html?id=" + o.id; rel.appendChild(a); });
    }
  }

  /* ---------- budget.html ---------- */
  var app = document.getElementById("budgetApp");
  if (app) {
    var sel = {}, tier = 1, people = 2, travel = true, buffer = true;
    var list = document.getElementById("bpList"), out = document.getElementById("bpOut"), bar = document.getElementById("bpBar"), legend = document.getElementById("bpLegend"), sum = document.getElementById("bpSum");
    var PRESETS = [["Heritage circuit", "hampi:3,badami:2,pattadakal-aihole:1"], ["Coast road trip", "mangaluru:1,udupi:1,murudeshwar:1,gokarna:2"], ["Wildlife weekend", "kabini:2,bandipur:1"], ["Mysuru weekend", "mysuru:2,srirangapatna:1"], ["Western Ghats escape", "chikmagalur:2,sakleshpur:1,coorg:2"]];
    function readHash() {
      var h = new URLSearchParams(location.hash.slice(1)); sel = {};
      (h.get("p") || "").split(",").forEach(function (x) { var a = x.split(":"); if (BY[a[0]]) sel[a[0]] = Math.max(1, Math.min(14, +a[1] || 1)); });
      if (h.get("s") != null) tier = Math.max(0, Math.min(2, +h.get("s") || 0)); if (h.get("n")) people = Math.max(1, Math.min(20, +h.get("n") || 1));
      if (h.get("t") != null) travel = h.get("t") !== "0"; if (h.get("b") != null) buffer = h.get("b") !== "0";
    }
    function writeHash() { var p = Object.keys(sel).map(function (k) { return k + ":" + sel[k]; }).join(","); history.replaceState(null, "", "#p=" + p + "&s=" + tier + "&n=" + people + "&t=" + (travel ? 1 : 0) + "&b=" + (buffer ? 1 : 0)); }
    var pi = document.getElementById("bpPeople"), tierBox = document.getElementById("bpTier"), tg = document.getElementById("bpTravel"), bf = document.getElementById("bpBuffer"), pre = document.getElementById("bpPresets");
    TIERS.forEach(function (t, i) { var l = el("label", "radio"); var r = document.createElement("input"); r.type = "radio"; r.name = "tier"; r.value = i; r.addEventListener("change", function () { tier = i; calc(); }); l.appendChild(r); l.appendChild(el("span", "", t)); tierBox.appendChild(l); });
    PRESETS.forEach(function (x) { var b = el("button", "chip", x[0]); b.type = "button"; b.addEventListener("click", function () { sel = {}; x[1].split(",").forEach(function (s) { var a = s.split(":"); sel[a[0]] = +a[1]; }); drawList(); calc(); }); pre.appendChild(b); });
    var drawList = function () {
      list.textContent = "";
      LIST.slice().sort(function (a, b) { return a.n.localeCompare(b.n); }).forEach(function (p) {
        var row = el("div", "bp-row"), l = el("label", "bp-pick"), c = document.createElement("input"); c.type = "checkbox"; c.checked = !!sel[p.id];
        var d = document.createElement("input"); d.type = "number"; d.min = 1; d.max = 14; d.value = sel[p.id] || firstNum(p.days); d.disabled = !c.checked; d.setAttribute("aria-label", "Days in " + p.n);
        c.addEventListener("change", function () { if (c.checked) sel[p.id] = +d.value || 1; else delete sel[p.id]; d.disabled = !c.checked; row.classList.toggle("on", c.checked); calc(); });
        d.addEventListener("input", function () { if (sel[p.id]) { sel[p.id] = Math.max(1, Math.min(14, +d.value || 1)); calc(); } });
        l.appendChild(c); l.appendChild(el("span", "", p.n)); row.appendChild(l); row.appendChild(d); row.appendChild(el("small", "", "days")); row.classList.toggle("on", c.checked); list.appendChild(row);
      });
    };
    var COLORS = ["#4a0f1c", "#e0a526", "#9b3d4f", "#7a5c2e", "#b8b09c"], NAMES = ["Stay", "Food", "Local transport", "Entry and activities", "Getting there"];
    /* When the FastAPI server is running, its /api/budget total replaces the local one (same maths); on a static host nothing changes. */
    var apiUp = null, seq = 0;
    function askServer(node, ids, local) {
      var my = ++seq; if (apiUp === false || location.protocol === "file:") return;
      fetch("/api/budget", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stops: ids.map(function (k) { return { place: k, days: sel[k] }; }), travellers: people, style: TIERS[tier].toLowerCase(), include_travel: travel, buffer: buffer }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) { apiUp = true; if (my === seq && node.isConnected) { node.textContent = rs(j.group_total); node.setAttribute("title", "Calculated by the Karnataka Tourism API"); } })
        .catch(function () { apiUp = false; });
    }
    var calc = function () {
      people = Math.max(1, Math.min(20, +pi.value || 1)); travel = tg.checked; buffer = bf.checked;
      Array.prototype.forEach.call(tierBox.querySelectorAll("input"), function (r) { r.checked = +r.value === tier; });
      var ids = Object.keys(sel), tot = [0, 0, 0, 0, 0], days = 0; out.textContent = "";
      var head = el("tr"); ["Place", "Days", "Stay", "Food", "Local transport", "Entry and activities", "Getting there", "Per person"].forEach(function (h) { head.appendChild(el("th", "", h)); }); out.appendChild(head);
      ids.forEach(function (k) {
        var p = BY[k], d = sel[k], pr = parts(p, tier), v = [pr.stay * d * (people === 1 ? 1.6 : 1), pr.food * d, pr.move * d, pr.do * d, travel ? p.reach[tier] : 0];
        v.forEach(function (x, i) { tot[i] += x; }); days += d;
        var r = el("tr"); var th = el("th"); var a = el("a", "", p.n); a.href = "place.html?id=" + p.id; th.appendChild(a); r.appendChild(th); r.appendChild(el("td", "", String(d)));
        v.forEach(function (x) { r.appendChild(el("td", "", rs(x))); }); r.appendChild(el("td", "", rs(v.reduce(function (a, b) { return a + b; }, 0)))); out.appendChild(r);
      });
      var per = tot.reduce(function (a, b) { return a + b; }, 0), buf = buffer ? per * 0.1 : 0, finalPer = per + buf, group = finalPer * people;
      if (buffer && ids.length) { var br = el("tr"); br.appendChild(el("th", "", "Buffer for extras (10%)")); br.appendChild(el("td")); for (var i = 0; i < 5; i++) br.appendChild(el("td")); br.appendChild(el("td", "", rs(buf))); out.appendChild(br); }
      sum.textContent = "";
      if (!ids.length) { sum.appendChild(el("p", "sub", "Pick one or more places on the left, or start with a ready-made trip above.")); bar.textContent = ""; legend.textContent = ""; writeHash(); return; }
      var big = el("p", "big", rs(group)); sum.appendChild(big); askServer(big, ids, group);
      sum.appendChild(el("p", "", "Total for " + people + (people === 1 ? " traveller" : " travellers") + " over " + days + (days === 1 ? " day" : " days") + " on the " + TIERS[tier].toLowerCase() + " plan."));
      sum.appendChild(el("p", "", rs(finalPer) + " per person, about " + rs(finalPer / days) + " per person per day."));
      if (people === 1) sum.appendChild(el("p", "note", "Solo travellers pay a single-room supplement, which is included."));
      bar.textContent = ""; legend.textContent = "";
      tot.forEach(function (x, i) { if (x <= 0) return; var s = el("i"); s.style.setProperty("flex-grow", String(x)); s.style.setProperty("background", COLORS[i]); s.setAttribute("title", NAMES[i] + ": " + rs(x)); bar.appendChild(s);
        var li = el("li"), sw = el("b"); sw.style.setProperty("background", COLORS[i]); li.appendChild(sw); li.appendChild(el("span", "", NAMES[i] + " " + Math.round(x / per * 100) + "%")); legend.appendChild(li); });
      writeHash();
    };
    readHash(); pi.value = people; tg.checked = travel; bf.checked = buffer; drawList(); calc();
    var tripId = new URLSearchParams(location.search).get("trip");
    if (tripId && /^[\w-]{4,16}$/.test(tripId)) fetch("/api/trips/" + tripId).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (t) {
      sel = {}; t.stops.forEach(function (s) { if (BY[s.place]) sel[s.place] = Math.max(1, Math.min(14, +s.days || 1)); });
      tier = Math.max(0, TIERS.map(function (x) { return x.toLowerCase(); }).indexOf(t.style)); people = t.travellers; travel = !!t.include_travel; buffer = !!t.buffer;
      pi.value = people; tg.checked = travel; bf.checked = buffer; drawList(); calc(); apiUp = true;
    }).catch(function () { var n = el("p", "note", "That saved plan was not found. It may have been removed."); sum.parentNode.insertBefore(n, sum); });
    pi.addEventListener("input", calc); tg.addEventListener("change", calc); bf.addEventListener("change", calc);
    document.getElementById("bpCopy").addEventListener("click", function () {
      var b = this, ids = Object.keys(sel); if (!ids.length) { b.textContent = "Pick a place first"; return; }
      var copy = function (url) { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { b.textContent = "Link copied"; }, function () { b.textContent = "Copy the address bar link"; }); };
      if (apiUp === false || location.protocol === "file:") return copy(location.href);          // static host: the link itself carries the plan
      fetch("/api/trips", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stops: ids.map(function (k) { return { place: k, days: sel[k] }; }), travellers: people, style: TIERS[tier].toLowerCase(), include_travel: travel, buffer: buffer }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (r) { var u = location.origin + location.pathname + "?trip=" + r.id; history.replaceState(null, "", u); copy(u); })
        .catch(function () { copy(location.href); });
    });
    document.getElementById("bpPrint").addEventListener("click", function () { window.print(); });
    window.addEventListener("hashchange", function () { readHash(); pi.value = people; tg.checked = travel; bf.checked = buffer; drawList(); calc(); });
  }
})();
