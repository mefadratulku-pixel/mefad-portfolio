// Apple-level minimalist UI sound design, synthesized live via WebAudio.
// Zero audio files, ON by default (persisted in localStorage), auto-unlocks
// cleanly on first user gesture. Tuned to a warm C-major/F-pentatonic palette:
//   hover  : whisper-soft ceramic glass tick (throttled, zero fatigue)
//   click  : physical haptic detent (warm sub-body + micro wood/glass tap)
//   tab    : calm harmonic fifth switch (Vision Pro / macOS feel)
//   layout : tactile two-step mechanical toggle
//   toggle : warm ascending triad (On) / soft descending resolve (Off)
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const SOUND_KEY = 'portfolio-sound-v2';
let soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
let ctx = null, master = null, verb = null;

function ensureAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();

    // Warm acoustic bus: soft rolloff removes digital harshness completely.
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 4600;
    lpf.Q.value = 0.5;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.knee.value = 28;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;

    master = ctx.createGain();
    master.gain.value = 1.0;
    master.connect(lpf).connect(comp).connect(ctx.destination);

    // Tight stereo room early reflections (0.18s velvet decay) for natural depth.
    try {
      const dur = 0.18;
      const len = Math.floor(ctx.sampleRate * dur);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, 4.2) * (1 - Math.exp(-t * 40));
          d[i] = (Math.random() * 2 - 1) * env;
        }
      }
      verb = ctx.createConvolver();
      verb.buffer = ir;
      const wet = ctx.createGain();
      wet.gain.value = 0.16;
      verb.connect(wet).connect(lpf);
    } catch {
      verb = null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return true;
}

// Unlock AudioContext on the very first user gesture (required by Chrome/Safari/iOS).
function unlockAudio() {
  if (!soundOn || !ensureAudio()) return;
  try {
    const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
  if (ctx.state === 'running') {
    document.removeEventListener('pointerdown', unlockAudio, true);
    document.removeEventListener('keydown', unlockAudio, true);
    document.removeEventListener('touchstart', unlockAudio, true);
  }
}
document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
document.addEventListener('keydown', unlockAudio, { capture: true, passive: true });
document.addEventListener('touchstart', unlockAudio, { capture: true, passive: true });

// Helper: runs sound callback once AudioContext is guaranteed running.
function withAudio(fn) {
  if (!soundOn || !ensureAudio()) return;
  if (ctx.state === 'running') {
    fn(ctx.currentTime);
  } else {
    ctx.resume().then(() => fn(ctx.currentTime)).catch(() => {});
  }
}

// Smooth sine/triangle voice with click-free envelope.
function tone(freq, endFreq, at, dur, peak, send = 0.25, type = 'sine') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (endFreq && endFreq !== freq) {
    o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), at + dur);
  }
  const atk = Math.min(0.006, dur * 0.2);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  if (send && verb) {
    const s = ctx.createGain();
    s.gain.value = send;
    g.connect(s).connect(verb);
  }
  o.start(at);
  o.stop(at + dur + 0.04);
}

// Damped wood/ceramic haptic transient.
function tapNoise(freq, q, at, dur, peak) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, at);
  bp.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + 0.0018);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp).connect(g).connect(master);
  src.start(at);
  src.stop(at + dur + 0.02);
}

const drift = () => 0.996 + Math.random() * 0.008;

let lastHover = 0;
function playHover() {
  if (!soundOn || !ctx || ctx.state !== 'running') return;
  const now = performance.now();
  if (now - lastHover < 110) return;
  lastHover = now;
  const t = ctx.currentTime, k = drift();
  tone(1046.5 * k, 1174.66 * k, t, 0.042, 0.048, 0.35);
  tapNoise(2600 * k, 3.4, t, 0.012, 0.036);
}

function playClick() {
  withAudio(t => {
    const k = drift();
    // Physical haptic detent: warm low body + crisp ceramic micro-click.
    tone(190 * k, 80 * k, t, 0.056, 0.24, 0.12);
    tone(587.33 * k, 440 * k, t, 0.03, 0.055, 0.25);
    tapNoise(1750 * k, 2.6, t, 0.012, 0.075);
  });
}

function playTab() {
  withAudio(t => {
    const k = drift();
    // Calm harmonic fifth mode switch (C5 -> G5 with soft airy glint).
    tapNoise(2100 * k, 2.8, t, 0.015, 0.055);
    tone(523.25 * k, 523.25 * k, t, 0.18, 0.085, 0.5);
    tone(783.99 * k, 783.99 * k, t + 0.038, 0.25, 0.082, 0.6);
    tone(1567.98 * k, 1567.98 * k, t + 0.038, 0.16, 0.018, 0.55);
  });
}

function playLayout() {
  withAudio(t => {
    const k = drift();
    tone(587.33 * k, 523.25 * k, t, 0.046, 0.08, 0.22);
    tone(698.46 * k, 698.46 * k, t + 0.042, 0.09, 0.074, 0.35);
  });
}

function playToggle(enabled) {
  if (!ensureAudio()) return;
  const run = t => {
    if (enabled) {
      tone(523.25, 523.25, t, 0.16, 0.09, 0.5);
      tone(659.25, 659.25, t + 0.05, 0.2, 0.084, 0.55);
      tone(783.99, 783.99, t + 0.1, 0.26, 0.078, 0.62);
    } else {
      tone(783.99, 783.99, t, 0.12, 0.068, 0.38);
      tone(523.25, 523.25, t + 0.048, 0.18, 0.062, 0.38);
    }
  };
  if (ctx.state === 'running') run(ctx.currentTime);
  else ctx.resume().then(() => run(ctx.currentTime)).catch(() => {});
}

if (FINE_POINTER) {
  document.addEventListener('pointerenter', e => {
    if (e.target && e.target.matches && e.target.matches('.tab, .top-links a, .top-links button, .cv-btn, .card')) {
      playHover();
    }
  }, true);
}

