// Minimal, Apple-inspired UI sound engine synthesized live with WebAudio.
// Zero audio files, off by default, persisted in localStorage.
//   hover  : whisper-soft glass/ceramic tick (throttled, low fatigue)
//   click  : damped haptic tap (warm fundamental + tight micro-transient)
//   tab    : calm harmonic fifth detent (macOS/iOS mode switch feel)
//   layout : crisp dual micro-tick for grid/single toggle
//   toggle : ascending/descending soft chime for Sound On / Sound Off
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

let soundOn = localStorage.getItem('portfolio-sound') === 'on';
let ctx = null, master = null, verb = null;

function ensureAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();

    // Gentle warmth filter so nothing ever sounds piercing or metallic.
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 5200;
    lpf.Q.value = 0.6;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 24;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;

    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(lpf).connect(comp).connect(ctx.destination);

    // Subtle short ceramic room plate (0.22s) for airy, expensive depth.
    const dur = 0.22;
    const len = Math.floor(ctx.sampleRate * dur);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 3.8);
        d[i] = (Math.random() * 2 - 1) * env;
      }
    }
    verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.14;
    verb.connect(wet).connect(lpf);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

// Clean bell/sine tone with silky attack & exponential decay.
function tone(freq, endFreq, at, dur, peak, send = 0.25, type = 'sine') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (endFreq && endFreq !== freq) {
    o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), at + dur);
  }
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.004);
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

// Damped tactile transient (wood/glass haptic tap, never harsh white noise).
function tapNoise(freq, q, at, dur, peak) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, at);
  bp.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp).connect(g).connect(master);
  src.start(at);
  src.stop(at + dur + 0.02);
}

const drift = () => 0.994 + Math.random() * 0.012;

let lastHover = 0;
function playHover() {
  if (!soundOn) return;
  const now = performance.now();
  if (now - lastHover < 95) return;
  lastHover = now;
  if (!ensureAudio()) return;
  const t = ctx.currentTime, k = drift();
  tone(1046 * k, 1175 * k, t, 0.042, 0.022, 0.35);
  tapNoise(2800 * k, 3.2, t, 0.012, 0.018);
}

function playClick() {
  if (!soundOn || !ensureAudio()) return;
  const t = ctx.currentTime, k = drift();
  // Warm damped haptic pop (like Apple Taptic Engine + soft glass).
  tone(220 * k, 96 * k, t, 0.055, 0.14, 0.12);
  tone(660 * k, 440 * k, t, 0.032, 0.032, 0.22);
  tapNoise(1900 * k, 2.4, t, 0.014, 0.042);
}

function playTab() {
  if (!soundOn || !ensureAudio()) return;
  const t = ctx.currentTime, k = drift();
  // Calm Apple-like major-fifth glass detent.
  tapNoise(2200 * k, 2.8, t, 0.018, 0.032);
  tone(523.25 * k, 523.25 * k, t, 0.15, 0.045, 0.45);        // C5
  tone(783.99 * k, 783.99 * k, t + 0.042, 0.22, 0.042, 0.55); // G5
  tone(1567.98 * k, 1567.98 * k, t + 0.042, 0.14, 0.009, 0.5);
}

function playLayout() {
  if (!soundOn || !ensureAudio()) return;
  const t = ctx.currentTime, k = drift();
  tone(440 * k, 380 * k, t, 0.04, 0.045, 0.2);
  tone(587.33 * k, 587.33 * k, t + 0.045, 0.065, 0.035, 0.3);
}

function playToggle(enabled) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  if (enabled) {
    tone(523.25, 523.25, t, 0.16, 0.05, 0.5);
    tone(659.25, 659.25, t + 0.055, 0.2, 0.046, 0.55);
    tone(1046.5, 1046.5, t + 0.11, 0.26, 0.032, 0.6);
  } else {
    tone(659.25, 659.25, t, 0.12, 0.036, 0.35);
    tone(440, 440, t + 0.05, 0.16, 0.032, 0.35);
  }
}

if (FINE_POINTER) {
  document.querySelectorAll('.tab, .top-links a, .top-links button, .cv-btn')
    .forEach(el => el.addEventListener('mouseenter', playHover));
}

// Single delegated pointerdown handler for instant audio + tactile ripple.
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#soundBtn')) {
    if (e.target.closest('.tab')) playTab();
    else if (e.target.closest('#layoutBtn')) playLayout();
    else if (e.target.closest('a, button, .card')) playClick();
  }
  if (REDUCED_MOTION) return;
  const el = e.target.closest('.tab, button, .cv-btn, .card');
  if (!el) return;
  const host = el.classList.contains('card') ? (el.querySelector('.thumb') || el) : el;
  host.classList.add('ripple-host');
  const rect = host.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2;
  const r = document.createElement('span');
  r.className = 'ripple';
  r.style.width = r.style.height = size + 'px';
  r.style.left = (e.clientX - rect.left - size / 2) + 'px';
  r.style.top = (e.clientY - rect.top - size / 2) + 'px';
  host.appendChild(r);
  r.addEventListener('animationend', () => r.remove(), { once: true });
}, { passive: true });

