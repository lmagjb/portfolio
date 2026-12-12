/*
  Live background: soft color fields drift slowly behind the page (pure CSS, see "Live background"
  in style.css) and one glow follows the mouse. The browser's compositor moves these layers, so
  the page itself never has to redraw. This file only moves the mouse glow.
*/
(function () {
  const glow = document.querySelector(".bg-fx .spot");
  if (!glow || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let x = innerWidth / 2, y = innerHeight / 3, queued = false;
  const apply = () => {
    queued = false;
    glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  addEventListener("pointermove", (e) => {
    x = e.clientX; y = e.clientY;
    if (!queued) { queued = true; requestAnimationFrame(apply); }
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => glow.classList.add("away"));
  document.documentElement.addEventListener("pointerenter", () => glow.classList.remove("away"));
  apply();
})();