// Helper: spawns a smooth, dual-wave liquid ripple centered at (clientX, clientY).
function spawnLiquidRipple(host, clientX, clientY, cls = 'ripple', scale = 2.1, dual = false) {
  if (REDUCED_MOTION || !host) return;
  const rect = host.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * scale;
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const make = extra => {
    const el = document.createElement('span');
    el.className = extra ? `${cls} ${extra}` : cls;
    el.style.width = el.style.height = size + 'px';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    host.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  };
  make('');
  if (dual) make('ring');
}

// Single delegated pointerdown handler for instant audio + tactile liquid ripple.
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#soundBtn')) {
    if (e.target.closest('.tab')) playTab();
    else if (e.target.closest('#layoutBtn')) playLayout();
    else if (e.target.closest('a, button, .card')) playClick();
  }
  const el = e.target.closest('.tab, button, .cv-btn, .card');
  if (!el) return;
  const host = el.classList.contains('card') ? (el.querySelector('.thumb') || el) : el;
  host.classList.add('ripple-host');
  spawnLiquidRipple(host, e.clientX, e.clientY, 'ripple', el.classList.contains('card') ? 1.5 : 2.1, el.classList.contains('card') || el.classList.contains('cv-btn'));
}, { passive: true });

// ---- Portfolio filtering & zero-reflow masonry ----
const titles = { selected: 'Selected work', case: 'Case studies', recognition: 'Recognition' };
const grid = document.getElementById('grid');
const bar = document.querySelector('.bar');
const count = document.getElementById('count');
const title = document.getElementById('sectionTitle');
const tabs = [...document.querySelectorAll('.tab[data-filter]')];
const items = grid ? [...grid.querySelectorAll('[data-cat]')] : [];
let colCount = 0, current = null, fadeTimer = null;

function getColCount() {
  if (!grid || grid.classList.contains('single')) return 1;
  if (window.matchMedia('(min-width: 680px)').matches) return 2;
  return 1;
}

function estimateHeight(el) {
  if (el.classList.contains('awards')) return 1.1;
  const img = el.querySelector('img');
  if (img && img.getAttribute('width') && img.getAttribute('height')) {
    const w = parseFloat(img.getAttribute('width')) || 1;
    const h = parseFloat(img.getAttribute('height')) || 1;
    return (h / w) + 0.28; // normalized aspect height + card text chrome
  }
  return 1.0;
}

function layoutMasonry() {
  if (!grid) return;
  if (current === 'selected') {
    grid.classList.add('h-gallery');
    grid.setAttribute('tabindex', '0');
    grid.setAttribute('aria-label', 'Selected work, scroll sideways');
    items.forEach(el => grid.appendChild(el));
    return;
  }
  grid.classList.remove('h-gallery');
  grid.removeAttribute('tabindex');
  const cols = getColCount();
  colCount = cols;
  const colEls = Array.from({ length: cols }, () => {
    const d = document.createElement('div');
    d.className = 'col';
    return d;
  });
  const heights = new Array(cols).fill(0);
  items.forEach(el => {
    if (el.hidden) { colEls[0].appendChild(el); return; }
    let minIdx = 0;
    for (let i = 1; i < cols; i++) {
      if (heights[i] < heights[minIdx]) minIdx = i;
    }
    colEls[minIdx].appendChild(el);
    heights[minIdx] += estimateHeight(el);
  });
  grid.replaceChildren(...colEls);
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const cols = getColCount();
    if (cols !== colCount) { layoutMasonry(); armReveal(); }
  }, 150);
}, { passive: true });


// Reveal cards on scroll.
const revealIO = ('IntersectionObserver' in window) ? new IntersectionObserver(es => {
  es.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      revealIO.unobserve(e.target);
    }
  });
}, { threshold: 0.04, rootMargin: '0px 0px -3% 0px' }) : null;

function armReveal() {
  let idx = 0;
  document.querySelectorAll('.card:not([hidden]), .awards:not([hidden])').forEach(el => {
    if (el.closest('.pin-track')) return; // gallery has its own rising reveal
    if (el.classList.contains('in')) return;
    const r = el.getBoundingClientRect();
    const delay = Math.min(idx * 40, 200);
    el.style.setProperty('--stagger', delay + 'ms');
    idx++;
    if (!revealIO || (r.top < innerHeight && r.bottom > 0)) el.classList.add('in');
    else revealIO.observe(el);
  });
}

// Scroll-triggered staggered reveal for the About editorial lines.
const aboutLines = [...document.querySelectorAll('.reveal-line')];
if (aboutLines.length) {
  if (!('IntersectionObserver' in window) || REDUCED_MOTION) {
    aboutLines.forEach(el => el.classList.add('in'));
  } else {
    aboutLines.forEach((el, i) => el.style.setProperty('--rd', Math.min(i * 90, 420) + 'ms'));
    const aboutIO = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          aboutIO.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    aboutLines.forEach(el => aboutIO.observe(el));
  }
}

// Scroll-linked sequential highlights inside About bio (living-in-the-system feel).
const sysBio = document.querySelector('.about-bio');
const sysMarks = [...document.querySelectorAll('.sys-hl')];
if (sysBio && sysMarks.length) {
  if (REDUCED_MOTION) {
    sysMarks.forEach(m => m.classList.add('lit'));
  } else {
    let bioTop = 0;
    const measureBio = () => { bioTop = sysBio.getBoundingClientRect().top + scrollY; };
    measureBio(); addEventListener('resize', measureBio, { passive: true });
    const updateHighlights = () => {
      if (Math.abs(scrollY + innerHeight / 2 - bioTop) > innerHeight * 1.6) return;
      const r = { top: bioTop - scrollY };
      const vh = window.innerHeight;
      // Start lighting when bio enters lower 88% of screen, finish by upper 36%.
      const start = vh * 0.88;
      const end = vh * 0.36;
      const progress = Math.min(1, Math.max(0, (start - r.top) / Math.max(1, start - end)));
      sysMarks.forEach((m, i) => {
        const threshold = (i + 0.35) / (sysMarks.length + 0.35);
        m.classList.toggle('lit', progress >= threshold);
      });
    };
    window.addEventListener('scroll', updateHighlights, { passive: true });
    updateHighlights();
  }
}

