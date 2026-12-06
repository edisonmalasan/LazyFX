import { EASE, Flip, gsap, initGsap } from './gsapConfig';

initGsap();

const root = document.querySelector<HTMLElement>('.manager')!;
function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}

const products = {
  grid: {
    name: 'LazyGrid',
    art: '/studio/plugins/lazygrid.svg',
    description:
      'Arrange six layers in a responsive grid. Adjust columns and spacing, then drag a layer into a new position.',
  },
  echo: {
    name: 'LazyEcho',
    art: '/studio/plugins/lazyecho.svg',
    description:
      'Build a layered motion trail. Change its amplitude and spacing, then play the composition to see the layers oscillate.',
  },
};

type Tool = keyof typeof products;
type View = 'browse' | 'library' | 'settings';

const titles: Record<View, string> = {
  browse: 'Plugin tools',
  library: 'Your library',
  settings: 'Settings',
};

const storageKey = 'lazyfx.manager.preview.v1';
const owned = new Set<Tool>();
const guides = element<HTMLInputElement>('pm-guides');

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  for (const key of Object.keys(products) as Tool[]) {
    if (saved.owned?.includes(key)) owned.add(key);
  }
  guides.checked = saved.guides !== false;
} catch {
  /* Private browsing uses in-memory state. */
}

function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ owned: [...owned], guides: guides.checked }),
    );
  } catch {
    /* Keep session usable without storage. */
  }
}

function applyGuides() {
  root.classList.toggle('guides', guides.checked);
}
guides.onchange = () => {
  applyGuides();
  save();
};
applyGuides();

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let view: View = 'browse';
let tool: Tool = 'grid';
let active: Tool = 'grid';
let demo = false;
let purchasing = false;
let purchaseTimeline: gsap.core.Timeline | null = null;
let pendingPurchaseAnnouncement: (() => void) | null = null;

const dialog = element<HTMLDialogElement>('pm-detail');
const action = element<HTMLButtonElement>('pm-action');
const actionLabel = action.querySelector<HTMLElement>('.pm-action-label')!;
const detailArt = dialog.querySelector<HTMLElement>('.pm-detail-art')!;
const detailImg = element<HTMLImageElement>('pm-art');
const seal = dialog.querySelector<HTMLElement>('.pm-seal')!;
const checkPath = dialog.querySelector<SVGPathElement>('.pm-check-path')!;
const countBadge = element('pm-count');
const navPill = root.querySelector<HTMLElement>('.pm-nav-pill')!;
const viewPanel = element('pm-view-panel');
const cards = Array.from(root.querySelectorAll<HTMLButtonElement>('.pm-card'));
let launchOrigin: HTMLElement | null = null;

function animateTabPill(targetBtn: HTMLButtonElement, animate: boolean) {
  if (navPill.parentElement === targetBtn) return;
  if (!animate || reduced.matches) {
    targetBtn.prepend(navPill);
    return;
  }
  const state = Flip.getState(navPill);
  targetBtn.prepend(navPill);
  Flip.from(state, {
    duration: 0.24,
    ease: EASE.out,
    overwrite: 'auto',
  });
}

