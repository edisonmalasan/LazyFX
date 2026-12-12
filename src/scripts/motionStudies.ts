import { EASE, ScrollToPlugin, gsap, initGsap } from './gsapConfig';

initGsap();
void ScrollToPlugin;

interface StudyItem {
  name: string;
  tool: string;
  title: string;
  body: string;
  prop: string;
  min: number;
  max: number;
  value: number;
}

type CanvasContextWithSpacing = CanvasRenderingContext2D & {
  letterSpacing?: string;
};

const STUDIES: StudyItem[] = [
  {
    name: 'Afterimage',
    tool: 'Motion trails · LazyEcho',
    title: 'One disc, many echoes.',
    body: 'Each copy follows the same curve a little later. Change the number of copies to take the trail apart.',
    prop: 'Copies',
    min: 12,
    max: 114,
    value: 83,
  },
  {
    name: 'Tempo',
    tool: 'Title layout · LazyGrid',
    title: 'A title in pieces.',
    body: 'Each letter has its own cell. Increase the gap to reveal the underlying grid.',
    prop: 'Gap',
    min: 0,
    max: 50,
    value: 10,
  },
  {
    name: 'Bloom',
    tool: 'Radial motion · LazyEcho',
    title: 'One petal at a time.',
    body: 'Rotate each copy around the center. Adjust the petal count to make the flower denser.',
    prop: 'Petals',
    min: 3,
    max: 28,
    value: 14,
  },
];

const STUDY_COLORS = ['#d6c7ff', '#ff5326', '#efff7a'] as const;
const PLAY_PATH = 'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z';
const PAUSE_PATH = 'M5 4H10V20H5ZM14 4H19V20H14Z';
const TAU = Math.PI * 2;
const SLOT_OFFSETS = [-2, -1, 0, 1, 2] as const;

function modIndex(n: number, len = STUDIES.length): number {
  return ((n % len) + len) % len;
}

function drawStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  lineWidth: number,
  color: string,
): void {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = lineWidth;
  c.lineCap = 'butt';
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 4);
    c.beginPath();
    c.moveTo(-radius, 0);
    c.lineTo(radius, 0);
    c.stroke();
  }
  c.restore();
}

function animateDisclosure(
  container: HTMLElement,
  stateHost: HTMLElement,
  opening: boolean,
  wasCollapsed: boolean,
  reduceMotion: boolean,
  onShow: () => void,
  onHide: () => void,
): void {
  gsap.killTweensOf(container);

  if (opening) {
    stateHost.classList.remove('is-closing');
    onShow();
    if (reduceMotion) {
      gsap.set(container, { clearProps: 'height,overflow,opacity' });
      return;
    }
    const startHeight = wasCollapsed ? 0 : container.getBoundingClientRect().height;
    const startOpacity =
      startHeight === 0 ? 0 : Number(gsap.getProperty(container, 'opacity')) || 0;
    gsap.set(container, { height: 'auto', overflow: 'hidden' });
    const targetHeight = container.getBoundingClientRect().height;
    gsap.fromTo(
      container,
      { height: startHeight, opacity: startOpacity, overflow: 'hidden' },
      {
        height: targetHeight,
        opacity: 1,
        duration: 0.28,
        ease: EASE.out,
        onComplete: () => {
          gsap.set(container, { clearProps: 'height,overflow,opacity' });
        },
      },
    );
    return;
  }

  if (reduceMotion) {
    stateHost.classList.remove('is-closing');
    onHide();
    gsap.set(container, { clearProps: 'height,overflow,opacity' });
    return;
  }

  stateHost.classList.add('is-closing');
  const startHeight = container.getBoundingClientRect().height;
  gsap.set(container, { height: startHeight, overflow: 'hidden' });
  gsap.to(container, {
    height: 0,
    opacity: 0,
    duration: 0.24,
    ease: EASE.out,
    onComplete: () => {
      onHide();
      stateHost.classList.remove('is-closing');
      gsap.set(container, { clearProps: 'height,overflow,opacity' });
    },
  });
}

