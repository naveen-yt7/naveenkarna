import { PROJECTS, FILTERS, WORKFLOW, ABOUT_FACTS } from './data.js';
import { initAmbientCanvas } from './ambient.js';
import { initPortraitSparkle } from './sparkle.js?v=16';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const EASE = {
  out: 'cubic-bezier(.16, 1, .3, 1)',
  io: 'cubic-bezier(.76, 0, .24, 1)',
  back: 'cubic-bezier(.34, 1.56, .64, 1)',
  snap: 'cubic-bezier(.19, 1, .22, 1)',
};

if (!REDUCED) {
  document.documentElement.classList.add('fx-live', 'ri-motion');
} else {
  document.documentElement.classList.add('ri-static');
}

/* ==========================================================================
   1. Smooth Inertia Wheel Scroll (desktop fine-pointer, rikoutaku.work feel)
   ========================================================================== */
function setupSmoothScroll() {
  if (REDUCED || !FINE_POINTER) {
    return {
      scrollToY: (y) => window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' }),
      step: () => false,
    };
  }

  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  let y = window.scrollY;
  let target = window.scrollY;
  let moving = false;

  document.documentElement.classList.add('ri-smooth');

  const isLocked = () =>
    document.documentElement.style.overflow === 'hidden' ||
    document.body.style.overflow === 'hidden' ||
    document.getElementById('studio-menu')?.open;

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || isLocked()) return;
      if (e.target instanceof Element && e.target.closest('dialog, textarea')) return;
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerHeight;
      if (Math.abs(e.deltaX) > Math.abs(delta)) return;
      e.preventDefault();
      if (!moving) {
        y = window.scrollY;
        target = window.scrollY;
      }
      target = clamp(target + delta, 0, maxScroll());
      moving = true;
    },
    { passive: false }
  );

  window.addEventListener(
    'scroll',
    () => {
      if (!moving || Math.abs(window.scrollY - y) > 4) {
        moving = false;
        y = window.scrollY;
        target = window.scrollY;
      }
    },
    { passive: true }
  );

  return {
    scrollToY(dest, instant = false) {
      const clamped = clamp(dest, 0, maxScroll());
      if (instant) {
        moving = false;
        y = clamped;
        target = clamped;
        window.scrollTo(0, clamped);
        return;
      }
      y = window.scrollY;
      target = clamped;
      moving = true;
    },
    step(dt) {
      if (!moving) return false;
      y += (target - y) * (1 - Math.exp(-7.5 * dt));
      if (Math.abs(target - y) < 0.45) {
        y = target;
        moving = false;
      }
      window.scrollTo(0, y);
      return moving;
    },
  };
}

/* ==========================================================================
   2. Opening Name Reveal Curtain & Navigation Wipe (ZERO numeric % counter!)
   ========================================================================== */
function setupCurtain(scroller) {
  const curtain = document.getElementById('page-curtain');
  const labelEl = document.getElementById('curtain-label');
  const roleEl = document.getElementById('curtain-role');
  const barEl = document.getElementById('curtain-bar');

  function setLabel(text) {
    labelEl.innerHTML = '';
    [...text].forEach((ch, idx) => {
      const span = document.createElement('span');
      span.className = 'curtain-char' + (ch === ' ' ? ' is-space' : '');
      span.style.setProperty('--i', idx);
      span.textContent = ch === ' ' ? '\u00A0' : ch;
      labelEl.appendChild(span);
    });
  }

  function revealBody() {
    document.body.classList.add('is-ready');
  }

  function boot() {
    if (!curtain || REDUCED) {
      curtain?.remove();
      revealBody();
      return;
    }

    curtain.classList.add('is-active', 'is-boot');
    setLabel('KARNA NAVEEN.');
    if (roleEl) roleEl.textContent = 'Portfolio';

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (barEl) barEl.style.width = '100%';
      });
    });

    setTimeout(() => {
      curtain.classList.remove('is-boot');
      curtain.classList.add('is-out');
      revealBody();
      setTimeout(() => {
        curtain.classList.remove('is-active', 'is-out');
        curtain.classList.add('is-idle');
        if (barEl) barEl.style.width = '0%';
      }, 820);
    }, 1180);
  }

  let busy = false;
  function navigateTo(targetId, labelText) {
    const target = document.getElementById(targetId);
    if (!target) return;
    const destY = targetId === 'top' ? 0 : target.getBoundingClientRect().top + window.scrollY - 64;

    if (!curtain || REDUCED || busy) {
      scroller.scrollToY(destY, REDUCED);
      return;
    }

    busy = true;
    setLabel(labelText || targetId.toUpperCase());
    if (roleEl) roleEl.textContent = 'Karna Naveen';
    curtain.classList.remove('is-idle', 'is-out', 'is-boot');
    curtain.classList.add('is-active', 'is-enter');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        curtain.classList.remove('is-enter');
        curtain.classList.add('is-in');
        if (barEl) barEl.style.width = '100%';
      });
    });

    setTimeout(() => {
      scroller.scrollToY(destY, true);
      setTimeout(() => {
        curtain.classList.remove('is-in');
        curtain.classList.add('is-out');
        setTimeout(() => {
          curtain.classList.remove('is-active', 'is-out');
          curtain.classList.add('is-idle');
          if (barEl) barEl.style.width = '0%';
          busy = false;
        }, 800);
      }, 150);
    }, 640);
  }

  return { boot, navigateTo };
}

