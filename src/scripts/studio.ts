import { FOOTER_CONTENT } from '../data/storefront';
import {
  EASE,
  Flip,
  ScrollToPlugin,
  ScrollTrigger,
  SplitText,
  gsap,
  initGsap,
} from './gsapConfig';
import { bindSfxControls, playSfx } from './sfx';

initGsap();
bindSfxControls();

function byId<T extends HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error('Missing studio control: ' + id);
  return el as T;
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const desktopNav = matchMedia('(min-width:1051px)');

// 1. Source study horizontal rail controls
const rail = document.querySelector<HTMLElement>('.study-rail');
const prev = document.getElementById('previous') as HTMLButtonElement | null;
const next = document.getElementById('next') as HTMLButtonElement | null;

if (rail && prev && next) {
  const railState = () => {
    prev.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  };
  for (const [button, dir] of [
    [prev, -1],
    [next, 1],
  ] as const) {
    button.onclick = () => {
      const step =
        rail.children[1].getBoundingClientRect().left -
        rail.children[0].getBoundingClientRect().left;
      rail.scrollBy({
        left: dir * step,
        behavior: reduce.matches ? 'instant' : 'smooth',
      });
    };
  }
  rail.addEventListener('scroll', railState, { passive: true });
  new ResizeObserver(railState).observe(rail);
  railState();
}

// 2. Native dialogs & newsletter preview
function openDialog(dialog: HTMLDialogElement) {
  const wasOpen = dialog.open;
  dialog.showModal();
  if (!wasOpen && dialog.open) {
    playSfx('whooshIn');
  }
}

document.querySelectorAll<HTMLElement>('[data-dialog]').forEach((btn) => {
  btn.onclick = () => {
    btn.closest('dialog')?.close();
    openDialog(byId<HTMLDialogElement>(btn.dataset.dialog!));
  };
});

byId<HTMLFormElement>('signup').onsubmit = (e) => {
  e.preventDefault();
  byId<HTMLInputElement>('email').value = '';
  byId('signup-note').textContent = FOOTER_CONTENT.signupCompleteNote;
};

// 3. Desktop Product Mega Menu (CSS transitions + keyboard accessibility)
const mast = byId('mast');
const mastBackdrop = byId('mast-backdrop');
const productTrigger = byId<HTMLButtonElement>('product-trigger');
const productMenu = byId('product-menu');

let navDownAnchorY = Math.max(0, window.scrollY);

function showProductMenu(open: boolean, fromGesture = false) {
  const wasExpanded = productTrigger.getAttribute('aria-expanded') === 'true';
  const visible =
    open && desktopNav.matches && !mast.classList.contains('is-minimized');
  productTrigger.setAttribute('aria-expanded', String(visible));
  productMenu.inert = !visible;
  mast.classList.toggle('expanded', visible);
  mastBackdrop.classList.toggle('is-open', visible);
  if (!visible) {
    navDownAnchorY = Math.max(0, window.scrollY);
  }
  if (fromGesture && visible !== wasExpanded) {
    playSfx(visible ? 'tickOpen' : 'tickClose');
  }
}

mastBackdrop.addEventListener('click', () => showProductMenu(false, true));
productTrigger.addEventListener('pointerenter', (e) => {
  if (e.pointerType === 'mouse') showProductMenu(true);
});
productTrigger.addEventListener('click', (e) =>
  showProductMenu(e.detail > 0 || productMenu.inert, true),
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
productMenu.addEventListener('click', () => showProductMenu(false, true));
document.addEventListener('pointerdown', (e) => {
  if (!mast.contains(e.target as Node)) showProductMenu(false, true);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !productMenu.inert) {
    showProductMenu(false, true);
    productTrigger.focus();
  }
});
desktopNav.addEventListener('change', () => showProductMenu(false));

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

// 4. Layered Curtain Reveal Side Menu (GSAP Timeline + natural reverse)
const navTrigger = byId<HTMLButtonElement>('nav-trigger');
const curtainMenu = byId<HTMLElement>('navigation');
const curtainBackdrop = curtainMenu.querySelector<HTMLElement>('.curtain-backdrop')!;
const curtainLayer1 = curtainMenu.querySelector<HTMLElement>('.curtain-layer--1')!;
const curtainLayer2 = curtainMenu.querySelector<HTMLElement>('.curtain-layer--2')!;
const curtainPanel = curtainMenu.querySelector<HTMLElement>('.curtain-panel')!;
const curtainTop = curtainMenu.querySelector<HTMLElement>('.curtain-top')!;
const curtainItems = Array.from(
  curtainMenu.querySelectorAll<HTMLElement>('.curtain-item'),
);
const curtainFoot = curtainMenu.querySelector<HTMLElement>('.curtain-foot')!;
const curtainCloseBtn = curtainMenu.querySelector<HTMLButtonElement>('.curtain-close')!;

let menuOpen = false;
let menuClosing = false;
let pendingAfterClose: (() => void) | null = null;
let curtainTl: gsap.core.Timeline | null = null;

function finalizeMenuClose() {
  menuOpen = false;
  menuClosing = false;
  curtainMenu.hidden = true;
  document.documentElement.style.overflow = '';
  navTrigger.setAttribute('aria-expanded', 'false');
  const nextAction = pendingAfterClose;
  pendingAfterClose = null;
  if (nextAction) {
    nextAction();
  } else {
    navTrigger.focus({ preventScroll: true });
  }
}