function showView(next: View, animate = true) {
  view = next;
  root.dataset.view = view;

  const featured = root.querySelector<HTMLButtonElement>('.pm-lead button')!;
  featured.dataset.tool = active;
  featured.hidden = view !== 'browse';
  root.querySelector('.pm-lead .pm-label')!.textContent =
    view === 'browse' ? 'FEATURED TOOL' : 'SIGNED IN';
  root.querySelector('.pm-lead h3')!.textContent =
    view === 'browse' ? products[active].name : 'Studio';
  root.querySelector('.pm-lead p')!.textContent =
    view === 'library'
      ? 'Your tools, ready to launch.'
      : view === 'settings'
        ? 'Set up your demo workspace.'
        : active === 'grid'
          ? 'Turn a stack of layers into a perfectly spaced composition.'
          : 'Build a moving trail from a selection of layers.';

  element('pm-title').textContent = titles[view];
  element('pm-sub').textContent =
    view === 'browse'
      ? '02 tools'
      : view === 'library'
        ? owned.size + ' owned'
        : 'Studio profile';
  countBadge.textContent = String(owned.size);

  element('pm-settings').hidden = view !== 'settings';
  element('pm-list').hidden = view === 'settings';
  element('pm-empty').hidden = view !== 'library' || owned.size > 0;

  root
    .querySelectorAll<HTMLButtonElement>('.pm-bar [data-view]')
    .forEach((b) => {
      const isCurrent = b.dataset.view === view;
      b.setAttribute('aria-pressed', String(isCurrent));
      if (isCurrent) animateTabPill(b, animate);
    });

  const visibleCards: HTMLElement[] = [];
  cards.forEach((b) => {
    const has = owned.has(b.dataset.tool as Tool);
    b.hidden = view === 'library' && !has;
    b.dataset.owned = String(has);
    b.querySelector('b')!.textContent = has ? '✓' : '↗';
    b.querySelector('small')!.textContent =
      (b.dataset.tool === 'grid' ? 'Layout' : 'Motion') +
      (has ? ' · Owned' : '');
    if (!b.hidden && view !== 'settings') visibleCards.push(b);
  });

  if (animate) {
    if (reduced.matches) {
      gsap.fromTo(
        viewPanel,
        { opacity: 0.7 },
        { opacity: 1, duration: 0.12, overwrite: 'auto' },
      );
    } else {
      gsap.fromTo(
        viewPanel,
        { opacity: 0, y: 6, scale: 0.99 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.2,
          ease: EASE.out,
          overwrite: 'auto',
          clearProps: 'transform',
        },
      );
      if (visibleCards.length && view === 'library') {
        gsap.fromTo(
          visibleCards,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.22,
            stagger: 0.04,
            ease: EASE.out,
            overwrite: 'auto',
            clearProps: 'transform',
          },
        );
      }
    }
  }
}

function settlePurchaseEffects(announce = true) {
  if (purchaseTimeline) {
    purchaseTimeline.kill();
    purchaseTimeline = null;
  }
  if (announce && pendingPurchaseAnnouncement) {
    const runAnnouncement = pendingPurchaseAnnouncement;
    pendingPurchaseAnnouncement = null;
    runAnnouncement();
  } else if (!announce) {
    pendingPurchaseAnnouncement = null;
  }
  gsap.killTweensOf([
    detailArt,
    detailImg,
    seal,
    checkPath,
    actionLabel,
    countBadge,
  ]);
  gsap.set(countBadge, { clearProps: 'transform' });
  purchasing = false;
  action.disabled = false;
}

function populateDetails() {
  settlePurchaseEffects();
  const product = products[tool];
  const has = owned.has(tool);
  dialog.dataset.ready = String(has);
  detailImg.src = product.art;
  element('pm-detail-name').textContent = product.name;
  element('pm-description').textContent = product.description;
  element('pm-status').textContent = has
    ? '✓ OWNED · READY TO USE'
    : 'PRODUCT PREVIEW';
  actionLabel.textContent = has ? 'Launch demo →' : 'Simulate purchase';
  element('pm-note').textContent = has
    ? 'Available in your library on this browser.'
    : 'Demo purchase only. No payment required.';

  gsap.set(detailArt, { backgroundColor: has ? '#d8edc4' : '#d9cbff' });
  gsap.set(detailImg, { y: 0, rotation: has ? -3 : -6 });
  gsap.set(seal, { opacity: has ? 1 : 0, scale: has ? 1 : 0.88 });
  gsap.set(checkPath, { drawSVG: has ? '0% 100%' : '0% 0%' });
  gsap.set(actionLabel, { opacity: 1, filter: 'blur(0px)' });
}

dialog.addEventListener('close', () => {
  const wasPurchasing = purchasing || purchaseTimeline !== null;
  settlePurchaseEffects();
  if (wasPurchasing) {
    showView(view, false);
  }
});

reduced.addEventListener('change', () => {
  const wasPurchasing = purchasing || purchaseTimeline !== null;
  settlePurchaseEffects();
  if (wasPurchasing) {
    showView(view, false);
  }
  if (dialog.open) {
    populateDetails();
  }
});

root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) => {
  b.onclick = () => {
    launchOrigin = b;
    tool = b.dataset.tool as Tool;
    populateDetails();
    dialog.showModal();
  };
});

root
  .querySelectorAll<HTMLButtonElement>('button[data-view]')
  .forEach((b) => (b.onclick = () => showView(b.dataset.view as View)));