/* ==========================================================================
   3. Rolling Character Hover ([data-roll])
   ========================================================================== */
function hydrateRolls(root = document) {
  root.querySelectorAll('[data-roll]').forEach((el) => {
    if (el.dataset.rollReady !== undefined) return;
    el.dataset.rollReady = '';
    const text = el.textContent.trim();
    const sr = document.createElement('span');
    sr.className = 'ri-sr';
    sr.textContent = text;
    const roll = document.createElement('span');
    roll.className = 'ri-roll';
    roll.setAttribute('aria-hidden', 'true');
    ['ri-roll-a', 'ri-roll-b'].forEach((cls) => {
      const row = document.createElement('span');
      row.className = cls;
      [...text].forEach((ch, idx) => {
        const g = document.createElement('span');
        g.textContent = ch === ' ' ? '\u00A0' : ch;
        g.style.setProperty('--i', idx);
        row.appendChild(g);
      });
      roll.appendChild(row);
    });
    el.textContent = '';
    el.append(sr, roll);
  });
}

/* ==========================================================================
   4. Hero-Only 3-Plane Parallax Rig (rings behind, portrait flush on baseline)
   ========================================================================== */
function initHero3D() {
  const stage = document.getElementById('hero-3d-stage');
  const hero = document.querySelector('.hero');
  if (!stage || !hero || REDUCED) return () => {};

  let tx = 0;
  let ty = 0;
  let cx = 0;
  let cy = 0;
  let hovering = false;
  let t = 0;

  const onMove = (e) => {
    if (!FINE_POINTER) return;
    const rect = hero.getBoundingClientRect();
    if (rect.bottom < 0) return;
    tx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
    ty = clamp((e.clientY / Math.max(1, rect.height) - 0.5) * 2, -1, 1);
    hovering = true;
  };
  const onLeave = () => {
    hovering = false;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave, { passive: true });

  return {
    step(dt) {
      t += dt;
      const gx = hovering ? tx : Math.sin(t * 0.52) * 0.44;
      const gy = hovering ? ty : Math.cos(t * 0.4) * 0.25;
      const alpha = 1 - Math.exp(-3.4 * dt);
      cx += (gx - cx) * alpha;
      cy += (gy - cy) * alpha;

      stage.style.setProperty('--bx', `${(-cx * 24).toFixed(2)}px`);
      stage.style.setProperty('--by', `${(-cy * 14).toFixed(2)}px`);
      stage.style.setProperty('--px', `${(cx * 10).toFixed(2)}px`);
      stage.style.setProperty('--sx', `${(-cx * 18).toFixed(2)}px`);
    },
    dispose() {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    },
  };
}

/* ==========================================================================
   5. Eye-Tracking Geometric Brand Mark (inspired by RI.Studio header eyes)
   ========================================================================== */