// ---- Living site details: scroll rail, portrait parallax ----
if (!document.querySelector('.case-page')) {
  const rail = document.createElement('div');
  rail.id = 'scrollRail';
  rail.setAttribute('aria-hidden', 'true');
  document.body.prepend(rail);
  const portraitImg = document.querySelector('.about-portrait img');
  let sRaf = 0, railMax = 1;
  const measureRail = () => { railMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); };
  measureRail(); addEventListener('resize', measureRail, { passive: true }); addEventListener('load', measureRail);
  const onScrollLive = () => {
    if (sRaf) return;
    sRaf = requestAnimationFrame(() => {
      sRaf = 0;
      const max = railMax;
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      rail.style.setProperty('--sp', p.toFixed(4));
      if (portraitImg && !REDUCED_MOTION) {
        // Gentle settle as you reach the bottom of the page (0px at bottom).
        const remain = Math.max(0, max - window.scrollY);
        const shift = Math.min(18, remain * 0.045);
        portraitImg.style.setProperty('--py', shift.toFixed(1) + 'px');
      }
    });
  };
  window.addEventListener('scroll', onScrollLive, { passive: true });
  onScrollLive();
}

function paintTabs(name) {
  let activeBtn = null;
  tabs.forEach(b => {
    const on = b.dataset.filter === name;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
    if (on) activeBtn = b;
  });
  moveTabIndicator(activeBtn);
  if (activeBtn && tabBar) {
    const target = activeBtn.offsetLeft - (tabBar.clientWidth - activeBtn.offsetWidth) / 2;
    tabBar.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
    setTimeout(() => moveTabIndicator(activeBtn), 420);
  }
}

// Gliding lime highlighter indicator under the active tab.
const tabBar = document.querySelector('.tabs');
let tabIndicator = null;
if (tabBar && tabs.length) {
  tabIndicator = document.createElement('span');
  tabIndicator.className = 'tab-indicator';
  tabIndicator.setAttribute('aria-hidden', 'true');
  tabBar.appendChild(tabIndicator);
}
function moveTabIndicator(btn) {
  if (!tabIndicator || !tabBar || !btn) return;
  const barRect = tabBar.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  const x = btnRect.left - barRect.left + tabBar.scrollLeft;
  const w = btnRect.width;
  tabIndicator.style.setProperty('--tx', x.toFixed(1) + 'px');
  tabIndicator.style.setProperty('--tw', w.toFixed(1));
  tabIndicator.classList.add('ready');
}
window.addEventListener('resize', () => {
  const active = tabs.find(b => b.classList.contains('is-on'));
  if (active) moveTabIndicator(active);
}, { passive: true });
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    const active = tabs.find(b => b.classList.contains('is-on'));
    if (active) moveTabIndicator(active);
  });
}

// Mathematical print-slug ratio metadata on visual cards (e.g. 16:9, 4:5, 1:1).
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
function formatRatio(w, h) {
  if (!w || !h) return '';
  const g = gcd(w, h);
  const rw = Math.round(w / g), rh = Math.round(h / g);
  if (rw <= 20 && rh <= 20) return `${rw}:${rh}`;
  return (w / h).toFixed(2) + ':1';
}
items.forEach(el => {
  if (!el.classList.contains('card') || el.classList.contains('case-card')) return;
  const meta = el.querySelector('.meta');
  const img = el.querySelector('img');
  if (!meta || !img || meta.querySelector('.ratio')) return;
  const w = parseInt(img.getAttribute('width'), 10);
  const h = parseInt(img.getAttribute('height'), 10);
  const label = formatRatio(w, h);
  if (!label) return;
  const s = document.createElement('span');
  s.className = 'ratio';
  s.textContent = label;
  meta.appendChild(s);
});

// Quiet reading progress hairline on case study pages.
if (document.querySelector('.case-page')) {
  const prog = document.createElement('div');
  prog.id = 'readProgress';
  prog.setAttribute('aria-hidden', 'true');
  document.body.prepend(prog);
  let progMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  addEventListener('resize', () => { progMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }, { passive: true });
  const updateProg = () => {
    const max = progMax;
    const p = Math.min(1, Math.max(0, window.scrollY / max));
    prog.style.setProperty('--p', p.toFixed(4));
  };
  window.addEventListener('scroll', updateProg, { passive: true });
  updateProg();
}

function doFilter(name) {
  let shown = 0;
  items.forEach(el => {
    const on = el.dataset.cat.split(' ').includes(name);
    el.hidden = !on;
    if (on && el.classList.contains('card')) shown++;
  });
  layoutMasonry();
  if (title) title.textContent = titles[name];
  if (count) count.textContent = shown + (shown === 1 ? ' item' : ' items');
  armReveal();
  requestAnimationFrame(() => grid.classList.remove('fading'));
}

function applyFilter(name, opts = {}) {
  if (!grid || !titles[name]) return;
  const changed = name !== current;
  current = name;
  paintTabs(name);
  if (opts.hash !== false && location.hash !== '#' + name) {
    history.pushState({ filter: name }, '', '#' + name);
  }
  const barH = bar ? bar.offsetHeight : 0;
  const needScroll = opts.scroll !== false && grid.getBoundingClientRect().top < barH - 4;
  clearTimeout(fadeTimer);
  if (!changed && !opts.force) { grid.classList.remove('fading'); return; }
  grid.classList.add('fading');
  fadeTimer = setTimeout(() => {
    doFilter(name);
    if (needScroll) {
      const y = grid.getBoundingClientRect().top + scrollY - barH - 8;
      window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    }
  }, 140);
}