// ---- Portfolio filtering & zero-reflow masonry ----
const titles = { selected: 'Selected work', case: 'Case studies', visuals: 'Visuals', recognition: 'Recognition' };
const grid = document.getElementById('grid');
const bar = document.querySelector('.bar');
const count = document.getElementById('count');
const title = document.getElementById('sectionTitle');
const tabs = [...document.querySelectorAll('.tab[data-filter]')];
const items = grid ? [...grid.querySelectorAll('[data-cat]')] : [];
let colCount = 0, current = null, fadeTimer = null;

function getColCount() {
  if (!grid || grid.classList.contains('single')) return 1;
  if (window.matchMedia('(min-width: 1240px)').matches) return 3;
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

// Subtle bottom hairline on sticky bar once scrolled past hero.
if (bar) {
  const onScroll = () => bar.classList.toggle('is-stuck', bar.getBoundingClientRect().top <= 1);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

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
  document.querySelectorAll('.card:not([hidden]), .awards:not([hidden])').forEach(el => {
    if (el.classList.contains('in')) return;
    const r = el.getBoundingClientRect();
    if (!revealIO || (r.top < innerHeight && r.bottom > 0)) el.classList.add('in');
    else revealIO.observe(el);
  });
}

function paintTabs(name) {
  tabs.forEach(b => {
    const on = b.dataset.filter === name;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
  });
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
  if (titles[name]) applyFilter(name, { hash: false });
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
    localStorage.setItem('portfolio-sound', soundOn ? 'on' : 'off');
    paintSound();
    playToggle(soundOn);
  });
}

// Eye-soothing hover ripple + cursor-following silk sheen on CV button.
const cvBtn = document.querySelector('.cv-btn');
if (cvBtn && !REDUCED_MOTION && FINE_POINTER) {
  const glow = document.createElement('span');
  glow.className = 'cv-glow';
  glow.setAttribute('aria-hidden', 'true');
  cvBtn.appendChild(glow);
  cvBtn.addEventListener('pointermove', e => {
    const rect = cvBtn.getBoundingClientRect();
    cvBtn.style.setProperty('--gx', `${e.clientX - rect.left}px`);
    cvBtn.style.setProperty('--gy', `${e.clientY - rect.top}px`);
  }, { passive: true });
  cvBtn.addEventListener('mouseenter', e => {
    const rect = cvBtn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.4;
    const ripple = document.createElement('span');
    ripple.className = 'cv-ripple';
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
    cvBtn.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
  });
}

// Subtle eye-soothing bloom on card hover.
if (grid && !REDUCED_MOTION && FINE_POINTER) {
  grid.addEventListener('pointerenter', e => {
    const thumb = e.target.closest && e.target.closest('.thumb');
    if (!thumb) return;
    thumb.classList.add('ripple-host');
    const rect = thumb.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.4;
    const r = document.createElement('span');
    r.className = 'ripple';
    r.style.width = r.style.height = size + 'px';
    r.style.left = (e.clientX - rect.left - size / 2) + 'px';
    r.style.top = (e.clientY - rect.top - size / 2) + 'px';
    thumb.appendChild(r);
    r.addEventListener('animationend', () => r.remove(), { once: true });
  }, true);
}

// GPU-accelerated cursor pill (runs rAF only while moving, stops when settled).
const pill = document.getElementById('cursorPill');
if (pill && grid && FINE_POINTER) {
  let px = 0, py = 0, tx = 0, ty = 0, rafId = 0, pillOn = false;
  const tick = () => {
    px += (tx - px) * 0.2;
    py += (ty - py) * 0.2;
    pill.style.setProperty('--cx', px.toFixed(1) + 'px');
    pill.style.setProperty('--cy', py.toFixed(1) + 'px');
    if (Math.abs(tx - px) > 0.2 || Math.abs(ty - py) > 0.2) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };
  const kick = () => { if (!rafId) rafId = requestAnimationFrame(tick); };
  window.addEventListener('mousemove', e => {
    tx = e.clientX;
    ty = e.clientY;
    if (pillOn) kick();
  }, { passive: true });
  grid.addEventListener('mouseover', e => {
    const card = e.target.closest('.card');
    if (card && !card.hidden) {
      const t = card.querySelector('h3');
      pill.textContent = t ? t.textContent.trim() : 'View';
      if (!pillOn) {
        px = tx; py = ty;
        pill.style.setProperty('--cx', px.toFixed(1) + 'px');
        pill.style.setProperty('--cy', py.toFixed(1) + 'px');
      }
      pillOn = true;
      pill.classList.add('on');
      kick();
    }
  });
  grid.addEventListener('mouseleave', () => { pillOn = false; pill.classList.remove('on'); });
  grid.addEventListener('mouseout', e => {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.card')) {
      pillOn = false;
      pill.classList.remove('on');
    }
  });
}