function setupEyeMark() {
  const svg = document.getElementById('kn-eye-svg');
  if (!svg || REDUCED) return () => {};
  const pt = svg.createSVGPoint();
  const eyes = [...svg.querySelectorAll('#kn-left-eye, #kn-right-eye')].map((el) => {
    const outer = el.querySelector('.eye-outer');
    return {
      el,
      x: Number(outer.getAttribute('cx')),
      y: Number(outer.getAttribute('cy')),
      angle: 0,
      target: 0,
    };
  });

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    pt.x = e.clientX;
    pt.y = e.clientY;
    const local = pt.matrixTransform(ctm.inverse());
    eyes.forEach((eye) => {
      let delta = Math.atan2(local.y - eye.y, local.x - eye.x) - eye.angle;
      delta -= Math.PI * 2 * Math.round(delta / (Math.PI * 2));
      eye.target = eye.angle + delta;
    });
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  return (dt) => {
    eyes.forEach((eye) => {
      eye.angle += (eye.target - eye.angle) * (1 - Math.exp(-15 * dt));
      eye.el.setAttribute('transform', `rotate(${(eye.angle * 180) / Math.PI} ${eye.x} ${eye.y})`);
    });
  };
}

/* ==========================================================================
   6. Magnetic Pill Cursor + Difference-Blend Aperture Lens Cursor
   ========================================================================== */
function setupCursors() {
  if (!FINE_POINTER || REDUCED) return () => {};

  const pillWrap = document.getElementById('ri-cursor');
  const pill = document.getElementById('ri-cursor-pill');
  const lens = document.getElementById('ri-lens');

  let mx = 0;
  let my = 0;
  let px = 0;
  let py = 0;
  let lx = 0;
  let ly = 0;
  let activeHost = null;
  let activeLensEl = null;
  let hasMoved = false;

  const springs = new Map();

  function getSpring(card) {
    let s = springs.get(card);
    if (!s) {
      const img = card.querySelector('img');
      if (!img) return null;
      s = { img, s: 1, vs: 0, x: 0, vx: 0, y: 0, vy: 0 };
      springs.set(card, s);
    }
    return s;
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX;
      my = e.clientY;
      hasMoved = true;

      const overLens = document.elementFromPoint(mx, my)?.closest('.project-card-image') || null;
      if (overLens !== activeLensEl) {
        activeLensEl?.classList.remove('is-lens-target');
        activeLensEl = overLens;
        if (activeLensEl) {
          activeLensEl.classList.add('is-lens-target');
          getSpring(activeLensEl);
          lx = mx;
          ly = my;
          lens.classList.add('is-visible');
        } else {
          lens.classList.remove('is-visible');
        }
      }

      const overPill = activeLensEl ? null : document.elementFromPoint(mx, my)?.closest('[data-cursor]') || null;
      if (overPill !== activeHost) {
        activeHost = overPill;
        if (activeHost) {
          px = mx;
          py = my;
          pill.innerHTML = `<span>${activeHost.dataset.cursor}</span><span>↗</span>`;
          pillWrap.classList.add('is-on');
        } else {
          pillWrap.classList.remove('is-on');
        }
      }
    },
    { passive: true }
  );

  document.addEventListener('pointerleave', () => {
    activeLensEl?.classList.remove('is-lens-target');
    activeLensEl = null;
    activeHost = null;
    lens.classList.remove('is-visible');
    pillWrap.classList.remove('is-on');
  });

  window.addEventListener(
    'scroll',
    () => {
      if (activeLensEl && !activeLensEl.matches(':hover')) {
        activeLensEl.classList.remove('is-lens-target');
        activeLensEl = null;
        lens.classList.remove('is-visible');
      }
    },
    { passive: true }
  );

  return (dt) => {
    if (!hasMoved) return;

    const pAlpha = 1 - Math.exp(-15 * dt);
    px += (mx - px) * pAlpha;
    py += (my - py) * pAlpha;
    pillWrap.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;

    const lAlpha = 1 - Math.exp(-22 * dt);
    lx += (mx - lx) * lAlpha;
    ly += (my - ly) * lAlpha;
    lens.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;

    // Spring-physics zoom & opposite pan on every hovered project image
    springs.forEach((sp, el) => {
      let targetS = 1;
      let targetX = 0;
      let targetY = 0;
      if (el === activeLensEl) {
        const rect = el.getBoundingClientRect();
        const nx = clamp(((mx - rect.left) / rect.width) * 2 - 1, -1, 1);
        const ny = clamp(((my - rect.top) / rect.height) * 2 - 1, -1, 1);
        targetS = 1.075;
        targetX = -nx * 16;
        targetY = -ny * 12;
      }
      sp.vs += ((targetS - sp.s) * 210 - sp.vs * 17) * dt;
      sp.s += sp.vs * dt;
      sp.vx += ((targetX - sp.x) * 95 - sp.vx * 15) * dt;
      sp.x += sp.vx * dt;
      sp.vy += ((targetY - sp.y) * 95 - sp.vy * 15) * dt;
      sp.y += sp.vy * dt;

      sp.img.style.transform = `translate3d(${sp.x.toFixed(2)}px, ${sp.y.toFixed(2)}px, 0) scale(${sp.s.toFixed(4)})`;

      if (
        el !== activeLensEl &&
        Math.abs(sp.s - 1) < 0.0008 &&
        Math.abs(sp.x) < 0.08 &&
        Math.abs(sp.y) < 0.08
      ) {
        sp.img.style.transform = '';
        springs.delete(el);
      }
    });
  };
}

