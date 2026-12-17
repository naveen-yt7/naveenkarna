// Ultra-lightweight architectural drafting canvas (no images, no photo jiggle)
// Renders restrained rotating concentric compass arcs + subtle drifting nodes
// keyed to light paper (Pearl Bush/Bali Hai) vs deep Oxford Blue sections.

export function initAmbientCanvas(canvas) {
  if (!canvas) return { setProgress: () => {}, dispose: () => {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setProgress: () => {}, dispose: () => {} };

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let time = 0;
  let lastTs = performance.now();
  let scrollRatio = 0;
  let smoothScroll = 0;

  const nodes = Array.from({ length: 28 }, (_, i) => ({
    angle: (i / 28) * Math.PI * 2 + Math.random() * 0.35,
    radiusFactor: 0.24 + (i % 5) * 0.09,
    speed: (i % 2 === 0 ? 1 : -1) * (0.012 + (i % 4) * 0.004),
    size: 1.5 + (i % 3) * 0.9,
    phase: Math.random() * Math.PI * 2
  }));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced) draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    const cx = width * (0.72 - smoothScroll * 0.14);
    const cy = height * 0.5;
    const baseR = Math.min(width, height) * 0.44;

    // Subtle concentric drafting rings in Bali Hai / Silver Sand
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.025 + smoothScroll * 0.8);

    [0.58, 0.88, 1.18].forEach((scale, idx) => {
      const r = baseR * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx === 1 ? 'rgba(69, 150, 218, 0.16)' : 'rgba(131, 162, 183, 0.18)';
      ctx.lineWidth = idx === 1 ? 1.1 : 0.85;
      if (idx === 2) ctx.setLineDash([4, 10]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });

    // Subtle architectural crosshair ticks
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(52, 68, 84, 0.14)';
    ctx.lineWidth = 0.85;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const r0 = baseR * 0.52;
      const r1 = baseR * 1.24;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // Minimalist arc accent in Havelock Blue
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.88, -0.55 + time * 0.06, 0.42 + time * 0.06);
    ctx.strokeStyle = 'rgba(69, 150, 218, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Calm floating drafting points along the rings
    nodes.forEach((n) => {
      const a = n.angle + time * n.speed;
      const r = baseR * (n.radiusFactor * 2.1);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const alpha = 0.18 + 0.16 * (0.5 + 0.5 * Math.sin(time * 0.7 + n.phase));
      ctx.beginPath();
      ctx.arc(x, y, n.size, 0, Math.PI * 2);
      ctx.fillStyle = n.size > 2.2
        ? `rgba(69, 150, 218, ${alpha.toFixed(3)})`
        : `rgba(52, 68, 84, ${(alpha * 0.8).toFixed(3)})`;
      ctx.fill();
    });

    ctx.restore();
  }

  function frame(ts) {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    time += dt;
    smoothScroll += (scrollRatio - smoothScroll) * (1 - Math.exp(-3.2 * dt));
    draw();
    rafId = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize, { passive: true });
  resize();
  draw();

  if (!reduced) {
    rafId = requestAnimationFrame(frame);
  }

  return {
    setProgress(p) {
      scrollRatio = Math.max(0, Math.min(1, p));
      if (reduced) {
        smoothScroll = scrollRatio;
        draw();
      }
    },
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    }
  };
}