function drawStudy(canvas: HTMLCanvasElement, studyIndex: number, t: number): void {
  const cw = canvas.clientWidth;
  const ch = canvas.clientHeight;
  if (!cw || !ch) return;

  const c = canvas.getContext('2d') as CanvasContextWithSpacing | null;
  if (!c) return;

  const ratio = cw / ch;
  const w = 1400;
  const h = Math.round(w / ratio);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(2, Math.max(1, (cw * dpr) / w));
  const pixelW = Math.round(w * scale);
  const pixelH = Math.round(h * scale);

  if (canvas.width !== pixelW || canvas.height !== pixelH) {
    canvas.width = pixelW;
    canvas.height = pixelH;
  }

  const tall = h > 850;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.fillStyle = STUDY_COLORS[studyIndex];
  c.fillRect(0, 0, w, h);

  const drawType = (
    text: string,
    x: number,
    y: number,
    size: number,
    fill: string,
    weight = 800,
    spacing = -0.06,
  ) => {
    c.fillStyle = fill;
    c.font = `${weight} ${size}px "Studio Display", Arial, sans-serif`;
    c.letterSpacing = `${size * spacing}px`;
    c.fillText(text, x, y);
  };

  const amount = STUDIES[studyIndex].value;

  if (studyIndex === 0) {
    const x0 = tall ? 1145 : 1125;
    const y0 = h * 0.49;
    const ink = '#21133a';

    for (let k = amount - 1; k >= 0; k--) {
      const u = k / (amount - 1);
      const a = u * 4.75 - 0.85 + 0.32 * Math.sin(t);
      const wave = Math.sin(u * 4.6 + t);
      const x = Math.max(
        x0 + (tall ? 335 : 362) * Math.cos(a) + wave * 32,
        (tall ? 781 : 713) +
          146 * Math.abs(Math.cos(a + 0.45 * Math.sin(2.6 * a + t) - 0.45)),
      );
      const y =
        y0 + (tall ? 345 : 220) * Math.sin(a) + Math.sin(2 * a + 0.5 + t) * 60;

      c.save();
      c.translate(x, y);
      c.rotate(a + 0.45 * Math.sin(2.6 * a + t) - 0.45);
      const r = 157 + 48 * Math.sin(u * 5.25 + 1.1 + t * 0.7);
      const grad = c.createLinearGradient(-r, -r * 0.15, r, r * 0.35);
      const shade = 258 + Math.round(29 * Math.sin(a * 2 + t));
      grad.addColorStop(0, '#19103b');
      grad.addColorStop(0.12, `hsl(${shade}, 88%, 48%)`);
      grad.addColorStop(0.3, '#bea0ff');
      grad.addColorStop(0.46, '#f6eeff');
      grad.addColorStop(0.59, '#8d5dff');
      grad.addColorStop(0.79, '#3f0ae0');
      grad.addColorStop(1, '#190e2c');

      c.fillStyle = grad;
      c.beginPath();
      c.ellipse(0, 0, r, r * (0.33 + 0.14 * Math.cos(4 * a - t)), 0, 0, TAU);
      c.fill();
      c.strokeStyle = '#210e3b';
      c.lineWidth = 2.7;
      c.stroke();
      c.restore();
    }

    const size = tall ? 209 : 193;
    drawType('After', 55, tall ? 285 : 230, size, ink, 790);
    drawType('image', 53, tall ? 478 : 405, size, ink, 790);
    drawStar(c, tall ? 572 : 539, tall ? 140 : 103, 27, 5.5, ink);
  } else if (studyIndex === 1) {
    const letters = 'TEMPO';
    const gap = amount;
    const cellW = (w - 96 - gap * 2) / 3;
    const cellH = (h - 96 - gap) / 2;

    for (let n = 0; n < 6; n++) {
      c.save();
      const x = 48 + (n % 3) * (cellW + gap);
      const y = 48 + Math.floor(n / 3) * (cellH + gap);
      c.translate(x + cellW / 2, y + cellH / 2);
      c.fillStyle = n === 4 ? '#f8f3ea' : '#1c181c';
      c.beginPath();
      c.roundRect(-cellW / 2, -cellH / 2, cellW, cellH, 17);
      c.fill();
      c.clip();
      c.translate(0, Math.sin(t * 2 + n * 0.55) * cellH * 0.11);
      if (n === 5) {
        const starScale = Math.min(cellW, cellH) / 300;
        c.scale(starScale, starScale);
        c.rotate(t * 0.8);
        drawStar(c, 0, 0, 114, 38, '#ff5427');
      } else {
        c.scale(cellW / 300, cellH / 300);
        c.textAlign = 'center';
        drawType(
          letters[n],
          -9,
          131,
          368,
          n === 4 ? '#19171c' : '#ff5427',
          850,
          -0.045,
        );
      }
      c.restore();
    }
  } else {
    c.save();
    c.translate(w * 0.735, h * 0.46);
    c.rotate(0.35 + t * 0.33);
    c.scale(1.15, 1.15);
    for (let j = 0; j < amount; j++) {
      c.rotate(TAU / amount);
      c.fillStyle = '#ff75b4';
      c.strokeStyle = '#201921';
      c.lineWidth = 3.5;
      c.beginPath();
      c.ellipse(
        222,
        0,
        198,
        60 + 18 * Math.sin(t * 2 + j * 0.4),
        0.24,
        0,
        TAU,
      );
      c.fill();
      c.stroke();
    }
    c.restore();

    c.save();
    c.translate(70, h * 0.75);
    c.rotate(-0.12);
    c.font = 'italic 210px Georgia';
    c.fillStyle = '#141412';
    c.letterSpacing = '-15px';
    c.fillText('Bloom', 0, 0);
    c.restore();
  }
}

