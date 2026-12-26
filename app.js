// Original WebAudio micro-sounds. No audio files, nothing copied.
let soundOn = localStorage.getItem('portfolio-sound') === 'on';
let ctx = null;
function tone(freq, dur = 0.055, gain = 0.035, type = 'sine', slide = 0) {
  if (!soundOn) return;
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
const tick = () => tone(880, 0.045, 0.025, 'sine', -220);
const tap = () => tone(520, 0.07, 0.04, 'triangle', -140);
const confirm = () => { tone(660, 0.06, 0.03); setTimeout(() => tone(990, 0.08, 0.03), 55); };

const titles = { selected: 'Selected work', visuals: 'Visuals', recognition: 'Recognition' };
const grid = document.getElementById('grid');
const count = document.getElementById('count');
const title = document.getElementById('sectionTitle');

const items = grid ? [...grid.querySelectorAll('[data-cat]')] : [];
let colCount = 0;
function layoutMasonry() {
  if (!grid) return;
  const cols = (grid.classList.contains('single') || window.innerWidth <= 760) ? 1 : 2;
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
    const cols = (grid.classList.contains('single') || window.innerWidth <= 760) ? 1 : 2;
    if (cols !== colCount) layoutMasonry();
  }, 150);
});

function applyFilter(name) {
  let shown = 0;
  items.forEach(el => {
    const on = el.dataset.cat.split(' ').includes(name);
    el.hidden = !on;
    if (on && el.classList.contains('card')) shown++;
  });
  layoutMasonry();
  title.textContent = titles[name];
  count.textContent = shown + (shown === 1 ? ' item' : ' items');
  document.querySelectorAll('.tab[data-filter]').forEach(b =>
    b.classList.toggle('is-on', b.dataset.filter === name));
}
document.querySelectorAll('.tab[data-filter]').forEach(btn => {
  btn.addEventListener('mouseenter', tick);
  btn.addEventListener('click', () => { applyFilter(btn.dataset.filter); tap(); });
});
if(grid) applyFilter('selected');

const layoutBtn = document.getElementById('layoutBtn');
if(layoutBtn) layoutBtn.addEventListener('click', () => {
  const single = grid.classList.toggle('single');
  grid.classList.toggle('split', !single);
  layoutBtn.textContent = single ? '[Single]' : '[Split]';
  layoutBtn.setAttribute('aria-pressed', String(single));
  layoutMasonry();
  confirm();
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
  paintSound(); confirm();
});
if(grid) grid.addEventListener('click', e => { if (e.target.closest('.card')) tap(); });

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
    rippleTimer = setInterval(spawnRipple, 800);
  });
  cvBtn.addEventListener('mousemove', e => {
    const rect = cvBtn.getBoundingClientRect();
    lastX = e.clientX - rect.left; lastY = e.clientY - rect.top;
  });
  cvBtn.addEventListener('mouseleave', () => {
    clearInterval(rippleTimer); rippleTimer = null;
  });
}

// --- d-s.me feel: reveal, cursor pill, parallax, category fade ---
document.body.dataset.layout = 'split';
const revealIO = ('IntersectionObserver' in window) ? new IntersectionObserver(es => {
  es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
}, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }) : null;
function armReveal() {
  document.querySelectorAll('.card:not([hidden]), .awards:not([hidden])').forEach(el => {
    if (!el.classList.contains('card')) el.classList.add('card');
    if (revealIO) revealIO.observe(el); else el.classList.add('in');
  });
}
armReveal();
const _apply = applyFilter;
applyFilter = function(name) {
  if (!grid) return;
  grid.classList.add('fading');
  setTimeout(() => { _apply(name); armReveal(); requestAnimationFrame(() => grid.classList.remove('fading')); }, 180);
};
// rebind tabs to fading version
document.querySelectorAll('.tab[data-filter]').forEach(btn => {
  btn.onclick = () => { applyFilter(btn.dataset.filter); tap(); };
});
if (layoutBtn) layoutBtn.addEventListener('click', () => {
  document.body.dataset.layout = grid.classList.contains('single') ? 'single' : 'split';
  setTimeout(armReveal, 50);
});
// blue cursor pill following mouse over cards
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
// gentle parallax inside grey cards while scrolling
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let ticking = false;
  const parallax = () => {
    ticking = false;
    const vh = window.innerHeight;
    document.querySelectorAll('.card.in .thumb img').forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.setProperty('--par', (p * -14).toFixed(1) + 'px');
    });
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(parallax); }
  }, { passive: true });
  parallax();
}