tabs.forEach(btn => btn.addEventListener('click', () => applyFilter(btn.dataset.filter)));
window.addEventListener('popstate', () => {
  const name = location.hash.slice(1);
  applyFilter(titles[name] ? name : 'selected', { hash: false });
});

const initial = titles[location.hash.slice(1)] ? location.hash.slice(1) : 'selected';
if (grid) { current = initial; paintTabs(initial); doFilter(initial); }

// Split/grid vs single column toggle.
const layoutBtn = document.getElementById('layoutBtn');
document.body.dataset.layout = 'split';
if (layoutBtn) {
  layoutBtn.addEventListener('click', () => {
    const single = grid.classList.toggle('single');
    grid.classList.toggle('split', !single);
    layoutBtn.setAttribute('aria-pressed', String(single));
    document.body.dataset.layout = single ? 'single' : 'split';
    layoutMasonry();
    armReveal();
  });
}

// Sound toggle button.
const soundBtn = document.getElementById('soundBtn');
function paintSound() {
  if (!soundBtn) return;
  soundBtn.textContent = soundOn ? '[Sound On]' : '[Sound Off]';
  soundBtn.setAttribute('aria-pressed', String(soundOn));
}
paintSound();
if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
    paintSound();
    playToggle(soundOn);
  });
}

// Stable Download CV button with a slow, eye-soothing lime ripple fill.
const cvBtn = document.querySelector('.cv-btn');
if (cvBtn) {
  const fill = document.createElement('span');
  fill.className = 'cv-fill';
  fill.setAttribute('aria-hidden', 'true');
  cvBtn.appendChild(fill);
  const setOrigin = e => {
    const rect = cvBtn.getBoundingClientRect();
    cvBtn.style.setProperty('--fx', `${((e.clientX - rect.left) / rect.width * 100).toFixed(1)}%`);
    cvBtn.style.setProperty('--fy', `${((e.clientY - rect.top) / rect.height * 100).toFixed(1)}%`);
  };
  cvBtn.addEventListener('pointerenter', setOrigin, { passive: true });
  cvBtn.addEventListener('pointerleave', setOrigin, { passive: true });
}

// Subtle matte light sheen tracking cursor across artwork cards (gallery-grade, calm).
if (grid && !REDUCED_MOTION && FINE_POINTER) {
  grid.addEventListener('pointermove', e => {
    const thumb = e.target.closest && e.target.closest('.thumb');
    if (!thumb) return;
    const rect = thumb.getBoundingClientRect();
    thumb.style.setProperty('--sx', `${((e.clientX - rect.left) / rect.width * 100).toFixed(1)}%`);
    thumb.style.setProperty('--sy', `${((e.clientY - rect.top) / rect.height * 100).toFixed(1)}%`);
  }, { passive: true });
}

// ---- Figma-style sharp collaborator cursor (desktop fine pointer only) ----
if (FINE_POINTER && !REDUCED_MOTION) {
  const fc = document.createElement('div');
  fc.className = 'figma-cursor';
  fc.setAttribute('aria-hidden', 'true');
  fc.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="M4 2.5L20 11.2L12.1 13.1L8.9 20.8L4 2.5Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="miter"/></svg><span class="figma-tag">Mefad</span>`;
  document.body.appendChild(fc);
  document.body.classList.add('has-cursor');
  const tag = fc.querySelector('.figma-tag');

  let visible = false, lastLabel = 'Mefad', lastActive = false;
  let tx = -60, ty = -60, cx = -60, cy = -60, cRaf = 0;
  const setTag = (text, active) => {
    if (text !== lastLabel) { tag.textContent = text; lastLabel = text; }
    if (active !== lastActive) { fc.classList.toggle('active', active); lastActive = active; }
  };
  const tickCursor = () => {
    cx += (tx - cx) * 0.36;
    cy += (ty - cy) * 0.36;
    fc.style.setProperty('--fx', cx.toFixed(1) + 'px');
    fc.style.setProperty('--fy', cy.toFixed(1) + 'px');
    if (Math.abs(tx - cx) > 0.2 || Math.abs(ty - cy) > 0.2) {
      cRaf = requestAnimationFrame(tickCursor);
    } else {
      cRaf = 0;
    }
  };

  window.addEventListener('pointermove', e => {
    tx = e.clientX - 3;
    ty = e.clientY - 2;
    if (!visible) {
      cx = tx; cy = ty;
      visible = true;
      fc.classList.add('on');
    }
    if (!cRaf) cRaf = requestAnimationFrame(tickCursor);
    const card = e.target.closest && e.target.closest('.card');
    if (card && !card.hidden) {
      const t = card.querySelector('h3');
      setTag(t ? t.textContent.trim() : 'View', true);
    } else if (e.target.closest && e.target.closest('.cv-btn')) {
      setTag('Download CV', true);
    } else if (e.target.closest && e.target.closest('#soundBtn')) {
      setTag(soundOn ? 'Mute' : 'Sound On', true);
    } else if (e.target.closest && e.target.closest('.tab')) {
      const b = e.target.closest('.tab');
      setTag(b.textContent.trim().replace(/[\[\]]/g, ''), true);
    } else if (e.target.closest && e.target.closest('#layoutBtn')) {
      setTag(document.body.dataset.layout === 'single' ? 'Split View' : 'Single View', true);
    } else if (e.target.closest && e.target.closest('a, button')) {
      setTag('Open', true);
    } else {
      setTag('Mefad', false);
    }
  }, { passive: true });

  document.addEventListener('mouseleave', () => {
    visible = false;
    fc.classList.remove('on');
  });
  window.addEventListener('mousedown', () => fc.classList.add('down'), { passive: true });
  window.addEventListener('mouseup', () => fc.classList.remove('down'), { passive: true });
}

