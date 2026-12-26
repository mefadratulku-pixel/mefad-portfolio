// Premium sounds: a satisfying click, plus a soft tick on navbar hover.
// Layered like a good mechanical switch: crisp snap, wooden body, soft sub.
// Click fires on pointerdown so it feels instant, never after the action.
// Both stay silent unless sound is switched on.
let soundOn = localStorage.getItem('portfolio-sound') === 'on';
let ctx = null, master = null;
function ensureAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 18;
    comp.ratio.value = 6; comp.attack.value = 0.001; comp.release.value = 0.08;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
function thock() {
  if (!soundOn) return;
  ensureAudio();
  const t = ctx.currentTime;
  const detune = 0.97 + Math.random() * 0.06; // organic, never identical twice
  const tone = (type, f0, f1, dur, peak) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0 * detune, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * detune), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  };
  tone('sine', 215, 96, 0.085, 0.30);   // body knock
  tone('sine', 92, 54, 0.13, 0.16);     // sub weight
  tone('sine', 1320, 990, 0.035, 0.018); // faint sheen, not a beep
  // snap transient: 16ms band-passed noise, the satisfying part
  const len = Math.floor(ctx.sampleRate * 0.016);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 2900 * detune; bp.Q.value = 0.85;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.34, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
  src.connect(bp).connect(ng).connect(master); src.start(t);
}
// Every interactive element clicks, instantly on press.
document.addEventListener('pointerdown', e => {
  if (e.target.closest('#soundBtn')) return; // toggle handles its own
  if (e.target.closest('a, button, .card, .tab')) thock();
}, { passive: true });

// Soft tick when hovering navbar sections: much quieter and shorter than
// the click, so sweeping across the bar feels like a fingertip on keys.
let lastTick = 0;
function hoverTick() {
  if (!soundOn) return;
  const now = performance.now();
  if (now - lastTick < 70) return; // no machine-gun sweep
  lastTick = now;
  ensureAudio();
  const t = ctx.currentTime;
  const detune = 0.98 + Math.random() * 0.04;
  // faint body, barely there
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1750 * detune, t);
  o.frequency.exponentialRampToValueAtTime(1350 * detune, t + 0.03);
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.014, t + 0.002);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
  o.connect(og).connect(master); o.start(t); o.stop(t + 0.05);
  // 8ms filtered noise, the tick itself
  const len = Math.floor(ctx.sampleRate * 0.008);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 3900 * detune; bp.Q.value = 1.1;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.055, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
  src.connect(bp).connect(ng).connect(master); src.start(t);
}
if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
  document.querySelectorAll('.tab, .top-links a, .top-links button')
    .forEach(el => el.addEventListener('mouseenter', hoverTick));
}

const titles = { selected: 'Selected work', case: 'Case studies', visuals: 'Visuals', recognition: 'Recognition' };
const grid = document.getElementById('grid');
const bar = document.querySelector('.bar');
const count = document.getElementById('count');
const title = document.getElementById('sectionTitle');
const tabs = [...document.querySelectorAll('.tab[data-filter]')];
const items = grid ? [...grid.querySelectorAll('[data-cat]')] : [];
let colCount = 0, current = null, fadeTimer = null;

function layoutMasonry() {
  if (!grid) return;
  const cols = (!grid.classList.contains('single') && window.matchMedia('(min-width:761px)').matches) ? 2 : 1;
  colCount = cols;
  const colEls = Array.from({length: cols}, () => {
    const d = document.createElement('div'); d.className = 'col'; return d;
  });
  grid.replaceChildren(...colEls);
  items.forEach(el => {
    if (el.hidden) { colEls[0].appendChild(el); return; }
    const target = colEls.reduce((a, b) => a.offsetHeight <= b.offsetHeight ? a : b);
    target.appendChild(el);
  });
}
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const cols = (!grid.classList.contains('single') && window.matchMedia('(min-width:761px)').matches) ? 2 : 1;
    if (cols !== colCount) { layoutMasonry(); armReveal(); }
  }, 150);
});