/* ==========================================================================
   7. Render Projects Grid (ordered 01–06) + 3D Card Tilt & Glare + Filters
   ========================================================================== */
function renderProjects() {
  const filtersEl = document.getElementById('projects-filters');
  const gridEl = document.getElementById('projects-grid');
  const countEl = document.getElementById('project-count');
  if (!filtersEl || !gridEl) return;

  filtersEl.innerHTML = FILTERS.map(
    (f, idx) => `
      <button
        type="button"
        class="filter-btn"
        data-filter="${f.id}"
        aria-pressed="${idx === 0 ? 'true' : 'false'}"
      >
        <span data-roll>${f.label}</span>
        <span class="filter-count">${f.count}</span>
      </button>`
  ).join('');

  gridEl.innerHTML = PROJECTS.map(
    (p) => `
      <article class="project-card" data-category="${p.category}">
        <a
          class="project-card-link"
          href="${p.url}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="${p.title} — Open live website"
        >
          <div class="project-card-image" data-fx="media">
            <img
              src="${p.image}"
              alt="${p.alt}"
              width="960"
              height="600"
              decoding="async"
              data-parallax="img"
            />
            <div class="project-glare" aria-hidden="true"></div>
            <span class="project-view" aria-hidden="true">
              <span>View site</span>
              <svg viewBox="0 0 16 16" fill="none">
                <path d="M4 12L12 4M5 4h7v7" stroke="currentColor" stroke-width="1.5" />
              </svg>
            </span>
          </div>

          <div class="project-card-meta">
            <p class="project-category">${p.index} — ${p.categoryLabel}</p>
          </div>

          <div class="project-card-title">
            <h3>${p.title}</h3>
            <span class="project-card-arrow" aria-hidden="true">
              <svg viewBox="0 0 18 18" fill="none">
                <path d="M4.5 13.5L13.5 4.5M6 4.5h7.5V12" stroke="currentColor" stroke-width="1.5" />
              </svg>
            </span>
          </div>

          <p class="project-card-note">${p.summary}</p>
        </a>
      </article>`
  ).join('');

  hydrateRolls(filtersEl);

  // Subtle 3D tilt + specular sheen sweep on every project card
  if (FINE_POINTER && !REDUCED) {
    gridEl.querySelectorAll('.project-card-link').forEach((link) => {
      const glare = link.querySelector('.project-glare');
      link.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = link.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const ry = (px - 0.5) * 6.5;
        const rx = (0.5 - py) * 5.2;
        link.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        if (glare) {
          glare.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
          glare.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
        }
      });
      link.addEventListener('pointerleave', () => {
        link.style.transform = '';
      });
    });
  }

  // Animated filter switching (matches projects-B_rdl2_J.js!)
  const cards = [...gridEl.querySelectorAll('.project-card')];
  let anims = [];
  filtersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
    const filter = btn.dataset.filter;
    anims.forEach((a) => a.cancel());
    anims = [];

    filtersEl.querySelectorAll('[data-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });

    const visible = cards.filter((c) => {
      const match = filter === 'all' || c.dataset.category === filter;
      c.hidden = !match;
      return match;
    });

    const label = btn.querySelector('.ri-sr')?.textContent?.trim() || btn.dataset.filter;
    if (countEl) {
      countEl.textContent = `${String(visible.length).padStart(2, '0')} PROJECTS${
        filter === 'all' ? '' : ` / ${label.toUpperCase()}`
      }`;
    }

    if (!REDUCED) {
      anims = visible.map((card, idx) =>
        card.animate(
          [
            { opacity: 0, transform: 'translateY(20px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 480, delay: idx * 45, fill: 'backwards', easing: EASE.out }
        )
      );
    }
  });
}

