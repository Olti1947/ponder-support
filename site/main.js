// The ponderdev.app page: Pip flies between perches as you scroll, and the story on the right follows the text.
import { FRAME, Pip, TALL } from './pip.js';

const $ = (s, from = document) => from.querySelector(s), $$ = (s, from = document) => [...from.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const seconds = () => performance.now() / 1000;
let pip = null;

// ---- the story: scrolling the text types the code and moves the conversation along
const stage = $('.stage'), beats = $$('.beat'), code = $('#code'), letters = [], caret = $('.caret');
for (const line of $$('.l', code)) {
  const texts = [], walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('i')) texts.push(walk.currentNode);
  for (const t of texts) t.replaceWith(...[...t.data].map((c) => { const s = document.createElement('b'); s.textContent = c; letters.push(s); return s; }));
}
let typed = -1, beat = -1;
const START = letters.findIndex((l) => l.closest('.l') === $$('.l', code)[2]);   // two lines are there from the start

function type(share) {
  const n = Math.round(mix(START, letters.length, share));
  if (n === typed) return;
  typed = n;
  letters.forEach((l, i) => l.classList.toggle('off', i >= n));
  letters[n - 1].after(caret);
}

const STEPS = ['idle', 'read', 'think', 'ask', 'hint', 'yay'];
function story(vh) {
  const p = calm.matches ? +(scrollY > vh * 0.4) : clamp(scrollY / (vh * 0.7));
  stage.style.setProperty('--p', p.toFixed(4));
  const narrow = innerWidth < 900;              // there the text is pinned below the editor
  const middles = beats.map((b) => { const r = b.getBoundingClientRect(); return narrow ? r.top : r.top + r.height / 2; });
  let now = 0;
  middles.forEach((y, i) => { if (y < vh * 0.8) now = i + 1; });
  type(smooth((vh * 1.05 - middles[0]) / (vh * 0.6)));
  if (now !== beat) {
    beat = now;
    stage.dataset.beat = now;
    beats.forEach((b, i) => b.classList.toggle('on', i + 1 === now));
    $('.perch', stage).dataset.state = STEPS[now];
  }
}

// ---- how it fits: the line in the middle of the screen decides what Pip does
const habits = $$('.habits > div'), side = $('.side');
function fit(vh) {
  let best = habits[0], d = Infinity;
  for (const h of habits) {
    const r = h.getBoundingClientRect(), e = Math.abs(r.top + r.height / 2 - vh * 0.5);
    if (e < d) { d = e; best = h; }
  }
  side.classList.toggle('stuck', side.getBoundingClientRect().top < 1);
  if (best.classList.contains('on')) return;
  habits.forEach((h) => h.classList.toggle('on', h === best));
  $('.fit .perch').dataset.state = best.dataset.state;
}

// ---- day, night, morning
const skies = $$('[data-sky]');
function sky(vh) {
  let now = 'day';
  for (const s of skies) if (s.getBoundingClientRect().top < vh * 0.62) now = s.dataset.sky;
  if (root.dataset.now !== now) root.dataset.now = now;
}

const reel = $('.reel');
function screen(vh) {
  if (calm.matches) return;
  const r = reel.getBoundingClientRect();
  if (r.top < vh * 1.2 && r.bottom > 0) reel.style.setProperty('--grow', smooth((vh - r.top) / (vh * 0.75)).toFixed(4));
}

function scrolled() {
  const vh = innerHeight;
  story(vh); fit(vh); sky(vh); screen(vh);
}
addEventListener('scroll', scrolled, { passive: true });
addEventListener('resize', scrolled);
root.classList.add('js');
scrolled();

// ---- the question to try. Fixed replies: nothing is sent anywhere.
const REPLIES = {
  eggs: { state: 'hint', html: 'Many people expect that. How often does Python create the list in <code>basket=[]</code>: on every call, or once?' },
  unsure: { state: 'hint', html: 'That’s fine. Here’s a hint: Python runs the <code>def</code> line only once. What does that mean for <code>basket=[]</code>?' },
  both: { state: 'yay', html: 'Correct. The default list is created once, so both calls share it. How would you give each call its own list?' },
};
const reply = $('#reply'), picks = $$('#picks button'), quizPerch = $('.try .perch');
$('#picks').hidden = false;
for (const button of picks) button.addEventListener('click', () => {
  const r = REPLIES[button.dataset.say];
  quizPerch.dataset.state = r.state;
  reply.innerHTML = `<p class="${r.state}">${r.html}</p>`;
  for (const b of picks) if (r.state === 'yay' || b === button) b.hidden = true;
  picks.find((b) => !b.hidden)?.focus({ preventScroll: true });
});

const filmPerch = $('.film .perch');
$('.screen').addEventListener('click', (e) => {     // the player is only made when it's wanted: setting it up stalls the page
  e.preventDefault();
  const film = Object.assign(document.createElement('video'), { controls: true, playsInline: true, poster: 'video/poster.jpg', src: 'video/ponder.mp4' });
  film.setAttribute('aria-label', 'Ponder film, 45 seconds, music and on-screen text, no speech');
  film.addEventListener('play', () => { filmPerch.dataset.state = 'read'; });
  for (const e of ['pause', 'ended']) film.addEventListener(e, () => { filmPerch.dataset.state = 'idle'; });
  e.currentTarget.replaceWith(film);
  film.focus({ preventScroll: true });
  film.play().catch(() => {});
});

