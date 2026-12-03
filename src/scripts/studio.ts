import { FOOTER_CONTENT } from '../data/storefront';

function byId<T extends HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error('Missing studio control: ' + id);
  return el as T;
}
const desk = byId('desk');
const panels = Array.from(desk.querySelectorAll<HTMLElement>('[data-panel]'));
const docks = Array.from(desk.querySelectorAll<HTMLElement>('[data-zone]'));
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const cols = byId<HTMLInputElement>('cols');
const gap = byId<HTMLInputElement>('gap');
const arrange = byId<HTMLSelectElement>('arrange');
const scrub = byId<HTMLInputElement>('scrub');
const play = byId<HTMLButtonElement>('play');
const pieces = Array.from(document.querySelectorAll<SVGGElement>('.piece'));
const layers = Array.from(
  document.querySelectorAll<HTMLButtonElement>('.layer'),
);
const trackRows = Array.from(
  document.querySelectorAll<HTMLElement>('.track-row'),
);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let selected = 0;
let playing = false;
let start = 0;
let raf = 0;

function draw(animate = false) {
  const columns = Number(cols.value);
  const space = Number(gap.value);
  const rows = Math.ceil(pieces.length / columns);
  const size = Math.min(
    (550 - (columns - 1) * space) / columns,
    (330 - (rows - 1) * space) / rows,
    148,
  );
  const frame = Number(scrub.value);
  const phase = (2 * Math.PI * frame) / 96;
  const loose = [
    [124, 26],
    [260, 82],
    [411, 32],
    [66, 205],
    [257, 247],
    [424, 183],
  ];
  pieces.forEach((piece, i) => {
    const scattered = arrange.value === 'loose';
    const side = scattered ? 105 : size;
    const x = scattered
      ? loose[i][0]
      : (600 - (columns * size + (columns - 1) * space)) / 2 +
        (i % columns) * (size + space);
    const y = scattered
      ? loose[i][1]
      : (388 - (rows * size + (rows - 1) * space)) / 2 +
        Math.floor(i / columns) * (size + space);
    const drift = Math.sin(phase) * Math.cos(i) * 8;
    piece.classList.toggle('motion', animate && !reduce.matches);
    piece.classList.toggle('selected', selected === i);
    piece.style.transform =
      'translate(' + (x + drift) + 'px,' + y + 'px) scale(' + side / 128 + ')';
    piece
      .querySelector('image')!
      .setAttribute(
        'transform',
        'rotate(' + Math.sin(phase) * Math.sin(i + 1) * 5 + ' 64 64)',
      );
  });
  byId('cols-value').textContent = cols.value;
  byId('gap-value').textContent = gap.value;
  cols.disabled = gap.disabled = arrange.value === 'loose';
  byId('time').textContent =
    '00:' +
    String(Math.floor(frame / 24)).padStart(2, '0') +
    ':' +
    String(frame % 24).padStart(2, '0');
  document
    .querySelector<HTMLElement>('.timeline')!
    .style.setProperty('--head', (frame / 96) * 100 + '%');
  trackRows.forEach((row, i) =>
    row.classList.toggle('current', i === selected),
  );
  layers.forEach((layer, i) =>
    layer.setAttribute('aria-pressed', String(i === selected)),
  );
}
layers.forEach(
  (button, i) =>
    (button.onclick = () => {
      selected = i;
      draw();
    }),
);
trackRows.forEach(
  (row, i) =>
    (row.querySelector('button')!.onclick = () => {
      selected = i;
      draw();
    }),
);
pieces.forEach(
  (piece, i) =>
    (piece.onclick = () => {
      selected = i;
      draw();
    }),
);
for (const range of [cols, gap])
  range.oninput = () => {
    arrange.value = Number(cols.value) === 4 ? 'reflow' : 'grid';
    draw();
  };
