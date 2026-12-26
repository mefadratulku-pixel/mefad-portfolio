// One premium sound only: a soft low thock on click. No hover ticks.
let soundOn = localStorage.getItem('portfolio-sound') === 'on';
let ctx = null;
function thock() {
  if (!soundOn) return;
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime;
  // low body: sine dropping 150 -> 72 Hz
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(72, t + 0.11);
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.16, t + 0.008);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + 0.16);
  // soft attack: short filtered noise, like a fingertip on wood
  const len = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.6;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.05, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  src.connect(lp).connect(ng).connect(ctx.destination); src.start(t);
}

const titles = { selected: 'Selected work', visuals: 'Visuals', recognition: 'Recognition' };
const grid = document.getElementById('grid');
const count = document.getElementById('count');
const title = document.getElementById('sectionTitle');

const items = grid ? [...grid.querySelectorAll('[data-cat]')] : [];
let colCount = 0;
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
  btn.addEventListener('click', () => { applyFilter(btn.dataset.filter); thock(); });
});
if(grid) applyFilter('selected');

const layoutBtn = document.getElementById('layoutBtn');
if(layoutBtn) layoutBtn.addEventListener('click', () => {
  const single = grid.classList.toggle('single');
  grid.classList.toggle('split', !single);
  layoutBtn.setAttribute('aria-pressed', String(single));
  layoutMasonry();
  thock();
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
  paintSound(); thock();
});
if(grid) grid.addEventListener('click', e => { if (e.target.closest('.card')) thock(); });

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
  btn.onclick = () => { applyFilter(btn.dataset.filter); thock(); };
});
if (layoutBtn) layoutBtn.addEventListener('click', () => {
  document.body.dataset.layout = grid.classList.contains('single') ? 'single' : 'split';
  setTimeout(armReveal, 50);
});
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