const last = $('.last .install'), bed = $('.last .perch');
for (const [e, s] of [['pointerenter', 'yay'], ['focus', 'yay'], ['pointerleave', 'snooze'], ['blur', 'snooze']]) last.addEventListener(e, () => { bed.dataset.state = s; });

// ---- Pip
const canvas = $('#pip'), perches = $$('.perch'), scenes = perches.map((p) => p.closest('[data-scene]'));
let at = null, from = null, flight = 1, flightTime = 1, before = 0, size = 0, night = 0, visible = null, still = '', shownAt = null;
const mouse = { x: innerWidth * 0.3, y: innerHeight * 0.45 };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; } }, { passive: true });

/** Where Pip's soles are on the screen when it stands on perch `i`, and how tall it is. */
function spot(i) {
  const r = perches[i].getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.bottom, h: r.height };
}

function resize() {
  const tallest = Math.max(...perches.map((p) => p.getBoundingClientRect().height));
  const want = Math.min(1500, Math.ceil(tallest * FRAME / TALL * Math.min(devicePixelRatio || 1, 2)));
  if (Math.abs(want - size) > size * 0.12) { size = want; pip.size(size); still = ''; }
}

function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000, late = Math.max(0.001, t - before), dt = Math.min(0.05, late), vh = innerHeight, quiet = calm.matches;
  before = t;
  let goal = 0;
  scenes.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * 0.58) goal = i; });
  const to = spot(goal);
  if (at === null) at = goal;
  if (goal !== at) {
    // start where Pip is now, or just outside the screen after a long jump
    const p = shownAt ?? spot(at);
    from = { x: p.x, y: clamp(p.y, -p.h * 0.2, vh + p.h * 1.3), h: p.h };
    at = goal;
    flight = quiet ? 1 : 0;
    flightTime = clamp(0.75 + Math.hypot(to.x - from.x, to.y - from.y) / 1900, 0.8, 1.35);
  }

  let p = to, air = 0;
  if (flight < 1) {
    flight = Math.min(1, flight + Math.min(0.2, late) / flightTime);      // on time, even on a slow computer
    const s = smooth(flight), v = Math.sin(Math.PI * flight), side = clamp((to.x - from.x) / 260, -1, 1);
    p = { x: mix(from.x, to.x, s), y: mix(from.y, to.y, s) - v * Math.min(150, vh * 0.16), h: mix(from.h, to.h, s) };
    air = smooth(flight / 0.16) * (1 - smooth((flight - 0.86) / 0.14));
    pip.bank = [16 + 10 * v, 40 * side, 13 * side * v];
    if (flight === 1) pip.land();
  }
  shownAt = p;

  const box = p.h * FRAME / TALL, left = p.x - box / 2, top = p.y - box * pip.floor, seen = top < vh && top + box > 0;
  if (seen !== visible) { visible = seen; canvas.style.visibility = seen ? 'visible' : 'hidden'; still = ''; }
  if (!seen) return;

  // Pinned perches need a fixed canvas, the others one that scrolls with the page: neither may lag behind.
  const pin = perches[goal].closest('[data-pin]'), pinned = !!pin && Math.abs(pin.getBoundingClientRect().top) < 1;
  canvas.style.position = pinned ? 'fixed' : 'absolute';
  canvas.style.transform = `translate(${left + (pinned ? 0 : scrollX)}px,${top + (pinned ? 0 : scrollY)}px) scale(${box / 1000})`;

  const state = perches[goal].dataset.state, dark = root.dataset.now === 'night' ? 1 : 0;
  if (quiet) {                                  // only draw when something changed
    const key = `${state} ${dark} ${size}`;
    if (key === still) return;
    still = key;
  }
  if (flight === 1) {
    if (state === 'yay' && pip.state !== 'yay') pip.hop(t);
    pip.state = state;
  } else if (pip.state === 'snooze' || pip.state === 'away') pip.state = 'idle';
  pip.air = air;
  night = quiet ? dark : mix(night, dark, 1 - Math.exp(-dt * 3));
  pip.mood(night);
  const reach = Math.max(260, p.h * 1.3);
  pip.point = quiet ? [0, 0] : [clamp((mouse.x - p.x) / reach, -1, 1), clamp((p.y - p.h * 0.62 - mouse.y) / reach, -1, 1)];
  pip.update(t, dt, quiet);
  pip.draw();
}

// a click on Pip makes it hop
document.addEventListener('click', (e) => {
  if (!pip || !shownAt || calm.matches || e.target.closest('a, button, video')) return;
  const { x, y, h } = shownAt;
  if (Math.abs(e.clientX - x) < h * 0.4 && e.clientY < y && e.clientY > y - h) pip.hop(seconds());
});

try {
  pip = await Pip.load(canvas, new URL('pip.bin.gz', import.meta.url));
  resize();
  await pip.warm();
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => { root.classList.remove('live'); canvas.hidden = true; });
  requestAnimationFrame((ms) => {
    frame(ms);
    root.classList.add('live');
    if (scrollY < 80) setTimeout(() => pip.wave(seconds()), 700);
  });
} catch (e) {
  console.warn('Pip stays a picture:', e);      // no WebGL or an old browser: the pictures in the perches stay
}
