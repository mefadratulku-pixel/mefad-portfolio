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
  let activeBtn = null;
  tabs.forEach(b => {
    const on = b.dataset.filter === name;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
    if (on) activeBtn = b;
  });
  moveTabIndicator(activeBtn);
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
  const updateProg = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / max));
    prog.style.setProperty('--p', p.toFixed(4));
  };
  window.addEventListener('scroll', updateProg, { passive: true });
  window.addEventListener('resize', updateProg, { passive: true });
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

// Jaw-dropping triple-wave liquid ripple + magnetic micro-pull on Download CV.
const cvBtn = document.querySelector('.cv-btn');
if (cvBtn && !REDUCED_MOTION && FINE_POINTER) {
  const glow = document.createElement('span');
  glow.className = 'cv-glow';
  glow.setAttribute('aria-hidden', 'true');
  cvBtn.appendChild(glow);

  const spawnCVWaves = (clientX, clientY) => {
    const rect = cvBtn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.15;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    ['', 'ring', 'echo'].forEach(mod => {
      const wave = document.createElement('span');
      wave.className = mod ? `cv-ripple ${mod}` : 'cv-ripple';
      wave.style.width = wave.style.height = size + 'px';
      wave.style.left = x + 'px';
      wave.style.top = y + 'px';
      cvBtn.appendChild(wave);
      wave.addEventListener('animationend', () => wave.remove(), { once: true });
    });
  };

  let lastMoveWave = 0;
  cvBtn.addEventListener('pointerenter', e => {
    const rect = cvBtn.getBoundingClientRect();
    cvBtn.style.setProperty('--gx', `${e.clientX - rect.left}px`);
    cvBtn.style.setProperty('--gy', `${e.clientY - rect.top}px`);
    spawnCVWaves(e.clientX, e.clientY);
  });
  cvBtn.addEventListener('pointermove', e => {
    const rect = cvBtn.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    cvBtn.style.setProperty('--gx', `${lx}px`);
    cvBtn.style.setProperty('--gy', `${ly}px`);
    // Subtle magnetic pull toward cursor
    const mx = ((lx / rect.width) - 0.5) * 6;
    const my = ((ly / rect.height) - 0.5) * 4;
    cvBtn.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0)`;
    // Gentle trailing echo wave as cursor glides across
    const now = performance.now();
    if (now - lastMoveWave > 320) {
      lastMoveWave = now;
      const size = Math.max(rect.width, rect.height) * 1.4;
      const echo = document.createElement('span');
      echo.className = 'cv-ripple echo';
      echo.style.width = echo.style.height = size + 'px';
      echo.style.left = lx + 'px';
      echo.style.top = ly + 'px';
      cvBtn.appendChild(echo);
      echo.addEventListener('animationend', () => echo.remove(), { once: true });
    }
  }, { passive: true });
  cvBtn.addEventListener('pointerleave', () => {
    cvBtn.style.transform = '';
  });
}

// Delicate glass light refraction wave on card hover (throttled so sweeping stays silky).
if (grid && !REDUCED_MOTION && FINE_POINTER) {
  let lastCardWave = 0;
  grid.addEventListener('pointerenter', e => {
    const thumb = e.target.closest && e.target.closest('.thumb');
    if (!thumb) return;
    const now = performance.now();
    if (now - lastCardWave < 120) return;
    lastCardWave = now;
    thumb.classList.add('ripple-host');
    spawnLiquidRipple(thumb, e.clientX, e.clientY, 'ripple', 1.35, true);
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

// ---- Interactive Crew Blobs: eye-tracking, blinking, bounce & tab jump ----
const blobs = [...document.querySelectorAll('.blob[data-jump]')];
const crewHint = document.querySelector('.crew-hint');
const blobHints = {
  recognition: 'Math & Recognition',
  selected: 'Design & Selected work',
  case: 'Code & Case studies'
};
if (blobs.length) {
  const moveEyes = (clientX, clientY) => {
    blobs.forEach(b => {
      const eyes = b.querySelector('.eyes');
      if (!eyes) return;
      const r = b.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.44;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(3.2, Math.hypot(dx, dy) / 70);
      const ox = Math.cos(angle) * dist;
      const oy = Math.sin(angle) * dist;
      eyes.style.transform = `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px)`;
    });
  };
  if (FINE_POINTER && !REDUCED_MOTION) {
    let eyeRaf = 0, lx = 0, ly = 0;
    window.addEventListener('pointermove', e => {
      lx = e.clientX; ly = e.clientY;
      if (!eyeRaf) eyeRaf = requestAnimationFrame(() => { moveEyes(lx, ly); eyeRaf = 0; });
    }, { passive: true });
  }
  // Occasional gentle blink so the trio feels alive.
  if (!REDUCED_MOTION) {
    setInterval(() => {
      const b = blobs[Math.floor(Math.random() * blobs.length)];
      b.classList.add('blink');
      setTimeout(() => b.classList.remove('blink'), 130);
    }, 3200);
  }
  blobs.forEach(b => {
    const target = b.dataset.jump;
    b.addEventListener('pointerenter', () => {
      if (crewHint && blobHints[target]) crewHint.textContent = `Jump to ${blobHints[target]}`;
    });
    b.addEventListener('pointerleave', () => {
      if (crewHint) crewHint.textContent = 'Click a friend to jump';
    });
    b.addEventListener('click', () => {
      if (!REDUCED_MOTION) {
        b.classList.remove('hop');
        void b.offsetWidth;
        b.classList.add('hop');
      }
      applyFilter(target);
      if (grid) {
        const y = grid.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 8;
        window.scrollTo({ top: Math.max(0, y), behavior: REDUCED_MOTION ? 'instant' : 'smooth' });
      }
    });
  });
}