function initMotionStudies() {
  const section = document.getElementById('motion-study');
  if (!section) return;

  const carousel = section.querySelector<HTMLElement>('[data-ms-carousel]');
  const track = section.querySelector<HTMLElement>('[data-ms-track]');
  const prevBtn = document.getElementById('ms-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('ms-next') as HTMLButtonElement | null;
  const playBtn = section.querySelector<HTMLButtonElement>('[data-ms-play]');
  const playPath = playBtn?.querySelector<SVGPathElement>('path') ?? null;
  const capCopy = section.querySelector<HTMLElement>('.ms-cap-copy');
  const capTitle = capCopy?.querySelector<HTMLElement>('h3') ?? null;
  const capTool = capCopy?.querySelector<HTMLElement>('p') ?? null;
  const howBtn = document.getElementById('ms-how') as HTMLButtonElement | null;
  const howSymbol = howBtn?.querySelector<HTMLElement>('span') ?? null;
  const breakBox = document.getElementById('ms-break');
  const breakTitle = breakBox?.querySelector<HTMLElement>('h3') ?? null;
  const breakBody = breakBox?.querySelector<HTMLElement>('p') ?? null;
  const settingLabel = breakBox?.querySelector<HTMLElement>('label span') ?? null;
  const settingOutput = breakBox?.querySelector<HTMLOutputElement>('output') ?? null;
  const settingInput = document.getElementById('ms-setting') as HTMLInputElement | null;

  const slotElements = SLOT_OFFSETS.map((offset) => ({
    offset,
    pane: section.querySelector<HTMLElement>(`[data-ms-slot="${offset}"]`),
    canvas: section.querySelector<HTMLCanvasElement>(`[data-ms-canvas="${offset}"]`),
  }));
  const centerCanvas =
    slotElements.find((slot) => slot.offset === 0)?.canvas ?? null;
  const nextSlotPane =
    slotElements.find((slot) => slot.offset === 1)?.pane ?? null;

  if (!carousel || !track || !centerCanvas || !nextSlotPane) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const studyTimes = [0, 0, 0];
  let index = 0;
  let frame = 0;
  let previousTime = 0;
  let resizeFrame = 0;
  let lastMeasuredSize = '';

  const getStepWidth = () => {
    const step = nextSlotPane.offsetLeft;
    return step > 0 ? step : carousel.clientWidth + 16;
  };

  const paintAll = () => {
    for (const { offset, canvas } of slotElements) {
      if (!canvas) continue;
      const studyIdx = modIndex(index + offset);
      drawStudy(canvas, studyIdx, studyTimes[studyIdx]);
    }
  };

  const setPlayState = (active: boolean) => {
    playPath?.setAttribute('d', active ? PAUSE_PATH : PLAY_PATH);
    playBtn?.setAttribute(
      'aria-label',
      active ? 'Pause motion study' : 'Play motion study',
    );
    playBtn?.setAttribute('aria-pressed', String(active));
  };

  const pause = () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    previousTime = 0;
    setPlayState(false);
  };

  const tick = (now: number) => {
    if (previousTime) {
      studyTimes[index] += Math.min(now - previousTime, 60) / 1000;
    }
    previousTime = now;
    drawStudy(centerCanvas, index, studyTimes[index]);
    frame = requestAnimationFrame(tick);
  };

  const syncMetadata = () => {
    const study = STUDIES[index];
    if (capTitle) capTitle.textContent = study.name;
    if (capTool) capTool.textContent = study.tool;
    if (breakTitle) breakTitle.textContent = study.title;
    if (breakBody) breakBody.textContent = study.body;
    if (settingLabel) settingLabel.textContent = study.prop;
    if (settingInput) {
      settingInput.min = String(study.min);
      settingInput.max = String(study.max);
      settingInput.value = String(study.value);
    }
    if (settingOutput) settingOutput.textContent = String(study.value);
    centerCanvas.setAttribute('aria-label', `${study.name} motion poster`);
  };

  const animateSlide = (dir: -1 | 1) => {
    const step = getStepWidth();
    const currentX = Number(gsap.getProperty(track, 'x')) || 0;
    const rawStartX = currentX + dir * step;
    const clampedStartX = Math.max(-2 * step, Math.min(2 * step, rawStartX));

    paintAll();

    if (reduce.matches) {
      gsap.killTweensOf(track);
      gsap.set(track, { x: 0 });
      return;
    }

    gsap.killTweensOf(track);
    gsap.set(track, { x: clampedStartX });
    gsap.to(track, {
      x: 0,
      duration: 0.48,
      ease: EASE.out,
      overwrite: true,
    });

    if (capCopy) {
      gsap.fromTo(
        capCopy,
        { opacity: 0.45, x: dir * 18 },
        {
          opacity: 1,
          x: 0,
          duration: 0.34,
          ease: EASE.out,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      );
    }
  };

  const changeStudy = (dir: -1 | 1) => {
    pause();
    index = modIndex(index + dir);
    syncMetadata();
    animateSlide(dir);
  };

  playBtn?.addEventListener('click', () => {
    if (frame) {
      pause();
      return;
    }
    setPlayState(true);
    previousTime = 0;
    frame = requestAnimationFrame(tick);
  });

  prevBtn?.addEventListener('click', () => changeStudy(-1));
  nextBtn?.addEventListener('click', () => changeStudy(1));

  let suppressPeekClick = false;

  // Click adjacent peeks to advance
  for (const { offset, pane } of slotElements) {
    if (!pane || offset === 0) continue;
    const dir: -1 | 1 = offset < 0 ? -1 : 1;
    pane.addEventListener('click', () => {
      if (suppressPeekClick) return;
      changeStudy(dir);
    });
  }

  // Smooth horizontal drag / swipe with pointer capture and velocity threshold
  let activePointerId: number | null = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBaseX = 0;
  let dragStartTime = 0;
  let dragLocked: 'none' | 'horizontal' | 'vertical' = 'none';
  let lastDragX = 0;

  const resetDragState = (pointerId?: number) => {
    if (pointerId !== undefined) {
      try {
        if (carousel.hasPointerCapture(pointerId)) {
          carousel.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }
    activePointerId = null;
    dragLocked = 'none';
    carousel.classList.remove('is-dragging');
  };

  carousel.addEventListener('pointerdown', (e) => {
    if (activePointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as Element | null)?.closest('.play')) return;

    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastDragX = e.clientX;
    dragStartTime = performance.now();
    dragLocked = 'none';
    dragBaseX = Number(gsap.getProperty(track, 'x')) || 0;
  });

  carousel.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointerId) return;
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      endDrag(e, true);
      return;
    }

    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;

    if (dragLocked === 'none') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragLocked = 'vertical';
        activePointerId = null;
        return;
      }
      dragLocked = 'horizontal';
      gsap.killTweensOf(track);
      carousel.classList.add('is-dragging');
      try {
        carousel.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unavailable
      }
    }

    if (dragLocked === 'horizontal') {
      lastDragX = e.clientX;
      if (!reduce.matches) {
        const step = getStepWidth();
        const clamped = Math.max(-step * 1.15, Math.min(step * 1.15, dragBaseX + dx));
        gsap.set(track, { x: clamped });
      }
    }
  });

  const snapTrackToRest = () => {
    if (reduce.matches) {
      gsap.set(track, { x: 0 });
    } else {
      gsap.to(track, {
        x: 0,
        duration: 0.36,
        ease: EASE.out,
        overwrite: true,
      });
    }
  };

  const endDrag = (e: PointerEvent, cancelled = false) => {
    if (e.pointerId !== activePointerId) return;
    const wasHorizontal = dragLocked === 'horizontal';
    const dx = (wasHorizontal ? lastDragX : e.clientX) - dragStartX;
    const elapsed = Math.max(1, performance.now() - dragStartTime);
    const velocity = dx / elapsed;

    resetDragState(e.pointerId);

    if (!wasHorizontal) return;

    suppressPeekClick = true;
    requestAnimationFrame(() => {
      suppressPeekClick = false;
    });

    const step = getStepWidth();
    const threshold = step * 0.22;

    if (!cancelled && (dx < -threshold || velocity < -0.22)) {
      changeStudy(1);
    } else if (!cancelled && (dx > threshold || velocity > 0.22)) {
      changeStudy(-1);
    } else {
      snapTrackToRest();
    }
  };

  carousel.addEventListener('pointerup', (e) => endDrag(e, false));
  carousel.addEventListener('pointercancel', (e) => endDrag(e, true));
  carousel.addEventListener('pointerleave', (e) => {
    if (e.pointerId === activePointerId && dragLocked === 'none') {
      resetDragState(e.pointerId);
    }
  });
  carousel.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === activePointerId) {
      endDrag(e, true);
    }
  });
  window.addEventListener('pointerup', (e) => endDrag(e, false));
  window.addEventListener('pointercancel', (e) => endDrag(e, true));
  window.addEventListener('blur', () => {
    if (activePointerId === null) return;
    const wasHorizontal = dragLocked === 'horizontal';
    resetDragState(activePointerId);
    if (wasHorizontal) snapTrackToRest();
  });

  // How it works toggle & slider
  const setBreakExpanded = (opening: boolean) => {
    if (!breakBox || !howBtn) return;
    howBtn.setAttribute('aria-expanded', String(opening));
    if (howSymbol) howSymbol.textContent = opening ? '−' : '+';
    animateDisclosure(
      breakBox,
      breakBox,
      opening,
      Boolean(breakBox.hidden),
      reduce.matches,
      () => {
        breakBox.hidden = false;
      },
      () => {
        breakBox.hidden = true;
      },
    );
  };

  howBtn?.addEventListener('click', () => {
    if (!breakBox) return;
    const isExpanded =
      !breakBox.hidden && !breakBox.classList.contains('is-closing');
    setBreakExpanded(!isExpanded);
  });

  settingInput?.addEventListener('input', (e) => {
    const val = Number((e.currentTarget as HTMLInputElement).value);
    STUDIES[index].value = val;
    if (settingOutput) settingOutput.textContent = String(val);
    drawStudy(centerCanvas, index, studyTimes[index]);
  });

  // Pause when offscreen or tab hidden
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
  }).observe(carousel);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  reduce.addEventListener('change', () => {
    if (reduce.matches) {
      gsap.killTweensOf(track);
      gsap.set(track, { x: 0 });
      if (breakBox) {
        gsap.killTweensOf(breakBox);
        if (breakBox.classList.contains('is-closing')) {
          breakBox.classList.remove('is-closing');
          breakBox.hidden = true;
        }
        gsap.set(breakBox, { clearProps: 'height,overflow,opacity' });
      }
    }
  });

  // Coalesced resize observer for crisp responsive canvas
  const middlePane = slotElements.find((s) => s.offset === 0)?.pane;
  if (middlePane) {
    new ResizeObserver(() => {
      const sizeKey = `${middlePane.clientWidth}x${middlePane.clientHeight}`;
      if (sizeKey === lastMeasuredSize) return;
      lastMeasuredSize = sizeKey;
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        paintAll();
      });
    }).observe(middlePane);
  }

  // Initial sync and font-ready repaint
  syncMetadata();
  paintAll();
  document.fonts?.load('800 90px "Studio Display"').then(paintAll);
  document.fonts?.ready.then(paintAll);
}

