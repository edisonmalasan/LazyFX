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

initGsap();

function byId<T extends HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error('Missing studio control: ' + id);
  return el as T;
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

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

document.querySelectorAll('#navigation a').forEach((a) =>
  a.addEventListener('click', () => {
    byId<HTMLDialogElement>('navigation').close();
  }),
);

byId<HTMLFormElement>('signup').onsubmit = (e) => {
  e.preventDefault();
  byId<HTMLInputElement>('email').value = '';
  byId('signup-note').textContent = FOOTER_CONTENT.signupCompleteNote;
};

// 3. Desktop Product Mega Menu (CSS transitions + keyboard accessibility)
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

// 4. Compact masthead scroll trigger (replaces raw scroll listener)
ScrollTrigger.create({
  start: 150,
  end: 'max',
  onUpdate: (self) => {
    const compact = self.scroll() > 150;
    mast.classList.toggle('compact', compact);
    if (compact && !productMenu.inert) showProductMenu(false);
  },
});

// 5. Smooth anchor jump to Product Manager (#workspace)
for (const link of document.querySelectorAll<HTMLAnchorElement>(
  'a[href="#workspace"]',
)) {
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

// 6. Hero entrance + Scroll-reading statement (SplitText + ScrollTrigger)
const heroHeading = document.querySelector<HTMLElement>('.hero h1');
const heroChip = document.querySelector<HTMLElement>('.hero .chip');
const heroPrimary = document.querySelector<HTMLElement>('.hero .primary');
const introHeading = document.querySelector<HTMLElement>('.intro h2');

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  // Hero masked line reveal (runs once, never blocks interaction)
  let heroSplit: SplitText | undefined;
  if (heroHeading) {
    heroSplit = SplitText.create(heroHeading, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      aria: 'auto',
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 105,
          opacity: 0,
          duration: 0.68,
          stagger: 0.08,
          ease: EASE.out,
          clearProps: 'transform,opacity',
        });
      },
    });
  }
  if (heroChip && heroPrimary) {
    gsap.from([heroChip, heroPrimary], {
      y: 12,
      opacity: 0,
      duration: 0.5,
      stagger: 0.1,
      delay: 0.12,
      ease: EASE.out,
      clearProps: 'transform,opacity',
    });
  }

  // Scroll-scrubbed reading highlight on .intro h2
  let introSplit: SplitText | undefined;
  if (introHeading) {
    introSplit = SplitText.create(introHeading, {
      type: 'words',
      autoSplit: true,
      aria: 'auto',
      onSplit(self) {
        gsap.set(self.words, { color: '#aaa8af' });
        return gsap.to(self.words, {
          color: '#19171c',
          stagger: 0.06,
          ease: 'none',
          scrollTrigger: {
            trigger: introHeading,
            start: 'top 84%',
            end: 'bottom 44%',
            scrub: 0.35,
            invalidateOnRefresh: true,
          },
        });
      },
    });
  }

  return () => {
    heroSplit?.revert();
    introSplit?.revert();
  };
});

// 7. Workflow Story (FeatureStory.astro): GSAP Flip + ScrollTrigger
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

// Refresh ScrollTrigger once custom fonts settle
document.fonts?.ready.then(() => {
  ScrollTrigger.refresh();
});

void ScrollToPlugin;
