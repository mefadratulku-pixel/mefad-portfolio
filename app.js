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

let soundOn = localStorage.getItem('portfolio-sound') !== 'off';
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

// ---- Canvas PixelFX multi-wave ripple engine (depth, interference, long distance) ----
const activeCanvases = new WeakMap();
function getPixelStage(host) {
  let state = activeCanvases.get(host);
  if (state) return state;
  const rect = host.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.className = 'px-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  host.classList.add('ripple-host');
  host.appendChild(canvas);

  state = { canvas, c, w, h, waves: [], raf: 0 };
  activeCanvases.set(host, state);

  const render = now => {
    const { c: ctx2d, w: W, h: H, waves } = state;
    ctx2d.clearRect(0, 0, W, H);
    // Prune settled waves.
    for (let i = waves.length - 1; i >= 0; i--) {
      if ((now - waves[i].t0) > waves[i].life) waves.splice(i, 1);
    }
    if (!waves.length) {
      canvas.remove();
      activeCanvases.delete(host);
      state.raf = 0;
      return;
    }

    // Quantized pixel lattice (fine detail + unmistakable pixel craft).
    const cell = W < 160 ? 5 : W < 420 ? 7 : 8;
    const gap = 1;
    const cols = Math.ceil(W / cell);
    const rows = Math.ceil(H / cell);

    for (let gy = 0; gy < rows; gy++) {
      const py = gy * cell + cell * 0.5;
      for (let gx = 0; gx < cols; gx++) {
        const px = gx * cell + cell * 0.5;
        let energy = 0;
        let lime = 0;
        for (let wi = 0; wi < waves.length; wi++) {
          const wv = waves[wi];
          const age = (now - wv.t0) / 1000;
          const p = (now - wv.t0) / wv.life;
          const dx = px - wv.x;
          const dy = py - wv.y;
          const dist = Math.hypot(dx, dy);
          const front = age * wv.speed;
          // Trailing multi-crest packet with smooth Gaussian envelope for real wavy depth.
          const delta = front - dist;
          if (delta < -28 || delta > wv.span) continue;
          const env = Math.exp(-Math.pow((delta - wv.span * 0.28) / (wv.span * 0.42), 2));
          const fade = Math.pow(1 - p, 1.35) * wv.amp;
          const s = Math.sin(delta * wv.freq) * env * fade;
          energy += s;
          if (s > 0.34) lime += (s - 0.34) * wv.limeBoost;
        }
        const mag = Math.abs(energy);
        if (mag < 0.065) continue;

        // Quantized step-size creates crisp depth between trough, crest & peak pixels.
        const norm = Math.min(1, mag);
        const sSize = Math.max(2, Math.round((cell - gap) * (0.42 + norm * 0.58)));
        const off = (cell - sSize) * 0.5;

        if (energy > 0) {
          // Wave crest: bright glass white with acid-lime sparks at steepest peaks.
          if (lime > 0.14) {
            const la = Math.min(0.88, lime * 1.15);
            ctx2d.fillStyle = `rgba(215,255,0,${la.toFixed(3)})`;
          } else {
            const wa = Math.min(0.76, norm * 0.72);
            ctx2d.fillStyle = `rgba(255,255,255,${wa.toFixed(3)})`;
          }
        } else {
          // Wave trough: subtle dark refraction shadow for genuine 3D depth.
          const da = Math.min(0.32, norm * 0.36);
          ctx2d.fillStyle = `rgba(0,0,0,${da.toFixed(3)})`;
        }
        ctx2d.fillRect(Math.round(gx * cell + off), Math.round(gy * cell + off), sSize, sSize);
      }
    }
    state.raf = requestAnimationFrame(render);
  };

  state.kick = () => {
    if (!state.raf) state.raf = requestAnimationFrame(render);
  };
  return state;
}

function dropPixelWave(host, clientX, clientY, opts = {}) {
  if (REDUCED_MOTION || !host) return;
  const rect = host.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  const st = getPixelStage(host);
  const maxDim = Math.hypot(rect.width, rect.height);
  st.waves.push({
    x: clientX - rect.left,
    y: clientY - rect.top,
    t0: performance.now(),
    speed: opts.speed || Math.max(220, maxDim * 0.52),
    freq: opts.freq || 0.24,
    span: opts.span || Math.max(150, maxDim * 0.42),
    life: opts.life || 1750,
    amp: opts.amp || 0.95,
    limeBoost: opts.limeBoost || 0.95
  });
  if (st.waves.length > 5) st.waves.shift();
  st.kick();
}