function buildCurtainTimeline() {
  curtainTl?.kill();
  const tl = gsap.timeline({
    paused: true,
    onReverseComplete: finalizeMenuClose,
  });

  if (reduce.matches) {
    gsap.set([curtainLayer1, curtainLayer2], { xPercent: 102 });
    gsap.set(curtainPanel, { xPercent: 0 });
    gsap.set([curtainTop, curtainItems, curtainFoot], {
      opacity: 1,
      x: 0,
      y: 0,
    });
    tl.fromTo(
      [curtainBackdrop, curtainPanel],
      { opacity: 0 },
      { opacity: 1, duration: 0.16, ease: 'power1.out' },
    );
  } else {
    gsap.set([curtainBackdrop], { opacity: 0 });
    gsap.set([curtainLayer1, curtainLayer2, curtainPanel], {
      xPercent: 102,
      opacity: 1,
    });

    tl.to(
      curtainBackdrop,
      { opacity: 1, duration: 0.34, ease: 'power2.out' },
      0,
    )
      .to(
        curtainLayer1,
        { xPercent: 0, duration: 0.44, ease: EASE.drawer },
        0,
      )
      .to(
        curtainLayer2,
        { xPercent: 0, duration: 0.46, ease: EASE.drawer },
        0.055,
      )
      .to(
        curtainPanel,
        { xPercent: 0, duration: 0.48, ease: EASE.drawer },
        0.11,
      )
      .fromTo(
        curtainTop,
        { opacity: 0, y: -10 },
        { opacity: 1, y: 0, duration: 0.24, ease: EASE.out },
        0.28,
      )
      .fromTo(
        curtainItems,
        { opacity: 0, x: 26 },
        {
          opacity: 1,
          x: 0,
          duration: 0.3,
          stagger: 0.036,
          ease: EASE.out,
        },
        0.28,
      )
      .fromTo(
        curtainFoot,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.26, ease: EASE.out },
        0.44,
      );
  }

  curtainTl = tl;
  return tl;
}

function openCurtainMenu() {
  if (menuOpen) return;
  showProductMenu(false);
  menuOpen = true;
  menuClosing = false;
  pendingAfterClose = null;
  curtainMenu.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  navTrigger.setAttribute('aria-expanded', 'true');
  playSfx('menu');
  const tl = curtainTl ?? buildCurtainTimeline();
  tl.timeScale(1).play(0);
  window.setTimeout(() => {
    curtainCloseBtn.focus({ preventScroll: true });
  }, 60);
}

function closeCurtainMenu(afterClose?: () => void, fromGesture = true) {
  if (!menuOpen) {
    afterClose?.();
    return;
  }
  if (fromGesture && !menuClosing) {
    playSfx('menuClose');
  }
  menuClosing = true;
  pendingAfterClose = afterClose ?? null;
  if (!curtainTl) {
    finalizeMenuClose();
    return;
  }
  curtainTl.timeScale(1.22).reverse();
}

navTrigger.addEventListener('click', (event) => {
  if (desktopNav.matches) {
    if (desktopNavState === 'minimized') {
      navDownAnchorY = Math.max(0, window.scrollY);
      navLastDir = 'none';
      syncDesktopNav('sticky', event.detail === 0);
      playSfx('menu');
    }
    return;
  }
  if (menuOpen && !menuClosing) closeCurtainMenu();
  else if (!menuOpen) openCurtainMenu();
});

curtainMenu
  .querySelectorAll<HTMLElement>('[data-curtain-close]')
  .forEach((el) => el.addEventListener('click', () => closeCurtainMenu()));

curtainMenu
  .querySelectorAll<HTMLAnchorElement>('a[href^="#"]')
  .forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href')?.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      event.preventDefault();
      closeCurtainMenu(() => {
        if (reduce.matches) {
          target.scrollIntoView({ behavior: 'instant', block: 'start' });
        } else {
          gsap.to(window, {
            duration: 0.7,
            ease: EASE.inOut,
            scrollTo: { y: target, offsetY: 72 },
          });
        }
      });
    });
  });

curtainMenu
  .querySelectorAll<HTMLButtonElement>('[data-curtain-dialog]')
  .forEach((btn) => {
    btn.addEventListener('click', () => {
      const dialogId = btn.dataset.curtainDialog!;
      closeCurtainMenu(() => {
        openDialog(byId<HTMLDialogElement>(dialogId));
      });
    });
  });