function runPurchaseTransition() {
  if (purchasing) return;
  settlePurchaseEffects();
  const purchasedTool = tool;
  purchasing = true;
  action.disabled = true;

  owned.add(purchasedTool);
  save();

  const announcePurchase = () => {
    pendingPurchaseAnnouncement = null;
    element('pm-message').textContent =
      products[purchasedTool].name + ' added to your library.';
  };
  pendingPurchaseAnnouncement = announcePurchase;

  const finishState = () => {
    showView(view, false);
    if (dialog.open && tool === purchasedTool) {
      dialog.dataset.ready = 'true';
      element('pm-status').textContent = '✓ OWNED · READY TO USE';
      element('pm-note').textContent =
        'Available in your library on this browser.';
    }
    announcePurchase();
    action.disabled = false;
    purchasing = false;
  };

  if (reduced.matches) {
    populateDetails();
    finishState();
    return;
  }

  const tl = gsap.timeline({
    onComplete: () => {
      if (purchaseTimeline === tl) {
        purchaseTimeline = null;
      }
      action.disabled = false;
      purchasing = false;
    },
  });
  purchaseTimeline = tl;

  // 1. Brief tactile confirm beat
  tl.to(actionLabel, {
    opacity: 0.45,
    filter: 'blur(2px)',
    duration: 0.12,
    ease: 'power2.in',
    onComplete: () => {
      if (dialog.open && tool === purchasedTool) {
        actionLabel.textContent = 'Confirming…';
      }
    },
  });

  // 2. Ownership surface shift + crisp artwork settle
  tl.to(
    detailArt,
    {
      backgroundColor: '#d8edc4',
      duration: 0.34,
      ease: 'power2.out',
    },
    '+=0.04',
  )
    .to(
      detailImg,
      {
        y: -7,
        rotation: -2,
        duration: 0.18,
        ease: EASE.out,
      },
      '<',
    )
    .to(detailImg, {
      y: 0,
      rotation: -3,
      duration: 0.24,
      ease: EASE.snap,
    })
    // 3. Seal appears from scale 0.88 + DrawSVG checkmark stroke
    .to(
      seal,
      {
        opacity: 1,
        scale: 1,
        duration: 0.22,
        ease: EASE.snap,
      },
      '-=0.22',
    )
    .fromTo(
      checkPath,
      { drawSVG: '0% 0%' },
      {
        drawSVG: '0% 100%',
        duration: 0.28,
        ease: 'power3.out',
      },
      '-=0.14',
    )
    // 4. Sync library state + Library count badge micro-pop
    .add(() => {
      showView(view, false);
      if (dialog.open && tool === purchasedTool) {
        dialog.dataset.ready = 'true';
        element('pm-status').textContent = '✓ OWNED · READY TO USE';
        element('pm-note').textContent =
          'Available in your library on this browser.';
      }
      announcePurchase();
      gsap.fromTo(
        countBadge,
        { scale: 1 },
        {
          scale: 1.24,
          duration: 0.14,
          yoyo: true,
          repeat: 1,
          ease: EASE.out,
        },
      );
    }, '-=0.12')
    // 5. Morph CTA into Launch demo with blur bridge
    .add(() => {
      if (dialog.open && tool === purchasedTool) {
        actionLabel.textContent = 'Launch demo →';
      }
    })
    .to(actionLabel, {
      opacity: 1,
      filter: 'blur(0px)',
      duration: 0.18,
      ease: EASE.out,
    });
}

action.onclick = () => {
  if (owned.has(tool)) {
    launch();
    return;
  }
  runPurchaseTransition();
};

// Live composition engine
const composition = root.querySelector<SVGSVGElement>('#composition')!;
const pieces = Array.from(composition.querySelectorAll<SVGGElement>('.piece'));
const names = ['Phase', 'Index', 'Relay', 'Fold', 'Echo', 'Field'];

function makeState(initialValue: number) {
  return {
    value: initialValue,
    gap: 12,
    selected: 0,
    order: [0, 1, 2, 3, 4, 5],
    phase: 0,
  };
}

const states = { grid: makeState(3), echo: makeState(56) };
const valueInput = element<HTMLInputElement>('pm-value');
const gapInput = element<HTMLInputElement>('pm-gap');
const layerSelect = element<HTMLSelectElement>('pm-layer');
const playBtn = element<HTMLButtonElement>('pm-play');
const homeEl = element('pm-home');
const demoEl = element('pm-demo');
const demoHead = root.querySelector<HTMLElement>('.pm-demohead')!;
const inspectorEl = root.querySelector<HTMLElement>('.pm-inspector')!;
const inspectorIcon = element<HTMLImageElement>('pm-inspector-icon');

