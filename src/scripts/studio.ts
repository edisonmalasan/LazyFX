import { FOOTER_CONTENT } from '../data/storefront';

function byId<T extends HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error('Missing studio control: ' + id);
  return el as T;
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pieces = Array.from(document.querySelectorAll<SVGGElement>('.piece'));
const rail = document.querySelector<HTMLElement>('.study-rail')!;
const prev = byId<HTMLButtonElement>('previous'),
  next = byId<HTMLButtonElement>('next');
function railState() {
  prev.disabled = rail.scrollLeft <= 2;
  next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
}
for (const [button, dir] of [
  [prev, -1],
  [next, 1],
] as const)
  button.onclick = () => {
    const step =
      rail.children[1].getBoundingClientRect().left -
      rail.children[0].getBoundingClientRect().left;
    rail.scrollBy({
      left: dir * step,
      behavior: reduce.matches ? 'instant' : 'smooth',
    });
  };
rail.addEventListener('scroll', railState, { passive: true });
new ResizeObserver(railState).observe(rail);
document.querySelectorAll<HTMLElement>('[data-dialog]').forEach(
  (btn) =>
    (btn.onclick = () => {
      btn.closest('dialog')?.close();
      byId<HTMLDialogElement>(btn.dataset.dialog!).showModal();
    }),
);
document
  .querySelectorAll('#navigation a')
  .forEach((a) =>
    a.addEventListener('click', () =>
      byId<HTMLDialogElement>('navigation').close(),
    ),
  );
byId<HTMLFormElement>('signup').onsubmit = (e) => {
  e.preventDefault();
  byId<HTMLInputElement>('email').value = '';
  byId('signup-note').textContent = FOOTER_CONTENT.signupCompleteNote;
};

const reel = document.querySelector<HTMLElement>('.reel-section')!;
const reelMotion = byId<HTMLButtonElement>('reel-motion');
function setReelMotion(on: boolean) {
  reel.dataset.motion = on ? 'on' : 'off';
  reelMotion.textContent = on ? 'Pause motion Ⅱ' : 'Play motion ▷';
}
setReelMotion(!reduce.matches);
reduce.addEventListener('change', () => setReelMotion(!reduce.matches));
reelMotion.onclick = () => setReelMotion(reel.dataset.motion !== 'on');
// The preview and its output share one coordinate system as the viewer scrolls in.
const story = document.querySelector<HTMLElement>('.story')!;
const scene = document.querySelector<HTMLElement>('.editor-frame')!;
const wideMotion = matchMedia(
  '(min-width:850px) and (min-height:600px) and (prefers-reduced-motion:no-preference)',
);
const proof = document.querySelector<HTMLElement>('.live-proof')!;
const composition = document.querySelector<SVGSVGElement>('#composition')!;
const sheet = document.querySelector<SVGSVGElement>('.proof-sheet svg')!;
const flight = document.querySelector<SVGSVGElement>('.gallery-flight')!;
const flightLayers = Array.from(flight.querySelectorAll('g'));
let queued = false;
function updateScene() {
  queued = false;
  if (!reduce.matches) {
    const reelBounds = reel.getBoundingClientRect();
    const slide = clamp(
      (innerHeight - reelBounds.top) / (innerHeight + reelBounds.height),
      0,
      1,
    );
    reel.style.setProperty('--reel-offset', 3 - 6 * slide + 'vw');
    const rise = clamp(
      (innerHeight - proof.getBoundingClientRect().top) / (innerHeight * 0.65),
      0,
      1,
    );
    proof.style.setProperty('--sheet-y', (1 - rise) * 15 + 'px');
    proof.style.setProperty('--sheet-angle', -6 + 4 * rise + 'deg');
  }
  if (!wideMotion.matches) {
    scene.style.removeProperty('--zoom');
    scene.inert = false;
    proof.inert = false;
    return;
  }
  const travel = Math.max(1, story.offsetHeight - innerHeight);
  const progress = clamp(-story.getBoundingClientRect().top / travel, 0, 1);
  const ease = (value: number) => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const zoom = ease((progress - 0.1) / 0.23);
  const enter = ease((progress - 0.29) / 0.06);
  const expand = ease((progress - 0.34) / 0.18);
  const pan = ease((progress - 0.51) / 0.22);
  const settle = ease((progress - 0.74) / 0.2);
  story.style.setProperty('--gallery-surface', String(expand * (1 - settle)));
  scene.style.setProperty('--zoom', String(1 + zoom * 1.55));
  scene.style.setProperty(
    '--editor-opacity',
    String(1 - ease((progress - 0.34) / 0.09)),
  );
  scene.inert = progress >= 0.43;
  proof.inert = progress < 0.94;
  proof.toggleAttribute('data-ready', !proof.inert);
  proof.style.setProperty(
    '--proof-opacity',
    String(ease((progress - 0.94) / 0.04)),
  );
  proof.style.setProperty('--caption-opacity', String(settle));
  flight.style.opacity = String(enter * (1 - ease((progress - 0.94) / 0.04)));
  if (progress <= 0.29 || progress >= 0.98) return;
  const frame = flight.getBoundingClientRect();
  const viewer = composition.getScreenCTM();
  const print = sheet.getScreenCTM();
  if (!viewer || !print) return;
  if (!viewer.a) return;
  const fromViewer = viewer.inverse();
  const size = Math.min(frame.width * 0.28, frame.height * 0.57);
  const lerp = (start: number, end: number, amount: number) =>
    start + (end - start) * amount;
  const positions = pieces.map((piece, i) => {
    const start = piece.getScreenCTM()!;
    const end = print.multiply(fromViewer.multiply(start));
    const x =
      frame.width / 2 -
      size / 2 +
      (i - 1 - pan * 2.5) * (size + frame.width * 0.09);
    const y = (frame.height - size) / 2;
    return {
      x: lerp(
        lerp(start.e - frame.left, x, expand),
        end.e - frame.left,
        settle,
      ),
      y: lerp(lerp(start.f - frame.top, y, expand), end.f - frame.top, settle),
      scale: lerp(lerp(start.a, size / 128, expand), end.a, settle),
    };
  });
  positions.forEach(({ x, y, scale }, i) =>
    flightLayers[i].setAttribute(
      'transform',
      'translate(' + x + ' ' + y + ') scale(' + scale + ')',
    ),
  );
}
function queueScene() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(updateScene);
  }
}
window.addEventListener('scroll', queueScene, { passive: true });
window.addEventListener('resize', queueScene);
wideMotion.addEventListener('change', queueScene);
updateScene();