document.addEventListener('keydown', (e) => {
  if (!menuOpen) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeCurtainMenu();
    return;
  }
  if (e.key === 'Tab') {
    const focusables = Array.from(
      curtainPanel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

reduce.addEventListener('change', () => {
  if (!menuOpen) buildCurtainTimeline();
});

// 5. Desktop 3-State Navbar & Mobile Sticky State Machine (Top / Minimized / Floating Sticky Pill)
const mastLogo = mast.querySelector<HTMLElement>('.mast-logo')!;
const mastLinksNav = mast.querySelector<HTMLElement>('.mast-links')!;
const mastHelp = mast.querySelector<HTMLElement>('.mast-help')!;
const mastBurgerWrap = mast.querySelector<HTMLElement>('.mast-burger-wrap')!;

type DesktopNavState = 'top' | 'minimized' | 'sticky';
let desktopNavState: DesktopNavState = 'top';
let wasSticky = false;
let navLastY = Math.max(0, window.scrollY);
let navLastDir: 'none' | 'down' | 'up' = 'none';
let navUpAnchorY = navLastY;

function syncMobileNav(scrolled: boolean) {
  desktopNavState = 'top';
  wasSticky = false;
  mast.classList.toggle('is-sticky', scrolled);
  mast.classList.toggle('is-minimized', scrolled);
  mast.classList.remove('show-bg', 'was-sticky');
  mastLogo.inert = false;
  mastLinksNav.inert = false;
  mastHelp.inert = false;
  mastBurgerWrap.inert = false;
}

function syncDesktopNav(nextState: DesktopNavState, focusNav = false) {
  if (!desktopNav.matches) return;

  desktopNavState = nextState;
  if (nextState === 'sticky') {
    wasSticky = true;
  } else if (nextState === 'top') {
    wasSticky = false;
  }

  const isSticky = nextState !== 'top';
  const isMinimized = nextState === 'minimized';
  const showBg = nextState === 'sticky';

  if (isMinimized && !productMenu.inert) showProductMenu(false);

  mast.classList.toggle('is-sticky', isSticky);
  mast.classList.toggle('is-minimized', isMinimized);
  mast.classList.toggle('show-bg', showBg);
  mast.classList.toggle('was-sticky', wasSticky);

  mastLogo.inert = isMinimized;
  mastLinksNav.inert = isMinimized;
  mastHelp.inert = isMinimized;
  mastBurgerWrap.inert = !isMinimized;

  if (focusNav && !isMinimized) {
    productTrigger.focus({ preventScroll: true });
  }
}

function handleNavScroll() {
  const y = Math.max(0, window.scrollY);
  if (!desktopNav.matches) {
    syncMobileNav(y > 150);
    navLastY = y;
    return;
  }

  if (y <= 150) {
    navLastDir = 'none';
    navDownAnchorY = y;
    navUpAnchorY = y;
    if (desktopNavState !== 'top') {
      syncDesktopNav('top');
    }
    navLastY = y;
    return;
  }

  const delta = y - navLastY;
  if (delta > 0) {
    if (navLastDir !== 'down') {
      navLastDir = 'down';
      navDownAnchorY = navLastY;
    }
    if (desktopNavState === 'top') {
      syncDesktopNav('minimized');
    } else if (
      desktopNavState === 'sticky' &&
      productMenu.inert &&
      y - navDownAnchorY >= 10
    ) {
      syncDesktopNav('minimized');
    }
  } else if (delta < 0) {
    if (navLastDir !== 'up') {
      navLastDir = 'up';
      navUpAnchorY = navLastY;
    }
    if (desktopNavState === 'minimized' && navUpAnchorY - y >= 6) {
      syncDesktopNav('sticky');
    }
  } else if (desktopNavState === 'top') {
    syncDesktopNav('minimized');
  }

  navLastY = y;
}

if (desktopNav.matches) {
  syncDesktopNav(window.scrollY > 150 ? 'minimized' : 'top');
} else {
  syncMobileNav(window.scrollY > 150);
}

desktopNav.addEventListener('change', () => {
  navLastDir = 'none';
  navDownAnchorY = Math.max(0, window.scrollY);
  navUpAnchorY = navDownAnchorY;
  if (desktopNav.matches) {
    if (menuOpen) closeCurtainMenu(undefined, false);
    syncDesktopNav(window.scrollY > 150 ? 'minimized' : 'top');
  } else {
    syncMobileNav(window.scrollY > 150);
  }
});

window.addEventListener('scroll', handleNavScroll, { passive: true });

// 6. Smooth anchor jump to Product Manager (#workspace)
for (const link of document.querySelectorAll<HTMLAnchorElement>(
  'a[href="#workspace"]',
)) {
  if (link.closest('#navigation')) continue;
  link.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const target = document.getElementById('workspace');
    if (!target) return;
    event.preventDefault();
    const launchTool = link.dataset.launchPlugin;
    if (launchTool) {
      window.dispatchEvent(
        new CustomEvent('lazyfx:select-tool', {
          detail: { tool: launchTool },
        }),
      );
    }
    const focusManager = () => {
      const destination = launchTool
        ? document.querySelector<HTMLElement>(
            `#workspace .pm-card[data-tool="${launchTool}"]:not([hidden])`,
          )
        : null;
      const focusTarget =
        destination ??
        document.querySelector<HTMLButtonElement>(
          '#pm-demo:not([hidden]) #pm-exit',
        ) ??
        document.querySelector<HTMLButtonElement>(
          '.pm-bar [aria-pressed="true"]',
        );
      if (!focusTarget) return;
      const rect = focusTarget.getBoundingClientRect();
      const outOfView = rect.top < 72 || rect.bottom > window.innerHeight;
      focusTarget.focus({ preventScroll: !outOfView });
    };
    if (reduce.matches) {
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      focusManager();
    } else {
      gsap.killTweensOf(window);
      gsap.to(window, {
        duration: 0.7,
        ease: EASE.inOut,
        scrollTo: { y: target, offsetY: 72 },
        onComplete: focusManager,
      });
    }
  });
}

// 7. Hero Headline Animation, Infinite Plugin Marquee, & Scroll-Reading Statement
const heroHeading = document.querySelector<HTMLElement>('.hero h1');
const heroSection = heroHeading?.closest<HTMLElement>('.hero') ?? null;
const heroChip = document.querySelector<HTMLElement>('.hero .chip');
const heroPrimary = document.querySelector<HTMLElement>('.hero .primary');
const introHeading = document.querySelector<HTMLElement>('.intro h2');
const studyMarks = document.querySelector<HTMLElement>('.study-marks');
const marksTrack = document.querySelector<HTMLElement>('.marks-track');

// 7a. Hero kinetic typography intro (docs/SPEC.md, "Hero headline kinetic
// typography intro"). Letters fly in through a mix of OFL display faces, take
// turns with plugin emblems, LazyFX characters and vector marks, then resolve
// into the resting Studio Display headline. Every letter stays readable.
// The CSS spring (presentation.css, hk-spring) reaches the bottom of its
// squeeze at 350 ms; the burst starts there when the assets are ready, or
// when they become ready, up to 1.5 s after navigation.
const HERO_SQUEEZE_MS = 350;
const HERO_BURST_DEADLINE_MS = 1500;
const HERO_GLYPHS = 'LesrpitonMm.';
let heroIntroPlayed = false;

// Face ids match the [data-face] rules in presentation.css.
const HERO_FONTS = [
  'LazyFX Hero Wet Paint',
  'LazyFX Hero Inline',
  'LazyFX Hero Crisis',
  'LazyFX Hero Rampart',
  'LazyFX Hero Shrikhand',
  'LazyFX Hero Bagel',
  'LazyFX Hero Dela',
];
const HERO_FACES = [
  'wet',
  'inline',
  'crisis',
  'rampart',
  'shrikhand',
  'bagel',
  'dela',
  'melt',
];
// A face that must be squeezed below this to fit its slot is swapped for a
// roomier one, so no letter is compressed past recognition.
const HERO_MIN_FIT = 0.7;
const HERO_ROOMY_FACES = ['bagel', 'shrikhand', 'wet', 'rampart', 'dela'];
// Glyphs a face draws too loosely to read in place (the inline period).
const HERO_FACE_SKIP: Record<string, string> = { inline: '.' };
// Three coordinated waves, three steps each, rolling left to right.
const HERO_WAVES = [
  ['wet', 'bagel', 'shrikhand'],
  ['inline', 'rampart', 'crisis'],
  ['dela', 'melt', 'bagel'],
];

type HeroWhen = number | 'resolve';
type HeroSub =
  | {
      kind: 'character';
      word: number;
      char: number;
      letter: string;
      src: string;
      box: 'cap' | 'stem' | 'desc';
      ready: boolean;
      at: number;
      until: HeroWhen;
      lean?: boolean;
    }
  | {
      kind: 'emblem';
      word: number;
      char: number;
      letter: string;
      src: string;
      at: number;
      until: HeroWhen;
    }
  | {
      kind: 'mark';
      mark: 'spark' | 'starburst';
      word: number;
      char: number;
      letter: string;
      at: number;
      until: number;
    }
  | {
      kind: 'wordmark';
      mark: 'streaks' | 'squiggle';
      word: number;
      at: number;
      until: number;
    };

// Substitution map. Words: 0 "Less", 1 "repetition.", 2 "More", 3 "motion.".
// Times are seconds on the intro timeline, which starts with the burst
// (0.35 s into the spring when the assets are ready in time).
// Substitutions in the same word take turns.
// Characters stay off (`ready: false`) until their art is approved: an off
// character is never requested. To switch one on, add its file to
// public/studio/hero/ (for example char-L.webp) and set `ready: true` on its
// row. A switched-on character whose file then fails to load is skipped.
const HERO_SUBS: HeroSub[] = [
  { kind: 'character', word: 0, char: 0, letter: 'L', src: '/studio/hero/char-L.webp', ready: false, box: 'cap', at: 0.08, until: 'resolve', lean: true },
  { kind: 'wordmark', mark: 'streaks', word: 2, at: 0.02, until: 0.3 },
  { kind: 'character', word: 1, char: 2, letter: 'p', src: '/studio/hero/char-p.webp', ready: false, box: 'desc', at: 0.32, until: 0.6 },
  { kind: 'character', word: 2, char: 0, letter: 'M', src: '/studio/hero/char-M.webp', ready: false, box: 'cap', at: 0.32, until: 0.6 },
  { kind: 'emblem', word: 3, char: 1, letter: 'o', src: '/studio/plugins/lazygrid.svg', at: 0.32, until: 0.6 },
  { kind: 'mark', mark: 'spark', word: 1, char: 5, letter: 'i', at: 0.74, until: 1.0 },
  { kind: 'emblem', word: 2, char: 1, letter: 'o', src: '/studio/plugins/lazysnap.svg', at: 0.76, until: 'resolve' },
  { kind: 'character', word: 3, char: 3, letter: 'i', src: '/studio/hero/char-i.webp', ready: false, box: 'stem', at: 0.76, until: 'resolve' },
  { kind: 'mark', mark: 'starburst', word: 1, char: 8, letter: 'o', at: 0.88, until: 1.16 },
  { kind: 'wordmark', mark: 'squiggle', word: 3, at: 1.4, until: 1.98 },
];
// Letters that swing around the vertical axis during the typeface waves.
const HERO_FLIPS = [
  { word: 1, char: 7, at: 0.42 },
  { word: 3, char: 5, at: 0.6 },
  { word: 1, char: 4, at: 0.9 },
  { word: 3, char: 4, at: 1.02 },
];

const HERO_MARK_SVG = {
  spark:
    '<svg viewBox="-50 -50 100 100"><path d="M0-48C5-14 14-5 48 0C14 5 5 14 0 48C-5 14-14 5-48 0C-14-5-5-14 0-48Z" fill="#783fed"/></svg>',
  starburst:
    '<svg viewBox="-50 -50 100 100">' +
    Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      const p = (r: number) =>
        `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
      return `<path d="M${p(34)}L${p(46)}" stroke="#00afff" stroke-width="5" stroke-linecap="round"/>`;
    }).join('') +
    '</svg>',
  squiggle:
    '<svg viewBox="0 0 200 24" preserveAspectRatio="none"><path d="M4 14C20 2 32 2 44 12S68 24 84 12 112 0 124 12 152 24 164 12 188 2 196 10" fill="none" stroke="#783fed" stroke-width="7" stroke-linecap="round"/></svg>',
};

type HeroSlot = {
  el: HTMLElement;
  glyph: HTMLElement;
  line: number;
  col: number;
  resolveAt: number;
  fits: Record<string, number>;
};

// Deterministic scatter, so a re-split rebuilds the same intro.
function heroRand(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function heroLayer(tag: string, className: string, parent: HTMLElement) {
  const el = document.createElement(tag);
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  parent.appendChild(el);
  return el;
}

function heroBaseline(host: HTMLElement) {
  const probe = heroLayer('span', 'hk-probe', host);
  const top = probe.offsetTop;
  probe.remove();
  return top;
}

// Resolves with the character files that loaded, or null when a font or
// emblem fails.
async function loadHeroIntroAssets(): Promise<Set<string> | null> {
  const decode = (src: string) => {
    const img = new Image();
    img.src = src;
    return img.decode().then(
      () => true,
      () => false,
    );
  };
  const fonts = HERO_FONTS.map((family) =>
    document.fonts.load(`1em "${family}"`, HERO_GLYPHS).then((faces) => {
      if (!faces.length) throw new Error('Hero intro font unavailable');
    }),
  );
  const emblems = HERO_SUBS.flatMap((sub) =>
    sub.kind === 'emblem'
      ? [
          decode(sub.src).then((ok) => {
            if (!ok) throw new Error('Hero intro emblem unavailable');
          }),
        ]
      : [],
  );
  const characters = HERO_SUBS.flatMap((sub) =>
    sub.kind === 'character' && sub.ready
      ? [decode(sub.src).then((ok) => (ok ? sub.src : ''))]
      : [],
  );
  try {
    await Promise.all([...fonts, ...emblems]);
    return new Set((await Promise.all(characters)).filter(Boolean));
  } catch {
    return null;
  }
}

function heroSpring(heading: HTMLElement) {
  return heading
    .getAnimations()
    .find(
      (a): a is CSSAnimation =>
        a instanceof CSSAnimation && a.animationName === 'hk-spring',
    );
}

// True once the clean headline has been reported as a largest contentful
// paint. Splitting it before then would make the end-of-intro revert the
// page's LCP. Browsers without the LCP API do not wait.
let heroHeadlinePainted = !PerformanceObserver.supportedEntryTypes?.includes(
  'largest-contentful-paint',
);
if (!heroHeadlinePainted && heroHeading) {
  new PerformanceObserver((list, observer) => {
    const painted = list
      .getEntries()
      .some((e) => {
        const el = (e as PerformanceEntry & { element?: Element | null })
          .element;
        return !!el && heroHeading.contains(el);
      });
    if (painted) {
      heroHeadlinePainted = true;
      observer.disconnect();
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
}

// Calls start() at the bottom of the spring's squeeze, or at once if the
// squeeze has passed, once the clean headline has painted; never after the
// 1.5 s deadline.
function atHeroSqueeze(heading: HTMLElement, start: () => void, skip: () => void) {
  const tick = () => {
    if (performance.now() > HERO_BURST_DEADLINE_MS) {
      skip();
      return;
    }
    if (!heroHeadlinePainted) {
      requestAnimationFrame(tick);
      return;
    }
    const spring = heroSpring(heading);
    const t = spring ? Number(spring.currentTime ?? 0) : Infinity;
    if (spring && spring.playState !== 'finished' && t < HERO_SQUEEZE_MS) {
      requestAnimationFrame(tick);
      return;
    }
    start();
  };
  tick();
}

function buildHeroIntro(
  split: SplitText,
  heading: HTMLElement,
  characters: Set<string>,
  onDone: () => void,
) {
  const tl = gsap.timeline({ onComplete: onDone });
  const fontSize = parseFloat(getComputedStyle(heading).fontSize) || 80;
  const em = (n: number) => n * fontSize;
  const words = split.words as HTMLElement[];

  heading.classList.add('is-kinetic');
  heroSection?.classList.add('is-kinetic');
  // One announcement with a space between the lines ("Less repetition. More
  // motion."); SplitText's label would join the block lines without one.
  heading.setAttribute(
    'aria-label',
    (split.lines as HTMLElement[])
      .map((line) => (line.textContent ?? '').trim())
      .join(' ')
      .replace(/\s+/g, ' '),
  );

  // Slots in reading order, with line index and column (0..1) for waves.
  const slots: HeroSlot[] = [];
  (split.lines as HTMLElement[]).forEach((line, lineIdx) => {
    const lineChars = Array.from(
      line.querySelectorAll<HTMLElement>('.hero-char'),
    );
    lineChars.forEach((el, i) => {
      slots.push({
        el,
        glyph: el,
        line: lineIdx,
        col: lineChars.length > 1 ? i / (lineChars.length - 1) : 0,
        resolveAt: 0,
        fits: {},
      });
    });
  });
  if (!slots.length) return tl;

  // Lock each slot to its final width so no swap can shift the layout.
  // The heading may be mid-spring, so undo its scale from measured boxes.
  const unscale =
    heading.offsetWidth / (heading.getBoundingClientRect().width || 1) || 1;
  const widths = slots.map((s) => s.el.getBoundingClientRect().width * unscale);
  slots.forEach((s, i) => {
    s.el.style.width = widths[i] + 'px';
    s.glyph = heroLayer('span', 'hk-g', s.el);
    s.glyph.textContent = s.el.firstChild?.textContent ?? '';
    // Explicit start value, so a timeline that is synced or sought backwards
    // restores full width rather than scaleX(0).
    s.glyph.style.setProperty('--hk-fit', '1');
  });
  HERO_FACES.forEach((face) => {
    slots.forEach((s) => s.glyph.setAttribute('data-face', face));
    slots.forEach((s, i) => {
      const w = s.glyph.getBoundingClientRect().width * unscale;
      s.fits[face] = w > widths[i] ? widths[i] / w : 1;
    });
  });
  slots.forEach((s) => s.glyph.setAttribute('data-face', ''));
  const faceFor = (s: HeroSlot, face: string) =>
    s.fits[face] >= HERO_MIN_FIT &&
    !HERO_FACE_SKIP[face]?.includes(s.glyph.textContent ?? '')
      ? face
      : (HERO_ROOMY_FACES.find((f) => s.fits[f] >= HERO_MIN_FIT) ?? '');
  const showFace = (s: HeroSlot, wanted: string, at: number) => {
    const face = faceFor(s, wanted);
    tl.set(
      s.glyph,
      { attr: { 'data-face': face }, '--hk-fit': face ? s.fits[face] : 1 },
      at,
    );
  };
  heading.style.setProperty('--hk-base', heroBaseline(slots[0].el) + 'px');
  heading.style.setProperty('--hk-word-base', heroBaseline(words[0]) + 'px');

  const slotOf = (word: number, char: number, letter?: string) => {
    const el = words[word]?.querySelectorAll<HTMLElement>('.hero-char')[char];
    const slot = slots.find((s) => s.el === el);
    if (!slot || (letter && slot.glyph.textContent !== letter)) return null;
    return slot;
  };

  tl.set(
    slots.map((s) => s.el),
    { transformOrigin: '50% 80%', transformPerspective: 600 },
    0,
  );

  // Burst (spring time 0.35–0.60 s): the clean letters burst apart in a
  // 0.15 s left-to-right ripple into scattered, scaled, tilted display-face
  // letters, then ease back onto the line as the first wave begins. These
  // transforms sit inside the heading's CSS spring scale and compose with it.
  slots.forEach((s, i) => {
    const t = s.col * 0.15 + s.line * 0.02;
    showFace(s, HERO_FACES[(i * 3) % HERO_FACES.length], t);
    tl.to(
      s.el,
      {
        // Small sideways scatter keeps letter order, so words stay readable.
        x: em((heroRand(i, 1) - 0.5) * 0.2),
        yPercent: (heroRand(i, 2) - 0.5) * 50,
        // Larger and smaller letters alternate, kept within 0.8–1.3 so a big
        // letter never covers its neighbour (legibility rule).
        scale:
          i % 2 ? 1.1 + heroRand(i, 3) * 0.2 : 0.8 + heroRand(i, 3) * 0.2,
        rotation: (heroRand(i, 4) - 0.5) * 30,
        duration: 0.2,
        ease: 'back.out(1.8)',
      },
      t,
    );
    tl.to(
      s.el,
      {
        x: 0,
        yPercent: 0,
        scale: 1,
        rotation: 0,
        duration: 0.24,
        ease: 'power3.inOut',
      },
      t + 0.22,
    );
  });

  // Spring time 0.60–1.60 s: three typeface waves (about 8 swaps per
  // second), bobbing.
  HERO_WAVES.forEach((set, w) => {
    set.forEach((_, step) => {
      slots.forEach((s, i) => {
        showFace(
          s,
          set[(step + i) % set.length],
          0.25 + w * 0.33 + step * 0.11 + s.col * 0.12,
        );
      });
    });
  });
  slots.forEach((s, i) => {
    tl.to(
      s.el,
      {
        y: em((heroRand(i, 5) - 0.5) * 0.16),
        duration: 0.235,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 3,
      },
      0.28,
    );
  });
  HERO_FLIPS.forEach(({ word, char, at }) => {
    const slot = slotOf(word, char);
    if (slot) {
      // A swing, not a full turn: the letter never goes edge-on or mirrored.
      tl.to(
        slot.el,
        {
          keyframes: { rotationY: [0, 58, -58, 0] },
          duration: 0.36,
          ease: 'sine.inOut',
        },
        at,
      );
    }
  });

  // Spring time 1.60–2.35 s: resolve wave, left to right, with a squash onto
  // the baseline.
  slots.forEach((s) => {
    const t = 1.25 + s.col * 0.3 + s.line * 0.02;
    s.resolveAt = t;
    tl.set(s.glyph, { attr: { 'data-face': '' }, '--hk-fit': 1 }, t);
    tl.to(s.el, { y: em(-0.2), duration: 0.08, ease: 'power2.out' }, t - 0.08);
    tl.to(s.el, { y: 0, duration: 0.14, ease: 'power2.in' }, t);
    tl.to(
      s.el,
      { scaleX: 1.12, scaleY: 0.82, duration: 0.06, ease: 'power1.out' },
      t + 0.14,
    );
    tl.to(
      s.el,
      { scaleX: 1, scaleY: 1, duration: 0.18, ease: 'back.out(3)' },
      t + 0.2,
    );
  });

  // Substitutions and marks. A layer crossfades with its letter.
  HERO_SUBS.forEach((sub) => {
    if (sub.kind === 'wordmark') {
      const word = words[sub.word];
      if (!word) return;
      if (sub.mark === 'streaks') {
        const box = heroLayer('span', 'hk-streaks', word);
        const bars = [0, 1, 2].map(() => heroLayer('i', '', box));
        tl.fromTo(
          bars,
          { scaleX: 0, transformOrigin: '0% 50%' },
          {
            scaleX: 1,
            duration: 0.14,
            stagger: 0.03,
            ease: 'power3.out',
            immediateRender: false,
          },
          sub.at,
        );
        tl.to(
          bars,
          {
            scaleX: 0,
            transformOrigin: '100% 50%',
            duration: 0.16,
            stagger: 0.03,
            ease: 'power2.in',
          },
          sub.until - 0.22,
        );
      } else {
        const svgHost = heroLayer('span', 'hk-mark hk-squiggle', word);
        svgHost.innerHTML = HERO_MARK_SVG.squiggle;
        const path = svgHost.querySelector('path');
        tl.set(svgHost, { opacity: 1 }, sub.at);
        if (path) {
          tl.fromTo(
            path,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration: 0.4,
              ease: 'power2.inOut',
              immediateRender: false,
            },
            sub.at,
          );
        }
        tl.to(svgHost, { opacity: 0, duration: 0.2 }, sub.until - 0.2);
      }
      return;
    }

    const slot = slotOf(sub.word, sub.char, sub.letter);
    if (!slot) return;

    if (sub.kind === 'mark') {
      const mark = heroLayer('span', 'hk-mark hk-' + sub.mark, slot.el);
      mark.innerHTML = HERO_MARK_SVG[sub.mark];
      if (sub.mark === 'spark') {
        tl.fromTo(
          mark,
          { opacity: 1, scale: 0, rotation: -45 },
          {
            scale: 1.25,
            rotation: 0,
            duration: 0.12,
            ease: 'back.out(3)',
            immediateRender: false,
          },
          sub.at,
        );
        tl.to(
          mark,
          {
            y: em(-0.35),
            scale: 0,
            opacity: 0,
            rotation: 90,
            duration: 0.18,
            ease: 'power2.in',
          },
          sub.until - 0.18,
        );
      } else {
        tl.fromTo(
          mark,
          { opacity: 0, scale: 1.7, rotation: -30 },
          {
            opacity: 1,
            scale: 1.1,
            rotation: 0,
            duration: 0.1,
            ease: 'power2.out',
            immediateRender: false,
          },
          sub.at,
        );
        tl.to(
          mark,
          { opacity: 0, scale: 0.15, rotation: 40, duration: 0.2, ease: 'power3.in' },
          sub.until - 0.2,
        );
      }
      return;
    }

    if (sub.kind === 'character' && !(sub.ready && characters.has(sub.src))) {
      return;
    }
    const until = sub.until === 'resolve' ? slot.resolveAt : sub.until;
    let layer: HTMLElement;
    if (sub.kind === 'emblem') {
      layer = heroLayer('span', 'hk-emblem', slot.el);
    } else {
      layer = heroLayer('span', 'hk-art', slot.el);
      layer.dataset.box = sub.box;
    }
    const img = document.createElement('img');
    img.src = sub.src;
    img.alt = '';
    img.decoding = 'async';
    layer.appendChild(img);

    tl.fromTo(
      layer,
      {
        opacity: 0,
        scale: 0.6,
        rotation: sub.kind === 'character' && sub.lean ? -16 : 0,
      },
      {
        opacity: 1,
        scale: 1,
        rotation: 0,
        duration: 0.16,
        ease: 'back.out(2)',
        immediateRender: false,
      },
      sub.at,
    );
    tl.to(slot.glyph, { opacity: 0, duration: 0.14, ease: 'none' }, sub.at);
    tl.to(
      layer,
      sub.kind === 'emblem'
        ? { opacity: 0, scale: 0, duration: 0.14, ease: 'back.in(2)' }
        : { opacity: 0, y: em(-0.35), duration: 0.14, ease: 'power2.in' },
      until,
    );
    tl.to(slot.glyph, { opacity: 1, duration: 0.14, ease: 'none' }, until);
  });

  // Spring time 2.35–2.80 s: the existing violet-to-Ink accent sweep.
  const emWords = Array.from(
    heading.querySelectorAll<HTMLElement>('em .hero-word'),
  );
  if (emWords.length) {
    tl.fromTo(
      emWords,
      { color: '#783fed' },
      { color: '#19171c', duration: 0.35, stagger: 0.1, ease: 'power2.out' },
      2.0,
    );
  }

  return tl;
}

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  // 7a. Chip and CTA keep their entrance timing, independent of the headline.
  const heroEntrance = gsap.timeline();
  if (heroChip) {
    heroEntrance.from(
      heroChip,
      {
        y: 10,
        opacity: 0,
        duration: 0.44,
        ease: EASE.out,
        clearProps: 'transform,opacity',
      },
      0,
    );
  }
  if (heroPrimary) {
    heroEntrance.from(
      heroPrimary,
      {
        y: 12,
        scale: 0.96,
        opacity: 0,
        duration: 0.48,
        ease: EASE.out,
        clearProps: 'transform,opacity',
      },
      0.34,
    );
  }

  // Headline intro: the CSS spring plays from first paint with the clean
  // headline; the burst joins at the squeeze when the assets are ready, or
  // later up to the 1.5 s deadline. A played-once guard keeps autoSplit
  // re-splits from replaying it.
  let heroSplit: SplitText | undefined;
  let heroActive = true;
  const clearHeroIntro = () => {
    heroSplit?.revert();
    heroSplit = undefined;
    if (heroHeading) {
      heroHeading.classList.remove('is-kinetic');
      heroHeading.style.removeProperty('--hk-base');
      heroHeading.style.removeProperty('--hk-word-base');
    }
    heroSection?.classList.remove('is-kinetic');
  };
  const skipHeroIntro = () => {
    heroIntroPlayed = true;
    clearHeroIntro();
  };
  const burstHeroIntro = (characters: Set<string>) => {
    if (!heroActive || !heroHeading || heroIntroPlayed) return;
    heroSplit = SplitText.create(heroHeading, {
      type: 'lines, words, chars',
      autoSplit: true,
      aria: 'auto',
      linesClass: 'hero-line',
      wordsClass: 'hero-word',
      charsClass: 'hero-char',
      onSplit(self) {
        if (heroIntroPlayed) return;
        return buildHeroIntro(self, heroHeading, characters, () => {
          heroIntroPlayed = true;
          // Restore the original markup once settled (exact resting design).
          requestAnimationFrame(() => {
            if (heroActive) clearHeroIntro();
          });
        });
      },
    });
  };
  if (heroHeading && !heroIntroPlayed) {
    loadHeroIntroAssets().then((characters) => {
      if (!heroActive) return;
      if (!characters) {
        skipHeroIntro();
        return;
      }
      atHeroSqueeze(heroHeading, () => burstHeroIntro(characters), skipHeroIntro);
    });
  }

  // 7b. Seamless Infinite Plugin Logo Marquee (desktop + mobile)
  let marqueeTween: gsap.core.Tween | null = null;
  const onMarqueeEnter = () => {
    if (marqueeTween && finePointer.matches) {
      gsap.to(marqueeTween, {
        timeScale: 0,
        duration: 0.35,
        ease: 'power2.out',
        overwrite: true,
      });
    }
  };
  const onMarqueeLeave = () => {
    if (marqueeTween && finePointer.matches) {
      gsap.to(marqueeTween, {
        timeScale: 1,
        duration: 0.35,
        ease: 'power2.out',
        overwrite: true,
      });
    }
  };

  if (marksTrack && studyMarks) {
    gsap.set(marksTrack, { xPercent: 0 });
    marqueeTween = gsap.to(marksTrack, {
      xPercent: -50,
      duration: 44,
      ease: 'none',
      repeat: -1,
    });
    studyMarks.addEventListener('pointerenter', onMarqueeEnter);
    studyMarks.addEventListener('pointerleave', onMarqueeLeave);
  }

  // 7c. Word-by-word lyrics-style reading highlight on .intro h2, scrubbed by scroll
  let introSplit: SplitText | undefined;
  if (introHeading) {
    introSplit = SplitText.create(introHeading, {
      type: 'words',
      aria: 'auto',
      onSplit(self) {
        gsap.set(self.words, { color: '#c6c4cc' });
        return gsap.fromTo(
          self.words,
          { color: '#c6c4cc' },
          {
            color: '#19171c',
            duration: 0.14,
            stagger: 0.1,
            ease: 'none',
            scrollTrigger: {
              trigger: introHeading,
              start: 'top 78%',
              end: 'bottom 36%',
              scrub: 0.2,
              invalidateOnRefresh: true,
              refreshPriority: -1,
            },
          },
        );
      },
    });
  }

  return () => {
    heroActive = false;
    clearHeroIntro();
    introSplit?.revert();
    marqueeTween?.kill();
    if (marksTrack) gsap.set(marksTrack, { clearProps: 'transform' });
    if (studyMarks) {
      studyMarks.removeEventListener('pointerenter', onMarqueeEnter);
      studyMarks.removeEventListener('pointerleave', onMarqueeLeave);
    }
  };
});

// 8. Workflow Story (FeatureStory.astro): GSAP Flip + ScrollTrigger
const workflow = document.querySelector<HTMLElement>('.workflow-story');
const workflowPin = document.querySelector<HTMLElement>('.workflow-pin');
const stage = document.querySelector<HTMLElement>('.workflow-stage');

if (workflow && workflowPin && stage) {
  const choices = Array.from(
    stage.querySelectorAll<HTMLButtonElement>('[data-step-choice]'),
  );
  const descriptions = Array.from(
    stage.querySelectorAll<HTMLElement>('.step-text'),
  );
  const stepImgs = Array.from(
    stage.querySelectorAll<HTMLImageElement>('.step-poster img'),
  );

  let workflowTrigger: ScrollTrigger | null = null;

  const showStep = (index: number, animate = true) => {
    if (stage.dataset.step === String(index)) return;

    const shouldAnimate = animate && !reduce.matches;
    const state = shouldAnimate ? Flip.getState(stepImgs) : null;

    stage.dataset.step = String(index);
    choices.forEach((choice, i) =>
      choice.setAttribute('aria-pressed', String(index === i)),
    );
    descriptions.forEach((description, i) => (description.hidden = i !== index));

    if (state) {
      Flip.from(state, {
        duration: 0.48,
        ease: EASE.inOut,
        stagger: 0.024,
        scale: true,
        overwrite: 'auto',
        onComplete: () => {
          gsap.set(stepImgs, { clearProps: 'transform' });
        },
      });
      const activeDesc = descriptions[index];
      if (activeDesc) {
        gsap.fromTo(
          activeDesc,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.22,
            ease: EASE.out,
            overwrite: 'auto',
            clearProps: 'transform',
          },
        );
      }
    }
  };

  choices.forEach((choice, i) => {
    choice.addEventListener('click', () => {
      if (workflowTrigger && !reduce.matches) {
        const targetScroll =
          workflowTrigger.start +
          (workflowTrigger.end - workflowTrigger.start) * ((i + 0.45) / 3);
        gsap.to(window, {
          duration: 0.55,
          ease: EASE.inOut,
          scrollTo: { y: targetScroll },
        });
      }
      showStep(i, true);
    });
  });

  mm.add(
    '(min-width: 851px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)',
    () => {
      workflowTrigger = ScrollTrigger.create({
        trigger: workflow,
        pin: workflowPin,
        start: 'top top',
        end: '+=115%',
        anticipatePin: 1,
        invalidateOnRefresh: true,
        refreshPriority: -2,
        onUpdate: (self) => {
          const idx = Math.min(2, Math.floor(self.progress * 3));
          showStep(idx, true);
        },
      });
      return () => {
        workflowTrigger?.kill();
        workflowTrigger = null;
      };
    },
  );
}

// Sort and refresh ScrollTriggers once custom fonts and page assets settle
const refreshScrollTriggers = () => {
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
};
ScrollTrigger.sort();
document.fonts?.ready.then(refreshScrollTriggers);
window.addEventListener('load', refreshScrollTriggers, { once: true });

void ScrollToPlugin;
