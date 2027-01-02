// The demo: what the app does with the same keys. Each slide: [picture, part, what it is called].
const slides = JSON.parse(document.getElementById('slides').textContent);
const $ = id => document.getElementById(id);
const stage = $('stage'), screen = $('screen'), pictures = [...screen.querySelectorAll('img')], parts = [...stage.querySelectorAll('[data-part]')];
let at = 0;

function show(i, black = false) {
  at = Math.max(0, Math.min(slides.length - 1, i));
  const [picture, part, name] = slides[at];
  screen.classList.toggle('black', black);
  $('dark').setAttribute('aria-pressed', black);
  for (const p of pictures) p.classList.toggle('on', p.dataset.n === picture);
  for (const b of parts) b.setAttribute('aria-pressed', b.dataset.part === part);
  $('say').textContent = black ? stage.dataset.black : name;
  screen.setAttribute('aria-label', stage.dataset.on + $('say').textContent);
  $('prev').disabled = at === 0;
  $('next').disabled = at === slides.length - 1;
}

// The part's next turn, as the app's keys go to it: where it starts, after the one on the screen.
const starts = part => slides.flatMap((s, i) => s[1] === part && slides[i - 1]?.[1] !== part ? [i] : []);
const go = part => { const all = starts(part); if (all.length) show(all.find(i => i > at) ?? all[0]); };
const dark = () => show(at, !screen.classList.contains('black'));

for (const b of parts) b.onclick = () => go(b.dataset.part);
$('dark').onclick = dark;
$('prev').onclick = () => show(at - 1);
$('next').onclick = screen.onclick = () => show(at + 1);
stage.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const key = e.key.toUpperCase();
  const act = { ARROWRIGHT: () => show(at + 1), ARROWLEFT: () => show(at - 1), B: dark }[key] ?? (parts.some(b => b.dataset.part === key) && key !== 'B' ? () => go(key) : null);
  if (act) { act(); e.preventDefault(); }
});
show(0);

// The running order follows the page.
const links = [...document.querySelectorAll('.rail li a')];
const seen = new IntersectionObserver(all => {
  for (const e of all) if (e.isIntersecting) for (const a of links) a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main section').forEach(s => seen.observe(s));
