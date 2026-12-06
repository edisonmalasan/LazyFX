import { FOOTER_CONTENT } from '../data/storefront';
import {
  CustomEase,
  EASE,
  Flip,
  ScrollToPlugin,
  ScrollTrigger,
  SplitText,
  gsap,
  initGsap,
} from './gsapConfig';

initGsap();
CustomEase.create('navSpring', '0.33, 1.42, 0.05, 0.96');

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
document.querySelectorAll<HTMLElement>('[data-dialog]').forEach((btn) => {
  btn.onclick = () => {
    btn.closest('dialog')?.close();
    byId<HTMLDialogElement>(btn.dataset.dialog!).showModal();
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

function showProductMenu(open: boolean) {
  const visible =
    open && desktopNav.matches && !mast.classList.contains('is-minimized');
  productTrigger.setAttribute('aria-expanded', String(visible));
  productMenu.inert = !visible;
  mast.classList.toggle('expanded', visible);
  mastBackdrop.classList.toggle('is-open', visible);
  if (!visible) {
    navDownAnchorY = Math.max(0, window.scrollY);
  }
}

mastBackdrop.addEventListener('click', () => showProductMenu(false));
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
let pendingAfterClose: (() => void) | null = null;
let curtainTl: gsap.core.Timeline | null = null;

function finalizeMenuClose() {
  menuOpen = false;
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
  pendingAfterClose = null;
  curtainMenu.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  navTrigger.setAttribute('aria-expanded', 'true');
  const tl = curtainTl ?? buildCurtainTimeline();
  tl.timeScale(1).play(0);
  window.setTimeout(() => {
    curtainCloseBtn.focus({ preventScroll: true });
  }, 60);
}

function closeCurtainMenu(afterClose?: () => void) {
  if (!menuOpen) {
    afterClose?.();
    return;
  }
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
      syncDesktopNav('sticky', false, event.detail === 0);
    }
    return;
  }
  if (menuOpen) closeCurtainMenu();
  else openCurtainMenu();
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
        byId<HTMLDialogElement>(dialogId).showModal();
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
const mastLinkItems = Array.from(
  mast.querySelectorAll<HTMLElement>('.mast-links > *'),
);
const mastHelp = mast.querySelector<HTMLElement>('.mast-help')!;
const mastRelease = mast.querySelector<HTMLElement>('.mast-actions .mast-demo')!;
const mastManager = mast.querySelector<HTMLElement>('.mast-actions .mast-news')!;
const hidingParts = [mastLogo, ...mastLinkItems, mastHelp];
const floatingPills = [mastRelease, mastManager];

type DesktopNavState = 'top' | 'minimized' | 'sticky';
let desktopNavState: DesktopNavState = 'top';
let navLastY = Math.max(0, window.scrollY);
let navLastDir: 'none' | 'down' | 'up' = 'none';
let navUpAnchorY = navLastY;
let navTransitionTl: gsap.core.Timeline | null = null;

function syncMobileNav(scrolled: boolean) {
  navTransitionTl?.kill();
  gsap.killTweensOf([...hidingParts, ...floatingPills, navTrigger]);
  mast.classList.toggle('is-sticky', scrolled);
  mast.classList.toggle('is-minimized', scrolled);
  mast.classList.remove('show-bg');
  navTrigger.removeAttribute('aria-hidden');
  navTrigger.tabIndex = 0;
  navTrigger.style.display = '';
  gsap.set(navTrigger, {
    clearProps: 'position,top,right,yPercent,transform,opacity',
  });
  gsap.set(hidingParts, {
    clearProps: 'transform,opacity,visibility,pointerEvents',
  });
  gsap.set(floatingPills, { clearProps: 'transform,opacity' });
}

function syncDesktopNav(
  nextState: DesktopNavState,
  immediate = false,
  focusNav = false,
) {
  if (!desktopNav.matches) return;
  if (nextState === desktopNavState && !immediate) return;

  const prevState = desktopNavState;
  desktopNavState = nextState;

  const isSticky = nextState !== 'top';
  const isMinimized = nextState === 'minimized';
  const showBg = nextState === 'sticky';

  navTransitionTl?.kill();
  gsap.killTweensOf([...hidingParts, ...floatingPills, navTrigger]);
  gsap.set(navTrigger, { clearProps: 'position,top,right,yPercent' });

  if (isMinimized && !productMenu.inert) showProductMenu(false);

  mast.classList.toggle('is-sticky', isSticky);
  mast.classList.toggle('is-minimized', isMinimized);
  mast.classList.toggle('show-bg', showBg);
  navTrigger.setAttribute('aria-hidden', String(!isMinimized));
  navTrigger.tabIndex = isMinimized ? 0 : -1;

  if (immediate || reduce.matches) {
    hidingParts.forEach((el) => {
      gsap.set(el, {
        clearProps: 'transform,opacity',
        visibility: isMinimized ? 'hidden' : 'visible',
        pointerEvents: isMinimized ? 'none' : '',
      });
    });
    navTrigger.style.display = isMinimized ? 'grid' : 'none';
    gsap.set(navTrigger, {
      clearProps: isMinimized ? 'transform,opacity' : '',
      scale: isMinimized ? 1 : 0,
      opacity: isMinimized ? 1 : 0,
    });
    gsap.set(floatingPills, { clearProps: 'transform,opacity' });
    if (focusNav && !isMinimized) {
      productTrigger.focus({ preventScroll: true });
    }
    return;
  }

  if (isMinimized) {
    const tl = gsap.timeline();
    tl.to(
      hidingParts,
      {
        y: -120,
        opacity: 0,
        duration: 0.24,
        stagger: 0.016,
        ease: EASE.out,
        overwrite: 'auto',
        onComplete: () => {
          hidingParts.forEach((el) => {
            el.style.visibility = 'hidden';
            el.style.pointerEvents = 'none';
          });
        },
      },
      0,
    );

    tl.add(() => {
      const wasHidden = navTrigger.style.display === 'none';
      const state = Flip.getState(floatingPills);
      navTrigger.style.display = 'grid';
      if (wasHidden) {
        Flip.from(state, {
          duration: 0.28,
          ease: EASE.out,
          overwrite: 'auto',
          onComplete: () => {
            gsap.set(floatingPills, { clearProps: 'transform' });
          },
        });
      }
      gsap.fromTo(
        navTrigger,
        { scale: 0, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.36,
          ease: 'navSpring',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      );
    }, 0.04);

    navTransitionTl = tl;
  } else {
    const tl = gsap.timeline();

    // Collapse circular hamburger back out if coming from State B (minimized)
    if (prevState === 'minimized' || navTrigger.style.display !== 'none') {
      const state = Flip.getState(floatingPills);
      gsap.set(navTrigger, {
        position: 'absolute',
        right: 0,
        top: '50%',
        yPercent: -50,
      });
      Flip.from(state, {
        duration: 0.28,
        ease: EASE.out,
        overwrite: 'auto',
        onComplete: () => {
          gsap.set(floatingPills, { clearProps: 'transform' });
        },
      });
      tl.to(
        navTrigger,
        {
          scale: 0,
          opacity: 0,
          duration: 0.2,
          ease: EASE.out,
          overwrite: 'auto',
          onComplete: () => {
            navTrigger.style.display = 'none';
            gsap.set(navTrigger, {
              clearProps: 'position,top,right,yPercent,transform,opacity',
            });
          },
        },
        0,
      );
    }

    // Restore brand, links, and Support smoothly if any were hidden
    const needRestore =
      prevState === 'minimized' ||
      hidingParts.some((el) => el.style.visibility === 'hidden');
    if (needRestore) {
      hidingParts.forEach((el) => {
        if (el.style.visibility === 'hidden') {
          gsap.set(el, { y: -120, opacity: 0 });
        }
        el.style.visibility = 'visible';
        el.style.pointerEvents = '';
      });
      tl.to(
        hidingParts,
        {
          y: 0,
          opacity: 1,
          duration: 0.26,
          stagger: 0.018,
          ease: EASE.out,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
        0.04,
      );
      if (focusNav) {
        productTrigger.focus({ preventScroll: true });
      }
    } else if (focusNav) {
      productTrigger.focus({ preventScroll: true });
    }

    navTransitionTl = tl;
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
    syncDesktopNav('top');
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
      y - navDownAnchorY >= 12
    ) {
      syncDesktopNav('minimized');
    }
  } else if (delta < 0) {
    if (navLastDir !== 'up') {
      navLastDir = 'up';
      navUpAnchorY = navLastY;
    }
    if (desktopNavState === 'minimized' && navUpAnchorY - y >= 4) {
      syncDesktopNav('sticky');
    }
  } else if (desktopNavState === 'top') {
    syncDesktopNav('minimized');
  }

  navLastY = y;
}

if (desktopNav.matches) {
  syncDesktopNav(window.scrollY > 150 ? 'minimized' : 'top', true);
} else {
  syncMobileNav(window.scrollY > 150);
}

desktopNav.addEventListener('change', () => {
  navLastDir = 'none';
  navDownAnchorY = Math.max(0, window.scrollY);
  navUpAnchorY = navDownAnchorY;
  if (desktopNav.matches) {
    if (menuOpen) closeCurtainMenu();
    syncDesktopNav(window.scrollY > 150 ? 'minimized' : 'top', true);
  } else {
    syncMobileNav(window.scrollY > 150);
  }
});

reduce.addEventListener('change', () => {
  if (desktopNav.matches) {
    syncDesktopNav(desktopNavState, true);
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
const heroChip = document.querySelector<HTMLElement>('.hero .chip');
const heroPrimary = document.querySelector<HTMLElement>('.hero .primary');
const introHeading = document.querySelector<HTMLElement>('.intro h2');
const studyMarks = document.querySelector<HTMLElement>('.study-marks');
const marksTrack = document.querySelector<HTMLElement>('.marks-track');

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  // 7a. Hero typography choreography (SplitText lines + words, padded mask so descenders never clip)
  let heroSplit: SplitText | undefined;
  if (heroHeading) {
    heroSplit = SplitText.create(heroHeading, {
      type: 'lines, words',
      autoSplit: true,
      aria: 'auto',
      linesClass: 'hero-line',
      wordsClass: 'hero-word',
      onSplit(self) {
        const tl = gsap.timeline();
        if (heroChip) {
          tl.from(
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

        // Animate words line by line with rhythmic kinetic cadence
        self.lines.forEach((line, lineIdx) => {
          const lineWords = Array.from(
            line.querySelectorAll<HTMLElement>('.hero-word'),
          );
          const startAt = 0.06 + lineIdx * 0.16;
          tl.from(
            lineWords,
            {
              yPercent: 112,
              rotate: 1.8,
              opacity: 0,
              duration: 0.72,
              stagger: 0.055,
              ease: EASE.out,
              clearProps: 'transform,opacity',
            },
            startAt,
          );
        });

        // Subtle non-reflowing violet-to-ink accent sweep on emphasized words ("layers.", "one.")
        const emWords = Array.from(
          heroHeading.querySelectorAll<HTMLElement>('em .hero-word'),
        );
        if (emWords.length) {
          tl.fromTo(
            emWords,
            { color: '#783fed' },
            {
              color: '#19171c',
              duration: 0.65,
              stagger: 0.14,
              ease: 'power2.out',
              clearProps: 'color',
            },
            0.34,
          );
        }

        if (heroPrimary) {
          tl.from(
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

        return tl;
      },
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

  // 7c. Spotify-lyrics-style scroll-scrubbed reading highlight on .intro h2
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
    heroSplit?.revert();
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
