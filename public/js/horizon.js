/* Layered illustrated hero: mouse and scroll shift each layer by its own depth (data-d). Respects reduced motion. */
(function () {
  var hero = document.querySelector(".hero");
  /* Photo slot: if images/hero.jpg exists, it becomes the hero background and the painted scene is hidden. */
  if (hero) { var im = new Image(); im.onload = function () { hero.classList.add("has-photo"); }; im.src = "images/hero.jpg"; }
  var layers = document.querySelectorAll(".horizon .hz-l");
  if (!hero || !layers.length) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var mx = 0, my = 0, tx = 0, ty = 0, sy = 0, raf = 0;
  function frame() {
    mx += (tx - mx) * 0.07; my += (ty - my) * 0.07;
    for (var i = 0; i < layers.length; i++) {
      var d = +layers[i].getAttribute("data-d") || 0;
      layers[i].style.transform = "translate(" + (mx * d * -0.5).toFixed(1) + "px," + ((my * d * -0.25) + sy * d * 0.0035 * 10).toFixed(1) + "px)";
    }
    raf = (Math.abs(tx - mx) > 0.002 || Math.abs(ty - my) > 0.002) ? requestAnimationFrame(frame) : 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  window.addEventListener("pointermove", function (e) { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; kick(); }, { passive: true });
  window.addEventListener("scroll", function () { sy = Math.min(scrollY, innerHeight); kick(); }, { passive: true });
})();
