/* Karnataka map: an animated 3D map built from the real state outline and district borders (three.js), and an animated flat SVG
   map of the same data that works without WebGL. Borders come from js/karnataka-geo.js (approximate, simplified).
   boot3d.js calls window.KT_startMap(THREE) once three.js has loaded. */
(function () {
  "use strict";
  var stage = document.getElementById("mapStage"); if (!stage || !window.KT_PLACES) return;
  var PLACES = window.KT_PLACES.list.filter(function (p) { return p.ll; }), T = window.KT_PLACES.templates, GEO = window.KT_GEO;
  var OUT = GEO ? GEO.state : [[74.45, 16.6], [75.5, 17.0], [76.55, 17.95], [77.2, 18.4], [77.65, 18.2], [77.45, 16.95], [77.65, 15.8], [77.2, 14.7], [78.1, 13.75], [78.55, 13.3], [77.85, 12.5], [77.45, 11.75], [76.55, 11.62], [75.75, 11.95], [75.3, 12.65], [74.65, 13.3], [74.2, 14.7], [74.25, 15.7]];
  var DIST = GEO ? GEO.districts : [];
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var LON0 = 76.3, LAT0 = 15.0, COSL = Math.cos(15 * Math.PI / 180), BLR = null;
  PLACES.forEach(function (p) { if (p.id === "bengaluru") BLR = p; });
  function X(lon) { return (lon - LON0) * COSL; }
  function Y(lat) { return lat - LAT0; }
  function from(p) { var t = T[p.bt], o = p.bx || {}; return (o.stay || t.stay)[0] + (o.food || t.food)[0] + (o.move || t.move)[0] + (o.do || t.do)[0]; }
  function rs(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var order = PLACES.slice().sort(function (a, b) { return b.ll[0] - a.ll[0]; });             // north to south: the order markers appear

  /* ---- accessible list under the map ---- */
  var list = document.getElementById("mapList");
  if (list) PLACES.slice().sort(function (a, b) { return a.n.localeCompare(b.n); }).forEach(function (p) { var a = el("a", "chip", p.n); a.href = "place.html?id=" + p.id; list.appendChild(a); });

  /* ---- tooltip card ---- */
  var tip = document.getElementById("mapTip"), tipA = tip && tip.querySelector("a"), tipS = tip && tip.querySelector("small");
  function showTip(p, x, y) {
    if (!tip) return; if (tipA.textContent !== p.n) { tipA.textContent = p.n; tipA.href = "place.html?id=" + p.id; tipS.textContent = p.reg + " · from " + rs(from(p)) + " per person a day"; }
    tip.hidden = false; var w = stage.clientWidth; tip.style.setProperty("left", Math.max(8, Math.min(w - tip.offsetWidth - 8, x - tip.offsetWidth / 2)) + "px"); tip.style.setProperty("top", Math.max(8, y - tip.offsetHeight - 18) + "px");
  }
  function hideTip() { if (tip) tip.hidden = true; }

  /* ---- animated SVG map ---- */
  var NS = "http://www.w3.org/2000/svg", svg = document.getElementById("mapSvg");
  if (svg) {
    var W = 520, H = 640, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    OUT.forEach(function (q) { var x = X(q[0]), y = Y(q[1]); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); });
    var k = Math.min((W - 60) / (maxx - minx), (H - 60) / (maxy - miny)), ox = (W - (maxx - minx) * k) / 2, oy = (H - (maxy - miny) * k) / 2;
    var sx = function (lon) { return ox + (X(lon) - minx) * k; }, sy = function (lat) { return H - oy - (Y(lat) - miny) * k; };
    var n = function (t, a) { var e = document.createElementNS(NS, t); for (var key in a) e.setAttribute(key, a[key]); return e; };
    var path = function (ring) { return "M" + ring.map(function (q) { return sx(q[0]).toFixed(1) + " " + sy(q[1]).toFixed(1); }).join("L") + "Z"; };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var gD = n("g", { class: "map-dists" }); DIST.forEach(function (d) { d.r.forEach(function (r) { gD.appendChild(n("path", { d: path(r), class: "map-dist" })); }); }); svg.appendChild(gD);
    svg.appendChild(n("path", { d: path(OUT), class: "map-fill" }));
    svg.appendChild(n("path", { d: path(OUT), class: "map-shape", pathLength: "1" }));
    var arc = n("path", { class: "map-arc", pathLength: "1", d: "M0 0" }); svg.appendChild(arc);
    var pos = function (p) { return [sx(p.ll[1]), sy(p.ll[0])]; };
    function drawArc(p) {
      if (!BLR || p === BLR) { arc.setAttribute("d", "M0 0"); return; }
      var a = pos(BLR), b = pos(p), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.28;
      arc.setAttribute("d", "M" + a[0] + " " + a[1] + "Q" + mx + " " + my + " " + b[0] + " " + b[1]); arc.classList.remove("go"); void arc.getBoundingClientRect(); arc.classList.add("go");
    }
    order.forEach(function (p, i) {
      var c = pos(p), a = n("a", { href: "place.html?id=" + p.id, class: "map-dot" });
      a.style.setProperty("--d", (2.2 + i * 0.05).toFixed(2) + "s");
      a.appendChild(n("circle", { cx: c[0], cy: c[1], r: 12, class: "hit" })); a.appendChild(n("circle", { cx: c[0], cy: c[1], r: 9, class: "ping" })); a.appendChild(n("circle", { cx: c[0], cy: c[1], r: 4.5, class: "dot" }));
      var t = n("title", {}); t.textContent = p.n; a.appendChild(t);
      var on = function () { var r = svg.getBoundingClientRect(), s = stage.getBoundingClientRect(); showTip(p, r.left - s.left + c[0] / W * r.width, r.top - s.top + c[1] / H * r.height); drawArc(p); };
      a.addEventListener("pointerenter", on); a.addEventListener("focus", on); svg.appendChild(a);
    });
    stage.addEventListener("pointerleave", function () { hideTip(); arc.setAttribute("d", "M0 0"); });
  }
  /* start the draw-on animation the first time the map scrolls into view */
  var sec = document.getElementById("map");
  if (sec) { var seen = function () { sec.classList.add("seen"); }; if (calm || !("IntersectionObserver" in window)) seen(); else { var so = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { seen(); so.disconnect(); } }, { threshold: 0.25 }); so.observe(stage); } }

  /* ---- three.js map ---- */
  window.KT_startMap = function (THREE) {
    var cv = document.getElementById("mapCanvas"); if (!cv) return;
    var renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; }   // no WebGL: keep the SVG map
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    scene.add(new THREE.AmbientLight(0x9a88b8, 1.0)); var sun = new THREE.DirectionalLight(0xffc88a, 1.7); sun.position.set(-4, 9, 6); scene.add(sun);
    var pivot = new THREE.Group(); scene.add(pivot);
    var flat = new THREE.Group(); flat.rotation.x = -Math.PI / 2; pivot.add(flat);                 // local x east, y north, z up
    var DEPTH = 0.3, pts2 = OUT.map(function (q) { return new THREE.Vector2(X(q[0]), Y(q[1])); });
    var geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts2), { depth: DEPTH, bevelEnabled: false });
    var slab = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a1c38, roughness: 0.8, metalness: 0.2 })); flat.add(slab);
    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 40), new THREE.LineBasicMaterial({ color: 0xf0a830, transparent: true, opacity: 0 })); flat.add(edges);
    /* the outline that draws itself */
    var oArr = []; OUT.forEach(function (q) { oArr.push(X(q[0]), Y(q[1]), DEPTH + 0.01); });
    var og = new THREE.BufferGeometry(); og.setAttribute("position", new THREE.Float32BufferAttribute(oArr, 3)); og.setDrawRange(0, 0);
    flat.add(new THREE.LineLoop(og, new THREE.LineBasicMaterial({ color: 0xffd27a })));
    /* district borders */
    var dArr = []; DIST.forEach(function (d) { d.r.forEach(function (r) { for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length]; dArr.push(X(a[0]), Y(a[1]), DEPTH + 0.008, X(b[0]), Y(b[1]), DEPTH + 0.008); } }); });
    var dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dArr, 3));
    var dMat = new THREE.LineBasicMaterial({ color: 0xf0a830, transparent: true, opacity: 0 }); flat.add(new THREE.LineSegments(dg, dMat));
    /* dotted terrain */
    function inside(x, y) { var c = false; for (var i = 0, j = OUT.length - 1; i < OUT.length; j = i++) { var xi = X(OUT[i][0]), yi = Y(OUT[i][1]), xj = X(OUT[j][0]), yj = Y(OUT[j][1]); if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
    var gp = []; for (var gx = -2.2; gx < 3.0; gx += 0.14) for (var gy = -3.6; gy < 3.6; gy += 0.14) if (inside(gx, gy)) gp.push(gx, gy, DEPTH + 0.014 + 0.045 * Math.max(0, Math.sin(gx * 3.1) * Math.cos(gy * 2.3)));
    var gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
    var gMat = new THREE.PointsMaterial({ color: 0xf0a830, size: 0.032, transparent: true, opacity: 0 }); flat.add(new THREE.Points(gg, gMat));
    /* floating embers around the map */
    var ep = [], es = []; for (var e = 0; e < 140; e++) { ep.push((Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 9); es.push(0.1 + Math.random() * 0.25); }
    var eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
    var embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffb35a, size: 0.03, transparent: true, opacity: 0.55 })); scene.add(embers);
    /* markers with light beams */
    var dotGeo = new THREE.SphereGeometry(0.06, 14, 10), haloGeo = new THREE.SphereGeometry(0.17, 8, 6), beamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6);
    var dotMat = new THREE.MeshBasicMaterial({ color: 0xffd27a }), hotMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), markers = [], picks = [];
    order.forEach(function (p, i) {
      var g = new THREE.Group(); g.position.set(X(p.ll[1]), Y(p.ll[0]), DEPTH + 0.07); g.scale.setScalar(0.0001);
      var d = new THREE.Mesh(dotGeo, dotMat); g.add(d);
      var ring = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.1, 28), new THREE.MeshBasicMaterial({ color: 0xf0a830, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); g.add(ring);
      var beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffb35a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); beam.rotation.x = Math.PI / 2; g.add(beam);
      var h = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ visible: false })); h.userData.place = p; g.add(h); picks.push(h);
      flat.add(g); markers.push({ g: g, d: d, ring: ring, beam: beam, p: p, ph: i * 0.7, at: 2.5 + i * 0.05 });
    });
    /* route from Bengaluru to the place you point at */
    var arcLine = null, arcTrav = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })), arcCurve = null, arcStart = 0, arcFor = null;
    arcTrav.visible = false; flat.add(arcTrav);
    var bm = markers.filter(function (m) { return BLR && m.p === BLR; })[0];
    function setArc(p, t) {
      if (arcFor === p) return; arcFor = p;
      if (arcLine) { flat.remove(arcLine); arcLine.geometry.dispose(); arcLine = null; } arcCurve = null; arcTrav.visible = false;
      if (!p || !bm || p === BLR) return;
      var a = bm.g.position, b = new THREE.Vector3(X(p.ll[1]), Y(p.ll[0]), DEPTH + 0.07), dist = a.distanceTo(b);
      arcCurve = new THREE.QuadraticBezierCurve3(a.clone(), new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, DEPTH + 0.2 + dist * 0.45), b);
      var cp = arcCurve.getPoints(48), g2 = new THREE.BufferGeometry().setFromPoints(cp); g2.setDrawRange(0, 0);
      arcLine = new THREE.Line(g2, new THREE.LineBasicMaterial({ color: 0xffe2a8 })); flat.add(arcLine); arcStart = t; arcTrav.visible = true;
    }
    stage.classList.add("gl");
    var base = new THREE.Vector3(0, 8.6, 9.6);
    var size = function () { var w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); base.set(0, w < 700 ? 12.5 : 8.8, w < 700 ? 9.5 : 9.8); };
    size(); if (window.ResizeObserver) new ResizeObserver(size).observe(stage); else window.addEventListener("resize", size);

    var mx = 0, my = 0, yaw = 0, dragging = false, lastX = 0, selected = null, lastHov = null, hovAt = 0, started = -1, visible = false, running = false;
    var ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), v3 = new THREE.Vector3();
    function setPtr(ev) { var r = cv.getBoundingClientRect(); ptr.x = (ev.clientX - r.left) / r.width * 2 - 1; ptr.y = -((ev.clientY - r.top) / r.height) * 2 + 1; mx = ptr.x; my = ptr.y; }
    function pick() { ray.setFromCamera(ptr, camera); var hit = ray.intersectObjects(picks, false)[0]; return hit ? hit.object.userData.place : null; }
    cv.addEventListener("pointermove", function (ev) { setPtr(ev); if (dragging) { yaw = Math.max(-0.9, Math.min(0.9, yaw + (ev.clientX - lastX) * 0.006)); lastX = ev.clientX; } });
    cv.addEventListener("pointerdown", function (ev) { dragging = true; lastX = ev.clientX; setPtr(ev); try { cv.setPointerCapture(ev.pointerId); } catch (x) {} });
    cv.addEventListener("pointerup", function (ev) { dragging = false; setPtr(ev); var p = pick(); if (p) selected = p; else { selected = null; hideTip(); } });
    cv.addEventListener("pointerleave", function () { dragging = false; mx = 0; my = 0; });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible && !running) { running = true; requestAnimationFrame(loop); } }, { threshold: 0.12 }).observe(stage);
    else { visible = true; running = true; requestAnimationFrame(loop); }
    var cl = function (v) { return Math.max(0, Math.min(1, v)); }, eo = function (v) { v = cl(v); return 1 - Math.pow(1 - v, 3); }, eb = function (v) { v = cl(v); var c = 1.70158; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); };

    function loop(now) {
      if (!visible) { running = false; return; } requestAnimationFrame(loop);
      if (started < 0) started = now; var t = calm ? 99 : (now - started) / 1000, n0 = OUT.length;
      og.setDrawRange(0, Math.floor(n0 * eo(t / 2.0)));                                         // 1. the border draws itself
      flat.scale.z = Math.max(0.001, eo((t - 1.2) / 1.2));                                      // 2. the land rises
      edges.material.opacity = eo((t - 1.6) / 0.8); dMat.opacity = 0.32 * eo((t - 2.0) / 1.0); gMat.opacity = 0.5 * eo((t - 2.2) / 1.0);   // 3. borders and dots fade in
      var ct = eo(t / 3.0); camera.position.set(base.x * ct, 3 + (base.y - 3) * ct + (1 - ct) * 7, base.z * (0.55 + 0.45 * ct)); camera.lookAt(0, 0, 0);   // 4. camera flies in from above
      var sway = calm ? 0 : Math.sin(t * 0.25) * 0.16;
      pivot.rotation.y += ((yaw + sway + mx * 0.3) - pivot.rotation.y) * 0.06; pivot.rotation.x += ((-my * 0.1) - pivot.rotation.x) * 0.06; pivot.updateMatrixWorld(true);
      var hov = dragging ? null : pick(); if (hov) { lastHov = hov; hovAt = now; }
      var active = selected || hov || (now - hovAt < 900 ? lastHov : null); cv.style.cursor = hov ? "pointer" : (dragging ? "grabbing" : "grab");
      markers.forEach(function (m) {
        var s = eb((t - m.at) / 0.6), on = active === m.p, pulse = calm ? 1 : 1 + 0.35 * Math.sin(t * 2.2 + m.ph);
        m.g.scale.setScalar(Math.max(0.0001, s)); m.d.material = on ? hotMat : dotMat; m.d.scale.setScalar(on ? 1.8 : 1);
        m.ring.scale.setScalar(on ? 2.6 : pulse * 1.4); m.ring.material.opacity = on ? 1 : 0.6 - 0.25 * (pulse - 1) / 0.35; m.ring.lookAt(camera.position);
        var bh = on ? 1.5 : 0.35 + 0.1 * Math.sin(t * 1.5 + m.ph); m.beam.scale.y += (bh - m.beam.scale.y) * 0.12; m.beam.position.z = m.beam.scale.y / 2;
      });
      var em = eg.attributes.position; for (var i = 0; i < es.length; i++) { var y = em.getY(i) + es[i] * 0.004; em.setY(i, y > 4 ? 0 : y); } em.needsUpdate = true;
      if (!calm) embers.rotation.y = t * 0.02;
      setArc(active && t > 2.5 ? active : null, t);
      if (arcCurve) { var u = cl((t - arcStart) / 0.9); arcLine.geometry.setDrawRange(0, Math.floor(49 * eo(u))); var tr = arcCurve.getPoint((t * 0.6) % 1); arcTrav.position.copy(tr); }
      if (active) { var mk = markers.filter(function (q) { return q.p === active; })[0]; mk.g.getWorldPosition(v3); v3.project(camera); showTip(active, (v3.x * 0.5 + 0.5) * stage.clientWidth, (-v3.y * 0.5 + 0.5) * stage.clientHeight); } else hideTip();
      renderer.render(scene, camera);
    }
  };
})();