// ---- Flow: dock tabs, gallery capture zone ----
// Wheel/touch starting on the gallery (images + ruler) drives the
// 21 works horizontally. Scrolling outside it moves the page past
// naturally. No pin, no Skip button, no scroll trap at the ends.
(() => {
  const root = document.documentElement;
  const barEl = document.querySelector('.bar');
  const brand = document.querySelector('.brand');
  const wrap = document.querySelector('.pin-wrap');
  const track = document.getElementById('pinTrack');
  const pinCount = document.getElementById('pinCount');
  const pinRuler = document.getElementById('pinRuler');
  const pinStrip = document.getElementById('pinStrip');
  // Moving ruler: one big tick (64px unit) per work, numbers on the strip.
  // The strip itself slides left/right with the gallery past the fixed
  // center marker, like a real scale moving under a pointer.
  const RULER_UNIT = 64, RULER_N = 21;
  const RULER_MIN = -5, RULER_MAX = 26;
  if (pinStrip) {
    pinStrip.style.width = ((RULER_MAX - RULER_MIN) * RULER_UNIT + 1) + 'px';
    let nums = '';
    for (let i = RULER_MIN; i <= RULER_MAX; i++) nums += `<b data-n="${i}" style="left:${(i - RULER_MIN) * RULER_UNIT}px">${i}</b>`;
    pinStrip.innerHTML = nums;
  }
  const tabsNav = [...document.querySelectorAll('.tab[data-target]')];

  // Velocity wobble, mechanics from Mefad's MuseMind clone
  // (StayUpdatedSection): scrollBoost += dy*0.24 clamped +-34,
  // wheel += deltaY*0.08, boost decays *0.92/frame, dragVel decays
  // *0.88. Skew = clamp(dragVel*0.45) while dragging, else
  // clamp(-scrollBoost*0.42), hard cap +-10deg, skewX only, images
  // only. Clone's -0.32 rest term is its auto-marquee; our gallery
  // has no marquee, so rest stays upright. No spring, no rotate.
  let scrollBoost = 0, dragVelClone = 0, skewDeg = 0, lastSkew = 0, stripVel = 0, lastStripX = 0;
  let raf = 0, lastT = performance.now(), lastScrollT = 0, lastWindowY = scrollY;
  const thumbs = track ? [...track.querySelectorAll('.thumb')] : [];
  const thumbImgs = thumbs.map(t => t.querySelector('img'));
  let decodedTo = -1;
  const jellyApply = () => {
    const center = Math.round(prog * (RULER_N - 1));
    // Skew every thumb, not just near center: a window made entering
    // images arrive straight then pop bent in front of the eyes.
    // 21 transform writes per frame is cheap, compositor-only.
    const t = skewDeg ? `skewX(${skewDeg.toFixed(3)}deg)` : '';
    for (let i = 0; i < thumbs.length; i++) thumbs[i].style.transform = t;
    if (center + 6 > decodedTo) {
      decodedTo = center + 6;
      for (let i = Math.max(0, center - 1); i <= Math.min(thumbImgs.length - 1, decodedTo); i++) {
        const img = thumbImgs[i];
        if (img && !img.complete) { img.loading = 'eager'; if (img.decode) img.decode().catch(() => {}); }
      }
    }
  };
  window.__dragVel = (px) => { dragVelClone = px; };
  // Dock + pin state, all lerped in one rAF loop, one clock.
  // Geometry cached in measure(); the loop does zero layout reads.
  let dock = 0, dockTarget = 0, prog = 0, progTarget = 0, dist = 0, wheelTarget = null, wheelX = null;
  // Auto motion: slow soothing drift, ping-pong at the ends, pauses
  // for hover/touch/drag/wheel and resumes after idle.
  let autoDir = 1, autoSpeed = 0, autoX = null, hoverGallery = false, galleryVisible = true;
  let autoResumeAt = performance.now() + 700, autoTimer = 0;
  const noteInteract = (delay) => { autoX = null;
    autoResumeAt = Math.max(autoResumeAt, performance.now() + (delay || 2500));
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => kick(), (delay || 2500) + 40);
  };
  let barDocTop = 0, wrapDocTop = 0, rulerW = 0, lastCount = -1, lastAria = -1;
  const topEl = document.querySelector('.top');
  const rulerNums = pinStrip ? [...pinStrip.querySelectorAll('b')] : [];
  const measure = () => {
    // Reserve each card's exact width from its aspect ratio, so lazy
    // image loads never shift the strip or the ruler mapping.
    const maxH = innerWidth <= 760 ? innerHeight * 0.58 : Math.min(innerHeight * 0.6, 600);
    for (let i = 0; i < thumbs.length; i++) {
      const img = thumbImgs[i]; if (!img) continue;
      const aspect = (+img.getAttribute('width') || 1) / (+img.getAttribute('height') || 1);
      thumbs[i].style.width = Math.min(innerWidth * 0.84, maxH * aspect).toFixed(1) + 'px';
    }
    if (brand) {
      const bw = Math.ceil(brand.getBoundingClientRect().width) + 'px';
      if (barEl) barEl.style.setProperty('--brand-w', bw);
      root.style.setProperty('--brand-w', bw);
    }
    if (barEl) barDocTop = barEl.getBoundingClientRect().top + scrollY;
    if (wrap && track) {
      wrapDocTop = wrap.getBoundingClientRect().top + scrollY;
      dist = Math.max(0, track.scrollWidth - track.clientWidth);
    }
    if (pinRuler) rulerW = pinRuler.clientWidth;
  };
  const targets = () => {
    const barTop = Math.max(0, barDocTop - scrollY);
    const raw = Math.min(1, Math.max(0, 1 - barTop / 220));
    dockTarget = raw * raw * (3 - 2 * raw);
    if (track && dist > 0) progTarget = Math.min(1, Math.max(0, track.scrollLeft / dist));
  };
  const apply = () => {
    if (barEl) barEl.style.setProperty('--dock', dock.toFixed(4));
    if (topEl) topEl.style.setProperty('--dock', dock.toFixed(4));
    const docked = dock > 0.55;
    if (document.body.classList.contains('nav-docked') !== docked) document.body.classList.toggle('nav-docked', docked);
    // Track is a native horizontal scroller; no transform needed.
    const count = Math.round(prog * 20) + 1;
    if (pinCount && count !== lastCount) { lastCount = count; pinCount.textContent = count + ' / 21'; }
    if (pinStrip && pinRuler) {
      const cx = rulerW / 2;
      pinStrip.style.transform = `translate3d(${(cx - (prog * (RULER_N - 1) + 1 - RULER_MIN) * RULER_UNIT).toFixed(2)}px,0,0)`;
      // Wave: scale/opacity only, numbers near current only.
      const pos = prog * (RULER_N - 1) + 1;
      for (const b of rulerNums) {
        const d = Math.abs(+b.dataset.n - pos);
        if (d > 3.4) { if (b._wave) { b._wave = 0; b.style.transform = 'translateX(-50%)'; b.style.opacity = '.45'; b.classList.remove('on'); } continue; }
        b._wave = 1;
        const mag = 1 + 0.85 * Math.exp(-(d * d) / 1.62);
        b.style.transform = `translateX(-50%) scale(${mag.toFixed(3)})`;
        b.style.opacity = (0.45 + 0.55 * (mag - 1) / 0.85).toFixed(3);
        b.classList.toggle('on', Math.round(pos) === +b.dataset.n);
      }
      const aria = Math.round(prog * 100);
      if (aria !== lastAria) { lastAria = aria; pinRuler.setAttribute('aria-valuenow', String(aria)); }
    }
    window.__pinProgress = prog;
  };
  const tick = (now) => {
    const dt = Math.min(50, Math.max(1, now - lastT)); lastT = now;
    const f = dt / 16.667; // delta-time: frame-rate independent lerp
    const canAuto = !REDUCED_MOTION && track && dist > 0 && galleryVisible && !hoverGallery &&
      !window.__galleryDragging && wheelTarget === null && now >= autoResumeAt &&
      document.body.dataset.view === 'selected' && !document.hidden;
    if (canAuto) {
      const baseSpeed = innerWidth <= 760 ? 0.4 : 0.65; // px/frame, phone slower
      const toEnd = autoDir > 0 ? dist - track.scrollLeft : track.scrollLeft;
      const ease = Math.max(0.18, Math.min(1, toEnd / 140)); // gentle approach
      autoSpeed += (baseSpeed * ease - autoSpeed) * (1 - Math.pow(1 - 0.04, f));
      // Fractional accumulator: 0.4px/frame on phone would round
      // away if written straight to scrollLeft each frame.
      if (autoX === null || Math.abs(autoX - track.scrollLeft) > 2) autoX = track.scrollLeft;
      autoX += autoDir * autoSpeed * f;
      if (autoX >= dist) { autoX = dist; autoDir = -1; autoSpeed = 0; }
      else if (autoX <= 0) { autoX = 0; autoDir = 1; autoSpeed = 0; }
      track.scrollLeft = autoX;
      window.__autoDir = autoDir; window.__autoSpeed = autoSpeed;
    } else if (autoSpeed) {
      autoSpeed *= Math.pow(0.9, f);
      if (autoSpeed < 0.01) autoSpeed = 0;
      window.__autoSpeed = autoSpeed;
    }
    if (track && wheelTarget !== null) {
      // Fractional accumulator, same rounding trap as auto drift.
      if (wheelX === null || Math.abs(wheelX - track.scrollLeft) > 2) wheelX = track.scrollLeft;
      const gap = wheelTarget - wheelX;
      if (Math.abs(gap) < 0.5) { track.scrollLeft = wheelTarget; wheelTarget = null; wheelX = null; }
      else { wheelX += gap * (1 - Math.pow(1 - 0.11, f)); track.scrollLeft = wheelX; } // butter glide
    }
    targets();
    const dragging = !!window.__galleryDragging;
    dock += (dockTarget - dock) * (1 - Math.pow(1 - 0.16, f));
    // Butter lag 0.11 like the reference; tighter under the finger
    // so drag never rubber-bands behind the touch point.
    prog += (progTarget - prog) * (1 - Math.pow(1 - (dragging ? 0.34 : 0.11), f));
    if (!REDUCED_MOTION) {
      const dy = scrollY - lastWindowY; lastWindowY = scrollY;
      if (!dragging && dy) scrollBoost = Math.max(-34, Math.min(34, scrollBoost + dy * 0.24));
      if (dragging) scrollBoost *= Math.pow(0.85, f);
      else { scrollBoost *= Math.pow(0.92, f); dragVelClone *= Math.pow(0.88, f); }
      // Native strip movement (touch swipe, trackpad, ruler, mouse
      // drag) feeds the same clone skew: advancing = negative skew,
      // exactly like dragging the images left. Decays *0.88 at rest.
      const stripDx = track ? track.scrollLeft - lastStripX : 0;
      if (track) lastStripX = track.scrollLeft;
      stripVel = stripDx ? -stripDx : stripVel * Math.pow(0.88, f);
      const stripSkew = stripVel * 0.45;
      const pageSkew = -scrollBoost * 0.42;
      const combinedVel = dragging ? dragVelClone * 0.45
        : (Math.abs(stripSkew) >= Math.abs(pageSkew) ? stripSkew : pageSkew);
      const clamped = Math.max(-10, Math.min(10, combinedVel));
      skewDeg = Math.abs(clamped) < 0.05 ? 0 : clamped;
      if (skewDeg !== lastSkew) { lastSkew = skewDeg; jellyApply(); }
      window.__skewDeg = skewDeg;
    } else { lastWindowY = scrollY; }
    apply();
    const busy = canAuto || autoSpeed > 0 || wheelTarget !== null || Math.abs(dockTarget - dock) > 0.0008 || Math.abs(progTarget - prog) > 0.0004 || Math.abs(scrollBoost) > 0.05 || Math.abs(dragVelClone) > 0.05 || Math.abs(stripVel) > 0.05 || skewDeg !== 0 || (now - lastScrollT < 220);
    if (busy) raf = requestAnimationFrame(tick);
    else { dock = dockTarget; prog = progTarget; wheelTarget = null; scrollBoost = 0; dragVelClone = 0; stripVel = 0; skewDeg = 0; lastSkew = 0; jellyApply(); apply(); raf = 0; }
  };
  const kick = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } };

  measure(); targets(); dock = dockTarget; prog = progTarget; apply();
  autoTimer = setTimeout(() => kick(), 760); // start auto drift after load
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); kick(); });
  addEventListener('resize', () => { measure(); kick(); }, { passive: true });
  addEventListener('load', () => { measure(); kick(); });
  addEventListener('scroll', (e) => { if (e.target !== document) return; lastScrollT = performance.now(); if (autoResumeAt < lastScrollT + 900) noteInteract(900); kick(); }, { passive: true }); // page scroll only, not the track's own
  addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > 0) scrollBoost = Math.max(-34, Math.min(34, scrollBoost + e.deltaY * 0.08)); noteInteract(2200); kick(); }, { passive: true });

  // Tabs switch views. Only Selected is in the main scroll flow;
  // Case Study / Recognition / Education / Contact appear only when clicked.
  const VIEWS = ['selected','case','recognition','education','contact'];
  const paint = (name) => tabsNav.forEach(b => {
    const on = b.dataset.target === name;
    b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
    if (on) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  });
  const showView = (name, push) => {
    if (!VIEWS.includes(name)) name = 'selected';
    document.body.dataset.view = name;
    paint(name);
    if (push) history.pushState(null, '', name === 'selected' ? location.pathname : '#' + name);
    measure(); kick();
    if (name === 'selected') {
      const y = barEl ? barEl.getBoundingClientRect().top + scrollY - 56 : 0;
      scrollTo({ top: Math.max(0, y), behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    } else {
      scrollTo(0, 0);
    }
  };
  tabsNav.forEach(b => b.addEventListener('click', () => showView(b.dataset.target, true)));
  // Drag the ruler strip itself: pulling it left advances the gallery,
  // pulling right goes back, 1:1 with the strip movement. No seek jump.
  if (pinRuler) {
    let dragging = false, dragX = 0, dragProg = 0, dragLastX = 0, dragLastT = 0;
    const goProg = (p) => {
      wheelTarget = null;
      p = Math.min(1, Math.max(0, p));
      if (track) track.scrollLeft = p * dist;
      kick();
    };
    pinRuler.addEventListener('pointerdown', (e) => {
      dragging = true; window.__galleryDragging = true; noteInteract(2500); dragX = dragLastX = e.clientX; dragProg = progTarget;
      dragVelClone = 0; dragLastT = performance.now();
      pinRuler.setPointerCapture(e.pointerId);
    });
    pinRuler.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      // Same wobble feed as image drag: px per pointer event, so
      // scrubbing the scale bends the images while it moves.
      dragVelClone = e.clientX - dragLastX;
      dragLastX = e.clientX; dragLastT = performance.now();
      goProg(dragProg - (e.clientX - dragX) / ((RULER_N - 1) * RULER_UNIT));
    });
    const rulerEnd = () => {
      if (!dragging) return;
      dragging = false; window.__galleryDragging = false; noteInteract(2500);
      // Decay tail: hand the drag velocity to scrollBoost at the
      // same skew (dragVel*0.45 = -scrollBoost*0.42) so the bend
      // eases back to upright instead of snapping straight. A
      // held-still release has no velocity left to hand over.
      const vel = performance.now() - dragLastT > 90 ? 0 : dragVelClone;
      scrollBoost = Math.max(-34, Math.min(34, -vel * 0.45 / 0.42));
      kick();
    };
    pinRuler.addEventListener('pointerup', rulerEnd);
    pinRuler.addEventListener('pointercancel', rulerEnd);
    pinRuler.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { goProg(progTarget + 1 / 20); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { goProg(progTarget - 1 / 20); e.preventDefault(); }
    });
  }
  // Gallery capture zone: wheel over the images/ruler traverses
  // horizontally; wheel anywhere else is untouched page scroll.
  // At either end the wheel is released back to the page.
  const galleryWheel = (e) => {
    if (!track || dist <= 0) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const delta = (e.deltaY + e.deltaX) * unit;
    if (!delta) return;
    const base = wheelTarget === null ? track.scrollLeft : wheelTarget;
    if ((base <= 0 && delta < 0) || (base >= dist && delta > 0)) return; // release to page
    e.preventDefault(); noteInteract(2500);
    scrollBoost = Math.max(-34, Math.min(34, scrollBoost + delta * 0.08));
    if (REDUCED_MOTION) { track.scrollLeft = Math.max(0, Math.min(dist, base + delta * 2)); wheelTarget = null; }
    else wheelTarget = Math.max(0, Math.min(dist, base + delta * 2));
    kick();
  };
  if (track) track.addEventListener('wheel', galleryWheel, { passive: false });
  if (pinRuler) pinRuler.addEventListener('wheel', galleryWheel, { passive: false });

  // Direction lock on the images: horizontal drag drives the
  // gallery 1:1. A vertical touch/pen swipe is the page's, even
  // starting mid-gallery where thumbs naturally rest: touch-action
  // pan-y hands it to native page scroll and this handler lets go
  // without moving the strip. Mouse drag keeps the 2.2x vertical
  // mapping; desktop wheel handling above is unchanged.
  if (track) {
    track.addEventListener('scroll', (e) => { if (e.target !== document) return; lastScrollT = performance.now(); if (autoResumeAt < lastScrollT + 900) noteInteract(900); kick(); }, { passive: true }); // page scroll only, not the track's own
    let pOn = false, pId = null, pType = '', startX = 0, startY = 0, lastX = 0, lastY = 0, lastT2 = 0, axis = null, vel = 0;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pOn = true; pId = e.pointerId; pType = e.pointerType;
      startX = lastX = e.clientX; startY = lastY = e.clientY; lastT2 = performance.now();
      axis = null; vel = 0; wheelTarget = null; dragVelClone = 0; noteInteract(2500);
      window.__galleryDragging = true;
      try { track.setPointerCapture(e.pointerId); } catch (_) {}
    });
    track.addEventListener('pointermove', (e) => {
      if (!pOn || e.pointerId !== pId) return;
      const totalX = e.clientX - startX, totalY = e.clientY - startY;
      if (!axis) {
        if (Math.hypot(totalX, totalY) < 8) return;
        axis = Math.abs(totalX) >= Math.abs(totalY) ? 'x' : 'y';
        if (axis === 'y' && pType !== 'mouse') {
          // Vertical swipe belongs to the page. Release everything
          // so native scroll (touch-action pan-y) carries it and
          // the strip stays exactly where it was.
          pOn = false; window.__galleryDragging = false; dragVelClone = 0; vel = 0;
          try { track.releasePointerCapture(pId); } catch (_) {}
          kick(); return;
        }
        lastX = startX; lastY = startY; // apply the locked-in travel once
      }
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      const now = performance.now(), dt = Math.max(1, now - lastT2); lastT2 = now;
      const deltaScroll = axis === 'x' ? -dx : -dy * 2.2;
      dragVelClone = axis === 'x' ? dx : dy * 2.2;
      vel = vel * 0.7 + (deltaScroll / dt) * 0.3;
      const desired = track.scrollLeft + deltaScroll;
      const clamped = Math.max(0, Math.min(dist, desired));
      track.scrollLeft = clamped;
      if (axis === 'y' && clamped !== desired) scrollBy(0, (desired - clamped) / 2.2); // end reached: page takes over
      kick();
    });
    const pEnd = (e, glide) => {
      if (!pOn || e.pointerId !== pId) return;
      pOn = false; window.__galleryDragging = false; noteInteract(2500);
      const fresh = performance.now() - lastT2 <= 90;
      if (glide && pType !== 'mouse' && fresh && Math.abs(vel) > 0.05 && !REDUCED_MOTION) {
        wheelTarget = Math.max(0, Math.min(dist, track.scrollLeft + vel * 170)); // momentum glide
      } else {
        const v = fresh ? dragVelClone : 0;
        scrollBoost = Math.max(-34, Math.min(34, -v * 0.45 / 0.42));
      }
      kick();
    };
    track.addEventListener('pointerup', (e) => pEnd(e, true));
    track.addEventListener('pointercancel', (e) => pEnd(e, false));
  }

  // Hover pauses auto motion; leaving resumes after a short idle.
  const hoverOn = (e) => { if (e.pointerType && e.pointerType !== 'mouse') return; hoverGallery = true; kick(); };
  const hoverOff = (e) => { if (e.pointerType && e.pointerType !== 'mouse') return; hoverGallery = false; noteInteract(1200); kick(); };
  // Fine-pointer only: touch generates synthetic mouse enter that
  // would otherwise stick hover on and block auto resume on phones.
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    if (track) { track.addEventListener('pointerenter', hoverOn); track.addEventListener('pointerleave', hoverOff); }
    if (pinRuler) { pinRuler.addEventListener('pointerenter', hoverOn); pinRuler.addEventListener('pointerleave', hoverOff); }
  }
  if (wrap && 'IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(en => { galleryVisible = en.isIntersecting; if (galleryVisible) kick(); }), { threshold: 0.05 }).observe(wrap);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // Rising reveal: each work rises from below as it enters, whether
  // the page scroll brings the gallery up or traversal brings the
  // work in from the side. Once only, never replays.
  if (track) {
    const cards = [...track.querySelectorAll('.card')];
    cards.forEach((c, i) => c.style.setProperty('--stagger', Math.min((i % 4) * 40, 120) + 'ms'));
    if (REDUCED_MOTION || !('IntersectionObserver' in window)) cards.forEach(c => c.classList.add('in'));
    else {
      const io = new IntersectionObserver(es => es.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      }), { threshold: 0.04 });
      cards.forEach(c => io.observe(c));
    }
  }
  addEventListener('hashchange', () => showView(location.hash.slice(1) || 'selected', false));
  addEventListener('popstate', () => showView(location.hash.slice(1) || 'selected', false));
  document.body.dataset.view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'selected';
  paint(document.body.dataset.view);
  if (document.body.dataset.view !== 'selected') scrollTo(0, 0);
})();

// ---- Mobile mega menu ----
(() => {
  const btn = document.getElementById('menuBtn');
  const menu = document.getElementById('megaMenu');
  if (!btn || !menu) return;
  const label = btn.querySelector('.menu-label');
  const open = () => { menu.hidden = false; requestAnimationFrame(() => document.body.classList.add('menu-open')); btn.setAttribute('aria-expanded','true'); btn.setAttribute('aria-label','Close index'); if (label) label.textContent = 'Close'; };
  const shut = () => { document.body.classList.remove('menu-open'); btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-label','Open index'); if (label) label.textContent = 'Index'; setTimeout(() => { if (!document.body.classList.contains('menu-open')) menu.hidden = true; }, 580); };
  btn.addEventListener('click', () => document.body.classList.contains('menu-open') ? shut() : open());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) shut(); });
  menu.querySelectorAll('[data-view-link]').forEach(el => el.addEventListener('click', () => {
    shut();
    const tab = document.querySelector(`.tab[data-target="${el.dataset.viewLink}"]`);
    if (tab) tab.click();
  }));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', shut));
})();
