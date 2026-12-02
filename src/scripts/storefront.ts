import { FOOTER_CONTENT, LAYOUT_CHOICES, type DemoLayout } from '../data/storefront';

function initTicker(): void {
  const ticker = document.querySelector<HTMLElement>('[data-ticker]');
  const toggle = ticker?.querySelector<HTMLButtonElement>('button');
  const iconUse = toggle?.querySelector<SVGUseElement>('use');
  if (!ticker || !toggle || !iconUse) return;

  ticker.dataset.playing = 'true';
  toggle.hidden = false;

  toggle.addEventListener('click', () => {
    const playing = ticker.dataset.playing === 'true';
    ticker.dataset.playing = String(!playing);
    toggle.setAttribute(
      'aria-label',
      playing ? 'Play announcement' : 'Pause announcement',
    );
    iconUse.setAttribute('href', playing ? '#icon-play' : '#icon-pause');
  });
}

function initWorkflowDemo(): void {
  const stage = document.querySelector<HTMLElement>('.demo-stage');
  const status = document.querySelector<HTMLOutputElement>('.demo-status');
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-layout-choice]'),
  );
  if (!stage || !status || buttons.length === 0) return;

  const layoutMessages = new Map<DemoLayout, string>(
    LAYOUT_CHOICES.map((choice) => [choice.id, choice.message]),
  );

  for (const button of buttons) {
    button.addEventListener('click', (event) => {
      const layout = button.dataset.layoutChoice as DemoLayout | undefined;
      if (!layout || stage.dataset.layout === layout) return;

      // Animate layout transitions only on pointer input; keyboard presses stay instant.
      stage.toggleAttribute('data-animate', event.detail > 0);
      stage.dataset.layout = layout;
      status.textContent = layoutMessages.get(layout) ?? '';

      for (const choice of buttons) {
        choice.setAttribute('aria-pressed', String(choice === button));
      }
    });
  }
}

function initToolRail(): void {
  const rail = document.querySelector<HTMLElement>('.tool-rail');
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-rail-step]'),
  );
  const [backButton, forwardButton] = buttons;
  if (!rail || !backButton || !forwardButton) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const getCards = (): HTMLElement[] =>
    Array.from(rail.querySelectorAll<HTMLElement>('.tool-card'));

  const getStep = (cards: HTMLElement[]): number => {
    if (cards.length > 1) {
      return cards[1].offsetLeft - cards[0].offsetLeft;
    }
    const firstCard = cards[0];
    if (!firstCard) return 0;
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap) || 0;
    return firstCard.offsetWidth + gap;
  };

  const updateRailControls = (): void => {
    const remaining = rail.scrollWidth - rail.clientWidth - rail.scrollLeft;
    backButton.setAttribute('aria-disabled', String(rail.scrollLeft <= 2));
    forwardButton.setAttribute('aria-disabled', String(remaining <= 2));
  };

  const moveRail = (direction: number, smooth: boolean): void => {
    const cards = getCards();
    const step = getStep(cards);
    if (!step) return;
    rail.scrollBy({
      left: direction * step,
      behavior: smooth ? 'smooth' : 'instant',
    });
    if (!smooth) {
      updateRailControls();
    }
  };

  for (const button of buttons) {
    button.addEventListener('click', (event) => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const step = Number(button.dataset.railStep);
      if (!Number.isFinite(step)) return;
      moveRail(step, event.detail > 0 && !reducedMotion.matches);
    });
  }

  rail.addEventListener('keydown', (event) => {
    if (
      event.target !== rail ||
      (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
    ) {
      return;
    }
    event.preventDefault();
    moveRail(event.key === 'ArrowLeft' ? -1 : 1, false);
  });

  rail.addEventListener('focusin', (event) => {
    if (!(event.target instanceof Element)) return;
    const card = event.target.closest<HTMLElement>('.tool-card');
    const cards = getCards();
    const origin = cards[0]?.offsetLeft ?? 0;
    if (!card || cards.length === 0) return;

    const railLeft = rail.scrollLeft;
    const railRight = railLeft + rail.clientWidth;
    const cardLeft = card.offsetLeft - origin;
    const cardRight = cardLeft + card.offsetWidth;
    const isSnapped = cards.some(
      (item) => Math.abs(item.offsetLeft - origin - railLeft) <= 2,
    );
    if (isSnapped && cardLeft >= railLeft - 1 && cardRight <= railRight + 1) {
      return;
    }

    const index = cards.indexOf(card);
    const step = getStep(cards);
    if (index < 0 || !step) return;

    const visibleCount = Math.max(1, Math.round(rail.clientWidth / step));
    const targetIndex =
      cardLeft < railLeft
        ? index
        : Math.max(
            0,
            Math.min(cards.length - visibleCount, index - visibleCount + 1),
          );
    rail.scrollTo({
      left: cards[targetIndex].offsetLeft - origin,
      behavior: 'instant',
    });
    updateRailControls();
  });

  rail.addEventListener('scroll', updateRailControls, { passive: true });
  new ResizeObserver(updateRailControls).observe(rail);
  updateRailControls();
}

