/**
 * Localized Blue Sparkle Reveal (Zero circles — pure 4-point star sparkles!)
 * - Outside the cursor area: crisp, untouched full-color portrait.
 * - Inside the cursor's moving trail: that local patch smoothly dissolves
 *   into sharp blue 4-point starlight sparkles mapped from Naveen's real pixels.
 * - As the cursor moves on, the previous spot heals cleanly back to the real photo.
 */

export function initPortraitSparkle() {
  const wrap = document.getElementById('hero-portrait-wrap');
  const img = document.getElementById('hero-portrait-img');
  const canvas = document.getElementById('hero-sparkle-canvas');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!wrap || !img || !canvas || reduced) {
    return { step: () => {}, dispose: () => {} };
  }

  const ctx = canvas.getContext('2d');
  const PAD_X = 72;
  const PAD_TOP = 64;
  const IMG_W = 801;
  const IMG_H = 683;
  const W = IMG_W + PAD_X * 2;
  const H = IMG_H + PAD_TOP;
  canvas.width = W;
  canvas.height = H;

  // Offscreen layer for punching soft cursor holes straight through the portrait alpha
  const photoCanvas = document.createElement('canvas');
  photoCanvas.width = W;
  photoCanvas.height = H;
  const pctx = photoCanvas.getContext('2d');

  const particles = [];
  const trail = []; // Decaying cursor zones { x, y, r, age, life }
  const floatSparks = []; // Buoyant trailing 4-point sparks
  let ready = false;
  let prevPX = -9999;
  let prevPY = -9999;
  let curPX = -9999;
  let curPY = -9999;
  let inside = false;
  let time = 0;

  const HOLE_RADIUS = 58;
  const ZONE_LIFE = 0.58;

  function lumToBlueRGB(lum01, isRim) {
    if (isRim) return [36, 114, 184];
    if (lum01 < 0.35) {
      const t = lum01 / 0.35;
      return [
        Math.round(16 + (34 - 16) * t),
        Math.round(36 + (90 - 36) * t),
        Math.round(62 + (148 - 62) * t),
      ];
    }
    if (lum01 < 0.7) {
      const t = (lum01 - 0.35) / 0.35;
      return [
        Math.round(34 + (69 - 34) * t),
        Math.round(90 + (150 - 90) * t),
        Math.round(148 + (218 - 148) * t),
      ];
    }
    const t = (lum01 - 0.7) / 0.3;
    return [
      Math.round(69 + (116 - 69) * t),
      Math.round(150 + (176 - 150) * t),
      Math.round(218 + (228 - 218) * t),
    ];
  }

  function buildFromImage() {
    if (ready) return;
    // Jewel-like spaced grid so every individual 4-point blue star reads sharply!
    const sw = 88;
    const sh = Math.round((IMG_H / IMG_W) * sw);
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, 0, 0, sw, sh);
    const data = octx.getImageData(0, 0, sw, sh).data;

    const sx = IMG_W / sw;
    const sy = IMG_H / sh;

    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = (y * sw + x) * 4;
        if (data[idx + 3] < 130) continue;

        const aL = data[idx - 4 + 3];
        const aR = data[idx + 4 + 3];
        const aU = data[(y - 1) * sw * 4 + x * 4 + 3];
        const aD = data[(y + 1) * sw * 4 + x * 4 + 3];
        const isRim = aL < 120 || aR < 120 || aU < 120 || aD < 120;

        // Slight spacing breath so stars sparkle individually instead of clumping
        if (!isRim && Math.random() < 0.24) continue;

        const lum =
          (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
        const darkBoost = Math.max(0, 1 - lum);

        const bx = PAD_X + x * sx + (Math.random() - 0.5) * (sx * 0.55);
        const by = PAD_TOP + y * sy + (Math.random() - 0.5) * (sy * 0.55);

        particles.push({
          bx,
          by,
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          size: isRim
            ? 1.5 + Math.random() * 1.1
            : 1.05 + darkBoost * 1.25 + Math.random() * 0.8,
          angle: (Math.random() - 0.5) * 0.5,
          spin: (Math.random() - 0.5) * 1.2,
          phase: Math.random() * Math.PI * 2,
          speed: 2.2 + Math.random() * 3.4,
          rgb: lumToBlueRGB(lum, isRim),
          dark: darkBoost,
          rim: isRim,
        });
      }
    }

    // Hide underlying DOM img seamlessly once canvas renders live photo underneath sparkles
    img.style.opacity = '0';
    ready = true;
  }

  if (img.complete && img.naturalWidth > 0) {
    buildFromImage();
  } else {
    img.addEventListener('load', buildFromImage, { once: true });
  }

  // Crisp 4-point diamond/starlight spark (ZERO circles!)
  function drawSpark(c, x, y, r, angle, rgb, alpha) {
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
    const arm = r * 2.55;
    const pinch = r * 0.16;
    c.beginPath();
    c.moveTo(0, -arm);
    c.quadraticCurveTo(pinch, -pinch, arm, 0);
    c.quadraticCurveTo(pinch, pinch, 0, arm);
    c.quadraticCurveTo(-pinch, pinch, -arm, 0);
    c.quadraticCurveTo(-pinch, -pinch, 0, -arm);
    c.closePath();
    c.fill();
    c.restore();
  }

  function addZone(x, y) {
    trail.push({ x, y, r: HOLE_RADIUS, age: 0, life: ZONE_LIFE });
    if (trail.length > 26) trail.shift();
  }

  function updatePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const dx = prevPX > -1000 ? x - prevPX : 0;
    const dy = prevPY > -1000 ? y - prevPY : 0;
    const dist = Math.hypot(dx, dy);

    if (prevPX > -1000 && dist > 18) {
      const steps = Math.min(5, Math.floor(dist / 26));
      for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        addZone(prevPX + dx * k, prevPY + dy * k);
      }
    } else {
      addZone(x, y);
    }

    prevPX = curPX = x;
    prevPY = curPY = y;
    inside = true;

    // Emit crisp floating blue 4-point sparks following cursor movement
    const sparkPalette = [
      [69, 150, 218],
      [36, 114, 184],
      [28, 56, 86],
      [109, 179, 234],
    ];
    const emit = Math.min(3, Math.max(1, Math.floor(dist / 16)));
    for (let i = 0; i < emit; i++) {
      floatSparks.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 26,
        vx: dx * 0.1 + (Math.random() - 0.5) * 28,
        vy: dy * 0.1 - 12 - Math.random() * 22,
        size: 1.25 + Math.random() * 1.65,
        angle: (Math.random() - 0.5) * 0.8,
        spin: (Math.random() - 0.5) * 2.2,
        age: 0,
        life: 0.58 + Math.random() * 0.42,
        rgb: sparkPalette[Math.floor(Math.random() * sparkPalette.length)],
      });
    }
    if (floatSparks.length > 90) floatSparks.splice(0, floatSparks.length - 90);
  }

  function onMove(e) {
    updatePointer(e.clientX, e.clientY);
  }
  function onEnter(e) {
    updatePointer(e.clientX, e.clientY);
  }
  function onLeave() {
    inside = false;
    prevPX = -9999;
    prevPY = -9999;
  }
  function onTouch(e) {
    const t = e.touches[0];
    if (t) updatePointer(t.clientX, t.clientY);
  }

  wrap.addEventListener('pointermove', onMove, { passive: true });
  wrap.addEventListener('pointerenter', onEnter, { passive: true });
  wrap.addEventListener('pointerleave', onLeave, { passive: true });
  wrap.addEventListener('touchmove', onTouch, { passive: true });
  wrap.addEventListener('touchend', onLeave, { passive: true });

  return {
    step(dt) {
      if (!ready) return;
      time += dt;

      // Refresh active zone under stationary hovered cursor so hovered spot stays sparkled!
      if (inside && curPX > -1000) {
        if (trail.length === 0 || trail[trail.length - 1].age > 0.08) {
          addZone(curPX, curPY);
        }
      }

      // Advance trail ages
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dt;
        if (trail[i].age >= trail[i].life) trail.splice(i, 1);
      }

      ctx.clearRect(0, 0, W, H);

      // 1. Draw natural full-color portrait on photoCanvas, punching soft holes ONLY inside active cursor trail
      pctx.clearRect(0, 0, W, H);
      pctx.globalCompositeOperation = 'source-over';
      pctx.drawImage(img, PAD_X, PAD_TOP, IMG_W, IMG_H);

      if (trail.length > 0) {
        pctx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < trail.length; i++) {
          const z = trail[i];
          const k = 1 - z.age / z.life;
          const ease = k * k * (3 - 2 * k);
          const rr = z.r * (0.62 + 0.48 * ease);
          const grad = pctx.createRadialGradient(z.x, z.y, rr * 0.18, z.x, z.y, rr);
          grad.addColorStop(0, `rgba(0,0,0,${(0.98 * ease).toFixed(3)})`);
          grad.addColorStop(0.58, `rgba(0,0,0,${(0.84 * ease).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          pctx.fillStyle = grad;
          pctx.beginPath();
          pctx.arc(z.x, z.y, rr, 0, Math.PI * 2);
          pctx.fill();
        }
        pctx.globalCompositeOperation = 'source-over';
      }

      // Paint masked real portrait cleanly (untouched pixels stay 100% razor sharp!)
      ctx.drawImage(photoCanvas, 0, 0);

      // 2. Render pure 4-point blue star sparkles ONLY inside the dissolved cursor patch!
      if (trail.length > 0) {
        const damp = Math.exp(-6.0 * dt);
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];

          // Compute local hover activation strength from nearby trail zones
          let strength = 0;
          let pushX = 0;
          let pushY = 0;
          for (let j = 0; j < trail.length; j++) {
            const z = trail[j];
            const dx = p.bx - z.x;
            const dy = p.by - z.y;
            const rr = z.r * 1.02;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr) continue;
            const dist = Math.sqrt(d2);
            const k = 1 - z.age / z.life;
            const ease = k * k * (3 - 2 * k);
            const falloff = 1 - dist / rr;
            const s = ease * Math.pow(falloff, 0.72);
            if (s > strength) strength = s;
            if (dist > 1) {
              // Gentle organic swirl (NO empty donut hole dead-center!)
              const swirl = s * 22;
              pushX += ((dx / dist) * swirl * 0.55 - (dy / dist) * swirl * 0.85);
              pushY += ((dy / dist) * swirl * 0.55 + (dx / dist) * swirl * 0.85);
            }
          }

          // Smooth spring back to exact pixel home
          p.vx += (p.bx - p.x) * 20 * dt + pushX * dt;
          p.vy += (p.by - p.y) * 20 * dt + pushY * dt;
          p.vx *= damp;
          p.vy *= damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          if (strength < 0.05) continue;

          const twinkle = 0.52 + 0.48 * Math.sin(time * p.speed + p.phase);
          const alpha = Math.min(0.98, strength * (0.68 + p.dark * 0.32) * twinkle);
          const r = p.size * (0.72 + 0.42 * strength + 0.28 * twinkle);
          drawSpark(ctx, p.x, p.y, r, p.angle + time * p.spin * 0.28, p.rgb, alpha);
        }
      }

      // 3. Buoyant drifting blue 4-point trailing sparks
      for (let i = floatSparks.length - 1; i >= 0; i--) {
        const s = floatSparks[i];
        s.age += dt;
        if (s.age >= s.life) {
          floatSparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy -= 18 * dt;
        s.angle += s.spin * dt;
        const k = 1 - s.age / s.life;
        drawSpark(ctx, s.x, s.y, s.size * (0.5 + 0.55 * k), s.angle, s.rgb, k * k * 0.94);
      }
    },
    dispose() {
      img.style.opacity = '1';
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerenter', onEnter);
      wrap.removeEventListener('pointerleave', onLeave);
      wrap.removeEventListener('touchmove', onTouch);
      wrap.removeEventListener('touchend', onLeave);
    },
  };
}