function setFaqExpanded(
  item: HTMLDetailsElement,
  opening: boolean,
  reduceMotion: boolean,
): void {
  const panel = item.querySelector<HTMLElement>('.faq-panel');
  if (!panel) {
    item.open = opening;
    return;
  }
  animateDisclosure(
    panel,
    item,
    opening,
    !item.open,
    reduceMotion,
    () => {
      item.open = true;
    },
    () => {
      item.open = false;
    },
  );
}

function initFooterAndFaq() {
  const faqSection = document.getElementById('faq');
  const faqItems = faqSection
    ? Array.from(faqSection.querySelectorAll<HTMLDetailsElement>('details'))
    : [];

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  faqItems.forEach((item) => {
    const summary = item.querySelector<HTMLElement>('summary');
    summary?.addEventListener('click', (e) => {
      e.preventDefault();
      const isExpanded = item.open && !item.classList.contains('is-closing');
      setFaqExpanded(item, !isExpanded, reduce.matches);
    });
  });

  reduce.addEventListener('change', () => {
    if (!reduce.matches) return;
    faqItems.forEach((item) => {
      const panel = item.querySelector<HTMLElement>('.faq-panel');
      if (panel) {
        gsap.killTweensOf(panel);
        gsap.set(panel, { clearProps: 'height,overflow,opacity' });
      }
      if (item.classList.contains('is-closing')) {
        item.classList.remove('is-closing');
        item.open = false;
      }
    });
  });

  document.querySelectorAll<HTMLElement>('[data-faq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.faq);
      const item = faqItems[idx];
      if (!item) return;
      const isExpanded = item.open && !item.classList.contains('is-closing');
      if (!isExpanded) {
        setFaqExpanded(item, true, reduce.matches);
      }
      const summary = item.querySelector<HTMLElement>('summary');
      try {
        summary?.focus({ preventScroll: true });
      } catch {
        summary?.focus();
      }
      item.scrollIntoView({
        behavior: reduce.matches ? 'instant' : 'smooth',
        block: 'center',
      });
    });
  });

  const topBtn = document.getElementById('ms-top');
  topBtn?.addEventListener('click', () => {
    if (reduce.matches) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    gsap.killTweensOf(window);
    gsap.to(window, {
      duration: 0.75,
      ease: EASE.inOut,
      scrollTo: { y: 0 },
    });
  });

  const signupForm = document.getElementById('signup') as HTMLFormElement | null;
  const emailInput = document.getElementById('email') as HTMLInputElement | null;
  const signupNote = document.getElementById('signup-note');

  signupForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (emailInput) emailInput.value = '';
    if (signupNote) {
      signupNote.textContent = 'Signup preview complete. No address was saved.';
    }
    signupForm.reset();
  });
}

initMotionStudies();
initFooterAndFaq();