arrange.onchange = () => {
  if (arrange.value !== 'loose')
    cols.value = arrange.value === 'reflow' ? '4' : '3';
  draw(!arrange.matches(':focus-visible'));
};
function stop() {
  playing = false;
  cancelAnimationFrame(raf);
  play.textContent = '▶';
  play.setAttribute('aria-label', 'Play composition');
}
for (const [id, step] of [
  ['step-back', -1],
  ['step-forward', 1],
] as const) {
  byId(id).onclick = () => {
    stop();
    scrub.value = String(clamp(Number(scrub.value) + step, 0, 96));
    draw();
  };
}
const viewScale = byId<HTMLSelectElement>('view-scale');
viewScale.onchange = () => {
  const zoom = Number(viewScale.value);
  const w = 600 / zoom,
    h = 388 / zoom;
  composition.setAttribute(
    'viewBox',
    [(600 - w) / 2, (388 - h) / 2, w, h].join(' '),
  );
};
function tick(now: number) {
  scrub.value = String(Math.floor(((now - start) * 24) / 1000) % 97);
  draw();
  raf = requestAnimationFrame(tick);
}
play.onclick = () => {
  if (playing) return stop();
  playing = true;
  play.textContent = 'Ⅱ';
  play.setAttribute('aria-label', 'Pause composition');
  start = performance.now() - (Number(scrub.value) * 1000) / 24;
  raf = requestAnimationFrame(tick);
};
scrub.oninput = () => {
  stop();
  draw();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
draw();

function position(panel: HTMLElement, x: number, y: number) {
  panel.style.left = clamp(x, 0, desk.clientWidth - panel.offsetWidth) + 'px';
  panel.style.top = clamp(y, 0, desk.clientHeight - panel.offsetHeight) + 'px';
}
function move(panel: HTMLElement, zone: string, before?: HTMLElement) {
  const floating = zone === 'float';
  const parent = floating ? desk : docks.find((d) => d.dataset.zone === zone)!;
  panel.classList.toggle('floating', floating);
  parent.insertBefore(panel, before?.parentElement === parent ? before : null);
  panel.querySelector('select')!.value = zone;
  panel.style.cssText = '';
  if (floating) position(panel, desk.clientWidth * 0.42, 20);
}
type Gesture = {
  panel: HTMLElement;
  id: number;
  resize: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  active: boolean;
};
let gesture: Gesture | undefined;
function hitZone(e: PointerEvent) {
  return docks.find((dock) => {
    const r = dock.getBoundingClientRect();
    return (
      e.clientX >= r.left &&
      e.clientX < r.right &&
      e.clientY >= r.top &&
      e.clientY < r.bottom
    );
  });
}
function resizePanel(panel: HTMLElement, w: number, h: number) {
  if (panel.classList.contains('floating')) {
    panel.style.width =
      clamp(w, 145, desk.clientWidth - panel.offsetLeft) + 'px';
    panel.style.height =
      clamp(h, 80, desk.clientHeight - panel.offsetTop) + 'px';
  } else {
    const zone = panel.parentElement!.dataset.zone;
    if (
      zone === 'bottom' ||
      innerWidth <= 500 ||
      (zone === 'left' && innerWidth <= 760)
    )
      panel.style.height = clamp(h, 90, 450) + 'px';
    else if (zone)
      desk.style.setProperty(
        '--' + zone + '-w',
        clamp(w, 130, desk.clientWidth * 0.37) + 'px',
      );
  }
}
for (const panel of panels) {
  const head = panel.querySelector<HTMLElement>('.panel-head')!;
  const select = head.querySelector('select')!;
  for (const [value, name] of [
    ['left', 'Left'],
    ['right', 'Right'],
    ['bottom', 'Bottom'],
    ['float', 'Float'],
  ])
    select.add(new Option(name, value));
  select.value = panel.parentElement!.dataset.zone!;
  select.onchange = () => {
    move(panel, select.value);
    select.focus({ preventScroll: true });
  };
  const handle = document.createElement('button');
  handle.className = 'handle';
  handle.setAttribute(
    'aria-label',
    'Resize ' + panel.dataset.panel + ' panel with arrow keys',
  );
  handle.onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key))
      return;
    e.preventDefault();
    resizePanel(
      panel,
      panel.offsetWidth +
        (e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0),
      panel.offsetHeight +
        (e.key === 'ArrowUp' ? -16 : e.key === 'ArrowDown' ? 16 : 0),
    );
  };
  panel.append(handle);
  for (const control of [head, handle])
    control.onpointerdown = (e) => {
      if (e.button || e.target instanceof HTMLSelectElement || gesture) return;
      const r = panel.getBoundingClientRect();
      gesture = {
        panel,
        id: e.pointerId,
        resize: control === handle,
        x: e.clientX,
        y: e.clientY,
        w: panel.offsetWidth,
        h: panel.offsetHeight,
        ox: e.clientX - r.left,
        oy: e.clientY - r.top,
        active: false,
      };
      desk.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
}
desk.onpointermove = (e) => {
  const g = gesture;
  if (!g || e.pointerId !== g.id) return;
  const dx = e.clientX - g.x,
    dy = e.clientY - g.y;
  if (!g.active && Math.hypot(dx, dy) < 4) return;
  if (g.resize) {
    resizePanel(
      g.panel,
      g.w + (g.panel.parentElement?.dataset.zone === 'right' ? -dx : dx),
      g.h + dy,
    );
    return;
  }
  if (!g.active) {
    move(g.panel, 'float');
    desk.classList.add('dragging');
    g.active = true;
  }
  const r = desk.getBoundingClientRect();
  position(
    g.panel,
    e.clientX - r.left - Math.min(g.ox, g.panel.offsetWidth - 20),
    e.clientY - r.top - g.oy,
  );
  const hit = hitZone(e);
  docks.forEach((d) => d.classList.toggle('target', d === hit));
};
function endGesture(e: PointerEvent) {
  const g = gesture;
  if (!g || e.pointerId !== g.id) return;
  if (g.active && !g.resize && e.type === 'pointerup') {
    const dock = hitZone(e);
    if (dock) {
      const next = Array.from(dock.children).find(
        (el) =>
          e.clientY < el.getBoundingClientRect().top + el.clientHeight / 2,
      );
      move(g.panel, dock.dataset.zone!, next as HTMLElement | undefined);
    }
  }
  gesture = undefined;
  desk.classList.remove('dragging');
  docks.forEach((d) => d.classList.remove('target'));
  if (desk.hasPointerCapture(e.pointerId))
    desk.releasePointerCapture(e.pointerId);
}
desk.onpointerup =
  desk.onpointercancel =
  desk.onlostpointercapture =
    endGesture;
