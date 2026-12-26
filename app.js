// Premium UI SFX, sci-fi game style, synthesized live with WebAudio.
// No audio files, nothing copied: every sound is built from oscillators,
// filtered noise and a generated reverb impulse.
//   hover  : soft glass blip, short upward chirp
//   click  : round pop with a snap on top
//   tab    : filtered whoosh into a two-tone confirm
// All stay silent unless sound is switched on. Click and tab fire on
// pointerdown so they feel instant, never after the action.
let soundOn = localStorage.getItem('portfolio-sound') === 'on';
let ctx = null, master = null, verb = null;
function ensureAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 18;
    comp.ratio.value = 6; comp.attack.value = 0.001; comp.release.value = 0.08;
    master.connect(comp).connect(ctx.destination);
    // Generated plate: stereo decaying noise impulse, mixed low.
    // This small space is what makes the blips feel premium, not dry beeps.
    const dur = 0.38, len = Math.floor(ctx.sampleRate * dur);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++)
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb = ctx.createConvolver(); verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.16;
    verb.connect(wet).connect(comp);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
// One pitched voice: glides f0 to f1, fast attack, smooth exponential decay.
function voice(type, f0, f1, at, dur, peak, send) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
  o.start(at); o.stop(at + dur + 0.03);
}
// Filtered noise: bandpass sweeps from f0 to f1 while gain swells and falls.
function noiseSweep(f0, f1, q, at, dur, peak, swell) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(f0, at);
  bp.frequency.exponentialRampToValueAtTime(f1, at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + swell);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp).connect(g).connect(master);
  const s = ctx.createGain(); s.gain.value = 0.35; g.connect(s).connect(verb);
  src.start(at); src.stop(at + dur + 0.03);
}
const drift = () => 0.99 + Math.random() * 0.02; // organic, never identical

// Hover: soft glass blip. Quiet, short, upward. Menu items only.
let lastBlip = 0;
function hoverBlip() {
  if (!soundOn) return;
  const now = performance.now();
  if (now - lastBlip < 80) return; // no machine-gun sweep across the bar
  lastBlip = now;
  ensureAudio();
  const t = ctx.currentTime, k = drift();
  voice('sine', 1180 * k, 1560 * k, t, 0.075, 0.032, 0.7);
  voice('sine', 2360 * k, 3120 * k, t, 0.05, 0.007, 0.7);
}
if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
  document.querySelectorAll('.tab, .top-links a, .top-links button, .cv-btn')
    .forEach(el => el.addEventListener('mouseenter', hoverBlip));
}

// Click: round pop. Pitch drops fast like a bubble, snap transient on top,
// a little sub underneath so it lands in the chest, not just the ear.
function clickPop() {
  if (!soundOn) return;
  ensureAudio();
  const t = ctx.currentTime, k = drift();
  voice('sine', 540 * k, 145 * k, t, 0.095, 0.26, 0.25);
  voice('triangle', 1080 * k, 430 * k, t, 0.045, 0.055, 0.3);
  voice('sine', 112 * k, 56 * k, t, 0.12, 0.10, 0);
  noiseSweep(2600 * k, 1700 * k, 0.9, t, 0.018, 0.10, 0.002);
}

// Tab: whoosh confirms the switch. Air sweeps up, then two clean tones
// land like a system accepting the command.
function tabWhoosh() {
  if (!soundOn) return;
  ensureAudio();
  const t = ctx.currentTime, k = drift();
  noiseSweep(480 * k, 2900 * k, 2.2, t, 0.30, 0.065, 0.10);
  voice('sine', 880 * k, 880 * k, t + 0.075, 0.20, 0.042, 0.8);
  voice('sine', 1318 * k, 1318 * k, t + 0.135, 0.26, 0.038, 0.8);
  voice('sine', 2637 * k, 2637 * k, t + 0.135, 0.16, 0.008, 0.8);
}

// Press routing: tabs whoosh, everything else pops, toggle handles itself.
document.addEventListener('pointerdown', e => {
  if (e.target.closest('#soundBtn')) return;
  if (e.target.closest('.tab')) tabWhoosh();
  else if (e.target.closest('a, button, .card')) clickPop();
}, { passive: true });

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
  paintSound(); if (soundOn) tabWhoosh();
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
