/* aurora theme: particle network behind the slides, ported from slides-lab.
   A slide's "particles" (0 to 1) sets how strong it is; the default is .3.
   It reacts to the mouse, stays still under prefers-reduced-motion, and draws a
   single frame in screenshot mode. */
(function () {
  const cv = document.createElement('canvas');
  cv.id = 'bg';
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&](snap|print-pdf)\b/.test(location.search);
  const light = document.documentElement.dataset.mode === 'light';
  const rgb = light ? '79,70,229' : '165,180,252';
  const dpr = window.devicePixelRatio || 1, mouse = { x: -1e4, y: -1e4 };
  let W, H, strength = .3, target = .3;

  let pts = [];
  function resize() {
    const oldW = W, oldH = H;
    W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    // Spread the particles over the new size. A deck that starts hidden (a
    // background tab, an iframe on another slide) starts at 0x0, so scale from
    // the old size when there was one and scatter them again when there wasn't.
    for (const p of pts) {
      if (oldW > 1 && oldH > 1) { p.x *= W / oldW; p.y *= H / oldH; }
      else { p.x = Math.random() * W; p.y = Math.random() * H; }
    }
  }
  resize();
  addEventListener('resize', resize);
  addEventListener('mousemove', e => { mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr; });

  pts = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .5 * dpr, vy: (Math.random() - .5) * .5 * dpr }));
  const R = 150 * dpr;

  function frame() {
    strength += (target - strength) * .05;
    ctx.clearRect(0, 0, W, H);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < R && d > 0) { p.x += dx / d * 2 * dpr; p.y += dy / d * 2 * dpr; }
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < R) {
          ctx.strokeStyle = `rgba(${rgb},${(1 - d / R) * .35 * strength})`;
          ctx.lineWidth = dpr; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(${rgb},${.8 * strength})`;
      ctx.beginPath(); ctx.arc(a.x, a.y, 1.8 * dpr, 0, 7); ctx.fill();
    }
    if (!still) requestAnimationFrame(frame);
  }
  frame();

  const follow = ({ currentSlide }) => {
    target = +(currentSlide?.dataset.particles ?? currentSlide?.parentElement?.dataset.particles ?? .3);
    if (still) { strength = target; frame(); }
  };
  Reveal.on('ready', follow);
  Reveal.on('slidechanged', follow);
})();