byId('reset-panels').onclick = () => {
  desk.style.cssText = '';
  panels.forEach((panel) =>
    move(panel, panel.dataset.panel === 'layers' ? 'left' : 'right'),
  );
};
window.addEventListener('resize', () =>
  panels
    .filter((p) => p.classList.contains('floating'))
    .forEach((p) => position(p, p.offsetLeft, p.offsetTop)),
);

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
const sheet = document.querySelector<HTMLElement>('.proof-sheet')!;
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
  const zoom = ease((progress - 0.12) / 0.36);
  const handoff = ease((progress - 0.44) / 0.14);
  const settle = ease((progress - 0.5) / 0.42);
  scene.style.setProperty('--zoom', String(1 + zoom * 0.85));
  scene.style.setProperty(
    '--editor-opacity',
    String(1 - ease((progress - 0.5) / 0.1)),
  );
  scene.inert = progress >= 0.6;
  proof.inert = handoff < 0.99;
  proof.toggleAttribute('data-ready', !proof.inert);
  proof.style.setProperty('--proof-opacity', String(handoff));
  proof.style.setProperty('--caption-opacity', String(settle));
  if (handoff > 0) {
    const source = composition.getScreenCTM();
    if (!source) return;
    const dest = sheet.getBoundingClientRect();
    const scale = (source.a * 600) / dest.width;
    proof.style.setProperty(
      '--art-scale',
      String(1 + (scale - 1) * (1 - settle)),
    );
    proof.style.setProperty(
      '--art-x',
      (source.e - dest.left) * (1 - settle) + 'px',
    );
    proof.style.setProperty(
      '--art-y',
      (source.f - dest.top) * (1 - settle) + 'px',
    );
  }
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
    byId('reset-panels').focus({ preventScroll: true });
  });
}