function renderAboutAndWorkflow() {
  const facts = document.getElementById('facts-grid');
  if (facts) {
    facts.innerHTML = ABOUT_FACTS.map(
      (f) => `
        <div class="fact-row" data-fx="fade">
          <span class="fact-label">${f.label}</span>
          <span class="fact-val">${f.value}</span>
        </div>`
    ).join('');
  }

  const wf = document.getElementById('workflow-grid');
  if (wf) {
    wf.innerHTML = WORKFLOW.map(
      (w) => `
        <article class="workflow-card" data-fx="fade">
          <p class="workflow-step">${w.step}</p>
          <h3>${w.title}</h3>
          <p>${w.note}</p>
        </article>`
    ).join('');
  }
}

/* ==========================================================================
   8. Kinetic Typography (type / rise / sweep / fade / media iris wipe)
   ========================================================================== */
function splitGlyphs(el, wrapWords) {
  const glyphs = [];
  const visual = document.createElement('span');
  visual.className = wrapWords ? 'fx-chars' : 'fx-inline';
  visual.setAttribute('aria-hidden', 'true');

  const walk = (src, dest) => {
    src.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        let word = null;
        for (const ch of node.textContent) {
          if (/\s/.test(ch)) {
            word = null;
            dest.append(' ');
            continue;
          }
          const g = document.createElement('span');
          g.className = 'fx-g';
          g.textContent = ch;
          glyphs.push(g);
          if (!wrapWords) {
            dest.append(g);
            continue;
          }
          if (!word) {
            word = document.createElement('span');
            word.className = 'fx-w';
            dest.append(word);
          }
          const mask = document.createElement('span');
          mask.className = 'fx-m';
          mask.append(g);
          word.append(mask);
        }
      } else if (node.nodeName === 'BR') {
        dest.append(document.createElement('br'));
      } else if (node.nodeType === Node.ELEMENT_NODE && !node.classList.contains('ri-sr')) {
        const clone = node.cloneNode(false);
        clone.removeAttribute('id');
        dest.append(clone);
        walk(node, clone);
      }
    });
  };

  walk(el, visual);
  const sr = document.createElement('span');
  sr.className = 'ri-sr';
  sr.textContent = el.textContent.replace(/\s+/g, ' ').trim();
  el.textContent = '';
  el.append(sr, visual);
  return { glyphs, visual };
}