function initDialogs(): void {
  const triggers = document.querySelectorAll<HTMLButtonElement>('[data-dialog]');
  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      const dialogId = trigger.dataset.dialog;
      if (!dialogId) return;
      const dialog = document.getElementById(dialogId);
      if (dialog instanceof HTMLDialogElement) {
        dialog.showModal();
      }
    });
  }
}

function initSignupPreview(): void {
  const form = document.querySelector<HTMLFormElement>('.signup');
  const note = document.querySelector<HTMLElement>('#signup-preview');
  if (!form || !note) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.reset();
    note.textContent = FOOTER_CONTENT.signupCompleteNote;
  });

  for (const control of Array.from(form.elements)) {
    if (
      control instanceof HTMLInputElement ||
      control instanceof HTMLButtonElement
    ) {
      control.disabled = false;
    }
  }
}

function initCursorRing(): void {
  const cursor = document.querySelector<HTMLElement>('.cursor-ring');
  if (!cursor) return;

  const decorativePointer = window.matchMedia(
    '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  );

  let pointerX = 0;
  let pointerY = 0;
  let cursorX = 0;
  let cursorY = 0;
  let cursorScale = 1;
  let targetScale = 1;
  let cursorFrame = 0;

  const renderCursor = (): void => {
    cursorX += (pointerX - cursorX) * 0.2;
    cursorY += (pointerY - cursorY) * 0.2;
    cursorScale += (targetScale - cursorScale) * 0.2;
    cursor.style.transform = `translate3d(${cursorX - 16}px, ${cursorY - 16}px, 0) scale(${cursorScale})`;
    const moving = Math.hypot(pointerX - cursorX, pointerY - cursorY) > 0.35;
    const scaling = Math.abs(targetScale - cursorScale) > 0.01;
    cursorFrame = moving || scaling ? requestAnimationFrame(renderCursor) : 0;
  };

  const hideCursor = (): void => {
    cursor.removeAttribute('data-visible');
    cancelAnimationFrame(cursorFrame);
    cursorFrame = 0;
  };

  document.addEventListener('pointermove', (event) => {
    if (!decorativePointer.matches || event.pointerType !== 'mouse') return;
    if (!(event.target instanceof Element) || event.target.closest('dialog')) {
      hideCursor();
      return;
    }

    pointerX = event.clientX;
    pointerY = event.clientY;
    targetScale = event.target.closest('a, button') ? 2.5 : 1;

    if (!cursor.hasAttribute('data-visible')) {
      cursorX = pointerX;
      cursorY = pointerY;
      cursorScale = targetScale;
      cursor.setAttribute('data-visible', '');
    }

    if (!cursorFrame) {
      cursorFrame = requestAnimationFrame(renderCursor);
    }
  });

  document.documentElement.addEventListener('pointerleave', hideCursor);
  document.addEventListener('keydown', hideCursor);
  window.addEventListener('blur', hideCursor);
  decorativePointer.addEventListener('change', hideCursor);
}

initTicker();
initWorkflowDemo();
initToolRail();
initDialogs();
initSignupPreview();
initCursorRing();