// Reveal: in-view cards show at once, the rest on scroll.
const revealIO = ('IntersectionObserver' in window) ? new IntersectionObserver(es => {
  es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
}, { threshold: 0.04, rootMargin: '0px 0px -4% 0px' }) : null;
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
  title.textContent = titles[name];
  count.textContent = shown + (shown === 1 ? ' item' : ' items');
  armReveal();
  requestAnimationFrame(() => grid.classList.remove('fading'));
}
function applyFilter(name, opts = {}) {
  if (!grid || !titles[name]) return;
  const changed = name !== current;
  current = name;
  paintTabs(name); // active state is instant, never waits for the fade
  if (opts.hash !== false && location.hash !== '#' + name)
    history.pushState({ filter: name }, '', '#' + name);
  // If scrolled deep past the grid, scroll back AFTER the new layout exists,
  // otherwise the shorter section clamps the scroll and lands mid-page.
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

const layoutBtn = document.getElementById('layoutBtn');
document.body.dataset.layout = 'split';
if (layoutBtn) layoutBtn.addEventListener('click', () => {
  const single = grid.classList.toggle('single');
  grid.classList.toggle('split', !single);
  layoutBtn.setAttribute('aria-pressed', String(single));
  document.body.dataset.layout = single ? 'single' : 'split';
  layoutMasonry(); armReveal();
});

const soundBtn = document.getElementById('soundBtn');
function paintSound() {
  soundBtn.textContent = soundOn ? '[Sound On]' : '[Sound Off]';
  soundBtn.setAttribute('aria-pressed', String(soundOn));
}
paintSound();
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem('portfolio-sound', soundOn ? 'on' : 'off');
  paintSound(); if (soundOn) thock();
});

// Hover ripple on the Download CV button, repeating while hovered.
const cvBtn = document.querySelector('.cv-btn');
if (cvBtn && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let rippleTimer = null, lastX = 0, lastY = 0;
  const spawnRipple = () => {
    const rect = cvBtn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const ripple = document.createElement('span');
    ripple.className = 'cv-ripple';
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (lastX - size / 2) + 'px';
    ripple.style.top = (lastY - size / 2) + 'px';
    cvBtn.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  };
  cvBtn.addEventListener('mouseenter', e => {
    const rect = cvBtn.getBoundingClientRect();
    lastX = e.clientX - rect.left; lastY = e.clientY - rect.top;
    spawnRipple();
    rippleTimer = setInterval(spawnRipple, 450);
  });
  cvBtn.addEventListener('mousemove', e => {
    const rect = cvBtn.getBoundingClientRect();
    lastX = e.clientX - rect.left; lastY = e.clientY - rect.top;
  });
  cvBtn.addEventListener('mouseleave', () => {
    clearInterval(rippleTimer); rippleTimer = null;
  });
}

// black square mono cursor label following mouse over cards
const pill = document.getElementById('cursorPill');
if (pill && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
  let px = 0, py = 0, tx = 0, ty = 0, pillOn = false;
  window.addEventListener('mousemove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function loop() {
    px += (tx - px) * 0.18; py += (ty - py) * 0.18;
    pill.style.left = px + 'px'; pill.style.top = py + 'px';
    requestAnimationFrame(loop);
  })();
  grid.addEventListener('mouseover', e => {
    const card = e.target.closest('.card');
    if (card && !card.hidden) {
      const t = card.querySelector('h3');
      pill.textContent = t ? t.textContent.trim() : 'View';
      if (!pillOn) { px = tx; py = ty; }
      pillOn = true; pill.classList.add('on');
    }
  });
  grid.addEventListener('mouseleave', () => { pillOn = false; pill.classList.remove('on'); });
  grid.addEventListener('mouseout', e => {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.card')) {
      pillOn = false; pill.classList.remove('on');
    }
  });
}

// Fast click ripple on buttons, tabs and cards (pointerdown, no delay).
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('.tab, button, .cv-btn, .card');
    if (!el) return;
    const host = el.classList.contains('card') ? (el.querySelector('.thumb') || el) : el;
    host.classList.add('ripple-host');
    const rect = host.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const r = document.createElement('span');
    r.className = 'ripple';
    r.style.width = r.style.height = size + 'px';
    r.style.left = (e.clientX - rect.left - size / 2) + 'px';
    r.style.top = (e.clientY - rect.top - size / 2) + 'px';
    host.appendChild(r);
    r.addEventListener('animationend', () => r.remove());
    setTimeout(() => r.remove(), 600);
  }, { passive: true });
}