function setupScrollFX() {
  const scrubs = [];
  document.querySelectorAll('[data-scrub]').forEach((el) => {
    if (REDUCED) return;
    const sr = document.createElement('span');
    sr.className = 'ri-sr';
    sr.textContent = el.textContent.trim();
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    const chars = [];
    for (const ch of el.textContent.trim()) {
      const s = document.createElement('span');
      s.className = 'fx-s';
      s.textContent = ch;
      chars.push(s);
      visual.append(s);
    }
    el.textContent = '';
    el.append(sr, visual);
    scrubs.push({ el, chars });
  });

  const parallaxItems = REDUCED
    ? []
    : [...document.querySelectorAll('[data-parallax]')].map((el) => ({
        el,
        parent: el.parentElement,
        offset: 0,
      }));

  const skewEls = REDUCED ? [] : [...document.querySelectorAll('[data-skew]')];
  let lastY = window.scrollY;
  let lastT = performance.now();
  let vel = 0;

  if (!REDUCED) {
    const nodes = [...document.querySelectorAll('[data-fx]')];
    const cache = new Map();
    nodes.forEach((el) => {
      const kind = el.dataset.fx;
      if (kind === 'type' || kind === 'sweep') cache.set(el, splitGlyphs(el, false));
      else if (kind === 'rise') cache.set(el, splitGlyphs(el, true));
    });

    const play = (el) => {
      el.classList.add('fx-on');
      const kind = el.dataset.fx;
      if (kind === 'type') {
        const { glyphs } = cache.get(el);
        const step = clamp(320 / Math.max(1, glyphs.length), 9, 22);
        glyphs.forEach((g, idx) => {
          g.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 160,
            delay: idx * step,
            fill: 'backwards',
          });
        });
      } else if (kind === 'rise') {
        const { glyphs } = cache.get(el);
        const total = Math.min(34 * glyphs.length, 420);
        glyphs.forEach((g, idx) => {
          const delay = glyphs.length < 2 ? 0 : total * (1 - (1 - idx / (glyphs.length - 1)) ** 2);
          g.animate(
            [
              { transform: `translateY(115%) rotate(${5 + (idx % 3) * 2.5}deg)` },
              { transform: 'translateY(-4%) rotate(-0.8deg)', offset: 0.62 },
              { transform: 'none' },
            ],
            { duration: 860, delay, fill: 'backwards', easing: EASE.snap }
          );
        });
      } else if (kind === 'sweep') {
        const { glyphs } = cache.get(el);
        glyphs.forEach((g, idx) => {
          const ink = getComputedStyle(g).color;
          g.animate(
            [
              { opacity: 0, color: '#4596DA' },
              { opacity: 1, color: '#4596DA', offset: 0.35 },
              { opacity: 1, color: ink },
            ],
            { duration: 480, delay: idx * 7, fill: 'backwards', easing: EASE.out }
          );
        });
      } else if (kind === 'fade') {
        el.animate(
          [
            { opacity: 0, transform: 'translateY(24px)', filter: 'blur(6px)' },
            { opacity: 1, transform: 'none', filter: 'blur(0px)' },
          ],
          { duration: 720, fill: 'backwards', easing: EASE.out }
        );
      } else if (kind === 'media') {
        const img = el.querySelector('img');
        el.animate(
          [
            { clipPath: 'inset(50% 50% 50% 50% round 18px)', easing: 'cubic-bezier(.65, 0, .35, 1)' },
            { clipPath: 'inset(49.2% 0% 49.2% 0% round 18px)', offset: 0.35, easing: EASE.io },
            { clipPath: 'inset(0% 0% 0% 0% round 18px)' },
          ],
          { duration: 980, fill: 'backwards' }
        );
        if (img) {
          img.animate([{ scale: '1.2' }, { scale: '1.03' }], {
            duration: 1250,
            delay: 180,
            fill: 'backwards',
            easing: EASE.out,
          });
        }
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            io.unobserve(entry.target);
            play(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -4% 0px' }
    );
    nodes.forEach((el) => io.observe(el));
  }

  return (dt) => {
    const vh = window.innerHeight;
    const now = performance.now();
    const y = window.scrollY;

    // 1. Scroll-scrubbed letter-by-letter Havelock Blue wave
    scrubs.forEach(({ el, chars }) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -vh * 0.2 || rect.top > vh * 1.2) return;
      const p = clamp((vh * 0.84 - rect.top) / (rect.height + vh * 0.28), 0, 1);
      const trail = 9;
      const head = p * (chars.length + trail);
      chars.forEach((ch, idx) => {
        const local = clamp((head - idx) / trail, 0, 1);
        const eased = 0.16 + 0.84 * local * local * (3 - 2 * local);
        ch.style.opacity = eased.toFixed(2);
        ch.style.color = local > 0 && local < 0.88 ? '#4596DA' : '';
      });
    });

    // 2. Smooth image parallax inside project frames
    const pAlpha = 1 - Math.exp(-8 * dt);
    parallaxItems.forEach((item) => {
      const rect = item.parent.getBoundingClientRect();
      if (rect.bottom < -vh * 0.25 || rect.top > vh * 1.25) return;
      const center = (rect.top + rect.height / 2 - vh / 2) / (vh / 2 + rect.height / 2);
      const target = -clamp(center, -1, 1) * 0.018 * rect.height;
      item.offset += (target - item.offset) * pAlpha;
      item.el.style.translate = `0 ${item.offset.toFixed(2)}px`;
    });

    // 3. Scroll-velocity inertia skew on project grid
    const elapsed = (now - lastT) / 1000;
    if (elapsed > 0.008) {
      const instantVel = elapsed > 0.12 ? 0 : (y - lastY) / elapsed;
      lastY = y;
      lastT = now;
      vel += (instantVel - vel) * (1 - Math.exp(-7 * elapsed));
      const skew = clamp(vel * 0.0009, -1.8, 1.8);
      skewEls.forEach((el) => {
        el.style.transform = Math.abs(skew) > 0.04 ? `skewY(${skew.toFixed(2)}deg)` : '';
      });
    }
  };
}