let raf = 0;
let last = 0;
let draggingIndex: number | null = null;
let hoveredTarget: SVGGElement | null = null;

function render(animateLayout = false) {
  const s = states[active];
  const cols = active === 'grid' ? s.value : 3;
  const rows = Math.ceil(6 / cols);
  const size =
    active === 'grid'
      ? Math.min(
          156,
          (544 - (cols - 1) * s.gap) / cols,
          (340 - (rows - 1) * s.gap) / rows,
        )
      : 125;

  const shouldTween = animateLayout && !reduced.matches && !raf;

  for (const [i, piece] of pieces.entries()) {
    const pos = s.order.indexOf(i);
    const col = pos % cols;
    const row = Math.floor(pos / cols);
    const phase = s.phase + pos * 0.65;
    const drift = Math.sin(phase) - Math.sin(pos * 0.65);
    const x =
      active === 'grid'
        ? (600 - cols * size - (cols - 1) * s.gap) / 2 +
          col * (size + s.gap) +
          drift * 6
        : 300 - size / 2 + (pos - 2.5) * (30 + s.gap) + drift * 10;
    const y =
      active === 'grid'
        ? (388 - rows * size - (rows - 1) * s.gap) / 2 + row * (size + s.gap)
        : 194 - size / 2 + Math.sin(phase) * s.value;
    const baseScale = size / 128;
    const targetScale = draggingIndex === i ? baseScale * 1.05 : baseScale;

    if (shouldTween) {
      gsap.to(piece, {
        x,
        y,
        scale: targetScale,
        duration: 0.24,
        ease: EASE.out,
        overwrite: 'auto',
      });
    } else {
      gsap.set(piece, { x, y, scale: targetScale });
    }

    piece.classList.toggle('selected', demo && i === s.selected);
  }

  element('pm-read').textContent = String(s.value);
  element('pm-gap-read').textContent = s.gap + ' px';
  layerSelect.value = String(s.selected);
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  last = 0;
  playBtn.textContent = 'Play motion ▸';
  playBtn.setAttribute('aria-pressed', 'false');
}

function tick(time: number) {
  if (last) states[active].phase += Math.min(time - last, 100) * 0.002;
  last = time;
  render(false);
  raf = requestAnimationFrame(tick);
}

playBtn.onclick = () => {
  if (raf) {
    stop();
    return;
  }
  playBtn.textContent = 'Pause motion Ⅱ';
  playBtn.setAttribute('aria-pressed', 'true');
  raf = requestAnimationFrame(tick);
};

// Discrete column steps in LazyGrid animate smoothly; continuous amplitude/spacing scrubs stay 1:1 immediate
valueInput.oninput = () => {
  states[active].value = Number(valueInput.value);
  render(active === 'grid');
};

gapInput.oninput = () => {
  states[active].gap = Number(gapInput.value);
  render(false);
};

layerSelect.onchange = () => {
  states[active].selected = Number(layerSelect.value);
  render(false);
};

pieces.forEach((p, i) =>
  p.addEventListener('click', () => {
    if (demo) {
      states[active].selected = i;
      render(false);
    }
  }),
);