for (const link of document.querySelectorAll<HTMLAnchorElement>(
  'a[href="#workspace"]',
)) {
  link.addEventListener('click', (event) => {
    if (!wideMotion.matches) return;
    event.preventDefault();
    window.scrollTo(0, story.getBoundingClientRect().top + window.scrollY);
    updateScene();
    (document.querySelector<HTMLButtonElement>('#pm-demo:not([hidden]) #pm-exit') ?? document.querySelector<HTMLButtonElement>('.pm-bar [aria-pressed="true"]')!).focus({ preventScroll: true });
  });
}
const mast = byId('mast');
const productTrigger = byId<HTMLButtonElement>('product-trigger');
const productMenu = byId('product-menu');
const desktopNav = matchMedia('(min-width:1051px)');
function showProductMenu(open: boolean) {
  const visible =
    open && desktopNav.matches && !mast.classList.contains('compact');
  productTrigger.setAttribute('aria-expanded', String(visible));
  productMenu.inert = !visible;
  mast.classList.toggle('expanded', visible);
}
productTrigger.addEventListener('pointerenter', (e) => {
  if (e.pointerType === 'mouse') showProductMenu(true);
});
productTrigger.addEventListener('click', (e) =>
  showProductMenu(e.detail > 0 || productMenu.inert),
);
mast.addEventListener('pointerleave', () => showProductMenu(false));
mast.addEventListener('focusout', (e) => {
  if (!mast.contains(e.relatedTarget as Node | null)) showProductMenu(false);
});
mast
  .querySelectorAll('.mast-links > :not(#product-trigger),.mast-actions')
  .forEach((link) =>
    link.addEventListener('pointerenter', () => showProductMenu(false)),
  );
productMenu.addEventListener('click', () => showProductMenu(false));
document.addEventListener('pointerdown', (e) => {
  if (!mast.contains(e.target as Node)) showProductMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !productMenu.inert) {
    showProductMenu(false);
    productTrigger.focus();
  }
});
desktopNav.addEventListener('change', () => showProductMenu(false));

const workflow = document.querySelector<HTMLElement>('.workflow-story')!;
const stage = document.querySelector<HTMLElement>('.workflow-stage')!;
const choices = Array.from(
  stage.querySelectorAll<HTMLButtonElement>('[data-step-choice]'),
);
const descriptions = stage.querySelectorAll<HTMLElement>('.step-text');
function showStep(index: number) {
  if (stage.dataset.step === String(index)) return;
  stage.dataset.step = String(index);
  choices.forEach((choice, i) =>
    choice.setAttribute('aria-pressed', String(index === i)),
  );
  descriptions.forEach((description, i) => (description.hidden = i !== index));
}
const introHeading = document.querySelector<HTMLElement>('.intro h2')!;
const readWords = Array.from(
  introHeading.querySelectorAll<HTMLElement>('.read-word'),
);
function syncPresentation() {
  const visible = reduce.matches
    ? 1
    : clamp(
        (innerHeight * 0.92 - introHeading.getBoundingClientRect().top) /
          (innerHeight * 0.42),
        0,
        1,
      );
  readWords.forEach((word, i) =>
    word.classList.toggle('waiting', i > visible * readWords.length),
  );
  const compact = window.scrollY > 150;
  mast.classList.toggle('compact', compact);
  if (compact && !productMenu.inert) showProductMenu(false);
  const span = workflow.offsetHeight - innerHeight;
  if (span > 0 && wideMotion.matches) {
    const progress = clamp(-workflow.getBoundingClientRect().top / span, 0, 1);
    showStep(Math.min(2, Math.floor(progress * 3)));
  }
}
choices.forEach((choice, i) =>
  choice.addEventListener('click', () => {
    const span = workflow.offsetHeight - innerHeight;
    if (span > 0 && wideMotion.matches)
      window.scrollTo(
        0,
        workflow.getBoundingClientRect().top +
          scrollY +
          span * ((i + 0.45) / 3),
      );
    showStep(i);
  }),
);
window.addEventListener('scroll', syncPresentation, { passive: true });
window.addEventListener('resize', syncPresentation);
syncPresentation();

productTrigger.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' && !event.shiftKey && !productMenu.inert) {
    event.preventDefault();
    productMenu
      .querySelector<HTMLAnchorElement>('.mega-a')!
      .focus({ preventScroll: true });
  }
});
productMenu.addEventListener('keydown', (event) => {
  if (
    event.key === 'Tab' &&
    event.shiftKey &&
    event.target === productMenu.querySelector('.mega-a')
  ) {
    event.preventDefault();
    showProductMenu(false);
    productTrigger.focus({ preventScroll: true });
  }
});