/* ==========================================================================
   9. Menu Dialog & Contact (Phone + Copy + WhatsApp)
   ========================================================================== */
function setupMenu(curtain) {
  const menu = document.getElementById('studio-menu');
  const toggle = document.getElementById('menu-toggle');
  const closeBtn = document.getElementById('menu-close');
  if (!menu || !toggle) return;

  const close = () => {
    if (menu.open) menu.close();
    toggle.setAttribute('aria-expanded', 'false');
    document.documentElement.style.overflow = '';
  };

  toggle.addEventListener('click', () => {
    if (menu.open) return;
    document.documentElement.style.overflow = 'hidden';
    menu.showModal();
    toggle.setAttribute('aria-expanded', 'true');
  });
  closeBtn?.addEventListener('click', close);
  menu.addEventListener('close', close);
  menu.addEventListener('click', (e) => {
    if (e.target === menu) close();
    const link = e.target.closest('a[data-nav]');
    if (link) {
      e.preventDefault();
      close();
      curtain.navigateTo(link.dataset.nav, link.dataset.navLabel);
    }
  });
}

function setupContact() {
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.dataset.copy;
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      const prev = btn.textContent;
      btn.textContent = 'Copied';
      btn.classList.add('is-copied');
      setTimeout(() => {
        btn.textContent = prev || 'Copy';
        btn.classList.remove('is-copied');
      }, 1800);
    });
  });
}

/* ==========================================================================
   10. Bootstrap Master Animation Loop
   ========================================================================== */
function bootstrap() {
  renderProjects();
  renderAboutAndWorkflow();
  hydrateRolls(document);

  const scroller = setupSmoothScroll();
  const curtain = setupCurtain(scroller);
  const ambient = initAmbientCanvas(document.getElementById('ambient-canvas'));
  const hero3d = initHero3D();
  const portraitReveal = initPortraitSparkle();
  const updateEyes = setupEyeMark();
  const updateCursors = setupCursors();
  const updateScrollFX = setupScrollFX();

  setupMenu(curtain);
  setupContact();

  const header = document.getElementById('site-header');
  let lastScroll = window.scrollY;

  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.closest('#studio-menu')) return;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      curtain.navigateTo(link.dataset.nav, link.dataset.navLabel);
    });
  });

  document.getElementById('back-to-top')?.addEventListener('click', () => {
    curtain.navigateTo('top', 'HOME');
  });

  let lastTs = performance.now();
  function tick(ts) {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    scroller.step(dt);
    hero3d?.step?.(dt);
    portraitReveal?.step?.(dt);
    updateEyes(dt);
    updateCursors(dt);
    updateScrollFX(dt);

    const y = window.scrollY;
    header?.classList.toggle('is-scrolled', y > 32);
    if (y < 140 || y < lastScroll - 6) header?.classList.remove('is-hidden');
    else if (y > lastScroll + 6 && !document.getElementById('studio-menu')?.open) {
      header?.classList.add('is-hidden');
    }
    if (Math.abs(y - lastScroll) > 6 || y < 140) lastScroll = y;

    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    ambient.setProgress(y / max);

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  curtain.boot();

  window.addEventListener('pagehide', () => {
    ambient.dispose();
    hero3d?.dispose?.();
    portraitReveal?.dispose?.();
  });
}

bootstrap();