function moveLayer(j: number) {
  const s = states[active];
  const i = s.order.indexOf(s.selected);
  [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
  render(true);
  element('pm-message').textContent =
    names[s.selected] + ' moved to position ' + (j + 1) + '.';
}

element('pm-swap').onclick = () => {
  const s = states[active];
  moveLayer((s.order.indexOf(s.selected) + 1) % pieces.length);
};

function clearDropTarget() {
  if (hoveredTarget) {
    hoveredTarget.classList.remove('is-drop-target');
    hoveredTarget = null;
  }
}

composition.addEventListener('pointerdown', (event) => {
  const piece = (event.target as Element).closest<SVGGElement>('[data-piece]');
  if (!demo || !piece || !event.isPrimary || event.button !== 0) return;
  const idx = Number(piece.dataset.piece);
  states[active].selected = idx;
  draggingIndex = idx;
  composition.setPointerCapture(event.pointerId);
  render(true);
});

composition.addEventListener('pointermove', (event) => {
  if (
    !demo ||
    draggingIndex === null ||
    !composition.hasPointerCapture(event.pointerId)
  ) {
    return;
  }
  const target = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<SVGGElement>('[data-piece]');
  clearDropTarget();
  if (target && Number(target.dataset.piece) !== draggingIndex) {
    hoveredTarget = target;
    hoveredTarget.classList.add('is-drop-target');
  }
});

composition.addEventListener('pointerup', (event) => {
  if (!demo || !composition.hasPointerCapture(event.pointerId)) return;
  const target = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<SVGGElement>('[data-piece]');
  const fromIdx = draggingIndex;
  draggingIndex = null;
  clearDropTarget();
  composition.releasePointerCapture(event.pointerId);
  if (target && fromIdx !== null && target !== pieces[fromIdx]) {
    moveLayer(states[active].order.indexOf(Number(target.dataset.piece)));
  } else {
    render(true);
  }
});

composition.addEventListener('pointercancel', () => {
  draggingIndex = null;
  clearDropTarget();
  render(true);
});

function launch() {
  const state = Flip.getState(composition);
  dialog.close();
  demo = true;
  active = tool;
  root.dataset.view = 'demo';

  homeEl.hidden = true;
  demoEl.hidden = false;
  element('pm-screen').append(composition);

  inspectorIcon.src = products[active].art;
  element('pm-plugin').textContent = products[active].name;
  element('pm-demo-name').textContent =
    products[active].name + ' / Interactive demo';
  element('pm-param').textContent =
    active === 'grid' ? 'Columns' : 'Wave amplitude';
  element('pm-help').textContent =
    'Select a layer or drag it onto another to swap positions.';
  valueInput.min = active === 'grid' ? '1' : '0';
  valueInput.max = active === 'grid' ? '6' : '98';
  valueInput.value = String(states[active].value);
  gapInput.value = String(states[active].gap);
  render(false);

  if (reduced.matches) {
    gsap.fromTo(demoEl, { opacity: 0.7 }, { opacity: 1, duration: 0.12 });
  } else {
    Flip.from(state, {
      duration: 0.44,
      ease: EASE.inOut,
      scale: true,
      overwrite: 'auto',
      onComplete: () => {
        gsap.set(composition, { clearProps: 'transform' });
      },
    });
    gsap.fromTo(
      demoHead,
      { opacity: 0, y: -8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.22,
        ease: EASE.out,
        clearProps: 'transform',
      },
    );
    gsap.fromTo(
      inspectorEl,
      { opacity: 0, x: 16 },
      {
        opacity: 1,
        x: 0,
        duration: 0.26,
        delay: 0.1,
        ease: EASE.out,
        clearProps: 'transform',
      },
    );
  }

  element('pm-exit').focus({ preventScroll: true });
}

element('pm-exit').onclick = () => {
  const state = Flip.getState(composition);
  stop();
  demo = false;
  demoEl.hidden = true;
  homeEl.hidden = false;
  showView(view, false);
  element('pm-poster').append(composition);
  render(false);

  if (reduced.matches) {
    gsap.fromTo(homeEl, { opacity: 0.7 }, { opacity: 1, duration: 0.12 });
  } else {
    Flip.from(state, {
      duration: 0.38,
      ease: EASE.inOut,
      scale: true,
      overwrite: 'auto',
      onComplete: () => {
        gsap.set(composition, { clearProps: 'transform' });
      },
    });
    gsap.fromTo(
      homeEl,
      { opacity: 0.35, scale: 0.99 },
      {
        opacity: 1,
        scale: 1,
        duration: 0.22,
        ease: EASE.out,
        clearProps: 'transform',
      },
    );
  }

  launchOrigin?.focus({ preventScroll: true });
};

// Cross-section integration: PluginEcosystemGallery can highlight a tool in the Product Manager
window.addEventListener('lazyfx:select-tool', (event) => {
  const detail = (event as CustomEvent<{ tool?: Tool }>).detail;
  const targetTool = detail?.tool;
  if (!targetTool || !(targetTool in products)) return;

  if (demo) {
    stop();
    demo = false;
    demoEl.hidden = true;
    homeEl.hidden = false;
    element('pm-poster').append(composition);
  }

  active = targetTool;
  tool = targetTool;
  showView('browse', false);
  render(true);

  const card = root.querySelector<HTMLElement>(`.pm-card[data-tool="${targetTool}"]`);
  if (card) {
    cards.forEach((c) => c.classList.remove('is-highlighted'));
    card.classList.add('is-highlighted');
    window.setTimeout(() => card.classList.remove('is-highlighted'), 1600);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});

new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) stop();
}).observe(root);

showView('browse', false);
render(false);