// Smooth DOM pixel ripple for tiny text controls (tabs, nav links).
function spawnPixelRipple(host, clientX, clientY, opts = {}) {
  if (REDUCED_MOTION || !host) return;
  const rect = host.getBoundingClientRect();
  const ox = clientX - rect.left;
  const oy = clientY - rect.top;
  const step = opts.step || 10;
  const rings = opts.rings || 3;
  const color = opts.color || 'rgba(215,255,0,.78)';
  const peak = opts.peak || 0.52;
  const wrap = document.createElement('span');
  wrap.className = 'px-wave';
  wrap.setAttribute('aria-hidden', 'true');
  for (let r = 0; r <= rings; r++) {
    const count = r === 0 ? 1 : r * 8;
    const rad = r * step;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (r % 2) * 0.25;
      const px = ox + Math.cos(a) * rad;
      const py = oy + Math.sin(a) * rad;
      if (px < -step || px > rect.width + step || py < -step || py > rect.height + step) continue;
      const cell = document.createElement('span');
      cell.className = 'px-cell';
      cell.style.left = px.toFixed(1) + 'px';
      cell.style.top = py.toFixed(1) + 'px';
      cell.style.setProperty('--px', (opts.size || 5) + 'px');
      cell.style.setProperty('--px-c', color);
      cell.style.setProperty('--po', (peak * (1 - r / (rings + 1.5))).toFixed(2));
      cell.style.setProperty('--d', (r * 65 + (i % 3) * 16) + 'ms');
      wrap.appendChild(cell);
    }
  }
  host.classList.add('ripple-host');
  host.appendChild(wrap);
  setTimeout(() => wrap.remove(), 900 + rings * 140);
}

// Rich interactive canvas waves on artwork cards: enter, glide wake, and click shockwave.
if (grid && !REDUCED_MOTION && FINE_POINTER) {
  let lastMove = 0;
  grid.addEventListener('pointerenter', e => {
    const thumb = e.target.closest && e.target.closest('.thumb');
    if (!thumb) return;
    dropPixelWave(thumb, e.clientX, e.clientY, { amp: 0.95, limeBoost: 1.05, life: 1850 });
  }, true);
  grid.addEventListener('pointermove', e => {
    const thumb = e.target.closest && e.target.closest('.thumb');
    if (!thumb) return;
    const now = performance.now();
    if (now - lastMove < 170) return;
    lastMove = now;
    dropPixelWave(thumb, e.clientX, e.clientY, { amp: 0.56, freq: 0.28, span: 130, life: 1300, limeBoost: 0.7 });
  }, { passive: true });
  grid.addEventListener('pointerdown', e => {
    const thumb = e.target.closest && e.target.closest('.thumb');
    if (!thumb) return;
    dropPixelWave(thumb, e.clientX, e.clientY, { amp: 1.25, freq: 0.2, span: 240, life: 2100, limeBoost: 1.35 });
  }, { passive: true });
}

// Crisp lime pixel wave on tabs, nav links, and sound toggle.
if (!REDUCED_MOTION && FINE_POINTER) {
  document.querySelectorAll('.tab, .top-links a, #soundBtn').forEach(el => {
    let lastElWave = 0;
    el.addEventListener('pointerenter', e => {
      const now = performance.now();
      if (now - lastElWave < 180) return;
      lastElWave = now;
      spawnPixelRipple(el, e.clientX, e.clientY, {
        step: 10, rings: 3, size: 4.5, color: 'rgba(215,255,0,.85)', peak: 0.55
      });
    }, { passive: true });
  });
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
  const setTag = (text, active) => {
    if (text !== lastLabel) { tag.textContent = text; lastLabel = text; }
    if (active !== lastActive) { fc.classList.toggle('active', active); lastActive = active; }
  };

  window.addEventListener('pointermove', e => {
    fc.style.setProperty('--fx', (e.clientX - 3) + 'px');
    fc.style.setProperty('--fy', (e.clientY - 2) + 'px');
    if (!visible) { visible = true; fc.classList.add('on'); }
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
