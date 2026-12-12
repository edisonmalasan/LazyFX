import { EASE, ScrollTrigger, gsap, initGsap } from './gsapConfig';

initGsap();

function setupGallery(section: HTMLElement) {
  const pin = section.querySelector<HTMLElement>('.pg-pin')!;
  const backdrop = section.querySelector<HTMLElement>('.pg-backdrop')!;
  const shell = section.querySelector<HTMLElement>('.pg-frame-shell')!;
  const header = section.querySelector<HTMLElement>('.pg-header')!;
  const viewport = section.querySelector<HTMLElement>('.pg-viewport')!;
  const track = section.querySelector<HTMLElement>('.pg-track')!;
  const cards = Array.from(section.querySelectorAll<HTMLElement>('.pg-card'));
  const emblems = cards.map((card) => card.querySelector<HTMLElement>('.pg-emblem')!);
  const metas = cards.map((card) => card.querySelector<HTMLElement>('.pg-card-meta')!);
  const progressBar = section.querySelector<HTMLElement>('.pg-progress-bar');
  const prevBtn = section.querySelector<HTMLButtonElement>('[data-pg-prev]');
  const nextBtn = section.querySelector<HTMLButtonElement>('[data-pg-next]');

  // Mobile / reduced-motion horizontal rail controls
  const updateArrows = () => {
    if (!prevBtn || !nextBtn) return;
    prevBtn.disabled = viewport.scrollLeft <= 4;
    nextBtn.disabled =
      viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 4;
  };
  if (prevBtn && nextBtn) {
    const scrollByCard = (dir: -1 | 1) => {
      const step = (cards[0]?.getBoundingClientRect().width ?? 300) + 20;
      viewport.scrollBy({
        left: dir * step,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    };
    prevBtn.addEventListener('click', () => scrollByCard(-1));
    nextBtn.addEventListener('click', () => scrollByCard(1));
    viewport.addEventListener('scroll', updateArrows, { passive: true });
    new ResizeObserver(updateArrows).observe(viewport);
    updateArrows();
  }

  // Keep non-pinned horizontal rail focus visible within scroll viewport
  viewport.addEventListener('focusin', (event) => {
    if (section.classList.contains('is-cinematic')) return;
    const card = (event.target as Element | null)?.closest<HTMLElement>('.pg-card');
    if (!card) return;
    const vpRect = viewport.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const margin = 16;
    if (cardRect.left < vpRect.left + margin) {
      viewport.scrollLeft += cardRect.left - (vpRect.left + margin);
    } else if (cardRect.right > vpRect.right - margin) {
      viewport.scrollLeft += cardRect.right - (vpRect.right - margin);
    }
  });

  // Responsive GSAP matchMedia: cinematic pinned scroll on desktop, clean rail on mobile/reduced motion
  const mm = gsap.matchMedia();

  mm.add(
    '(min-width: 850px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)',
    () => {
      section.classList.add('is-cinematic');
      let focusedCard: HTMLElement | null = null;

      const syncFocusedCard = (animateReset = false) => {
        if (!section.classList.contains('is-cinematic')) return;
        if (!focusedCard || !viewport.contains(document.activeElement)) {
          focusedCard = null;
          if (animateReset) {
            gsap.to(track, {
              x: 0,
              duration: 0.22,
              ease: EASE.out,
              overwrite: 'auto',
            });
          } else {
            gsap.killTweensOf(track);
            gsap.set(track, { x: 0 });
          }
          return;
        }

        const vw = window.innerWidth;
        const margin = Math.min(32, vw * 0.04);
        const currentTrackX = Number(gsap.getProperty(track, 'x')) || 0;
        const cardRect = focusedCard.getBoundingClientRect();
        const unshiftedLeft = cardRect.left - currentTrackX;
        const unshiftedRight = cardRect.right - currentTrackX;

        let targetTrackX = 0;
        if (unshiftedLeft < margin) {
          targetTrackX = margin - unshiftedLeft;
        } else if (unshiftedRight > vw - margin) {
          targetTrackX = vw - margin - unshiftedRight;
        }

        gsap.killTweensOf(track);
        gsap.set(track, { x: targetTrackX });
      };

      const onViewportFocusIn = (event: FocusEvent) => {
        const card = (event.target as Element | null)?.closest<HTMLElement>('.pg-card');
        if (!card) return;
        focusedCard = card;
        syncFocusedCard(false);
      };

      const onViewportFocusOut = () => {
        queueMicrotask(() => {
          if (!viewport.contains(document.activeElement)) {
            focusedCard = null;
            syncFocusedCard(true);
          }
        });
      };

      viewport.addEventListener('focusin', onViewportFocusIn);
      viewport.addEventListener('focusout', onViewportFocusOut);

      const getMetrics = () => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const cardW = cards[0].offsetWidth;
        const cardH = cards[0].offsetHeight;
        const shellW = shell.offsetWidth;
        const shellH = shell.offsetHeight;

        // 3x2 mosaic inside the framed suite card
        const mosaicScale = Math.min(
          (shellW - 96) / (3 * cardW + 44),
          (shellH - 124) / (2 * cardH + 28),
          0.66,
        );
        const mosaicColGap = cardW * mosaicScale + 20;
        const mosaicRowGap = cardH * mosaicScale + 18;
        const mosaicCenterY = 26;

        // Filmstrip dimensions during horizontal pan
        const stripScale = Math.min(1, (vh * 0.62) / cardH);
        const stripGap = Math.max(28, vw * 0.038);
        const stripStride = cardW * stripScale + stripGap;
        const totalPan = stripStride * (cards.length - 1);

        // Final settled 6-across lockup
        const lockupScale = Math.min(
          (Math.min(vw * 0.92, 1340) - 5 * 14) / (6 * cardW),
          0.56,
        );
        const lockupStride = cardW * lockupScale + 14;

        return {
          mosaicScale,
          mosaicColGap,
          mosaicRowGap,
          mosaicCenterY,
          stripScale,
          stripStride,
          totalPan,
          lockupScale,
          lockupStride,
        };
      };

      // Center all cards around (0, 0) via xPercent/yPercent
      gsap.set(cards, { xPercent: -50, yPercent: -50 });
      gsap.set(header, { autoAlpha: 0, y: 18 });
      gsap.set(backdrop, { opacity: 0 });
      gsap.set(shell, { scale: 1, opacity: 1 });
      gsap.set(metas, { opacity: 0.92 });
      gsap.set(emblems, { scale: 1.06, xPercent: -3 });

      // Position cards in initial 3x2 mosaic
      const applyMosaicPositions = () => {
        const m = getMetrics();
        cards.forEach((card, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          gsap.set(card, {
            x: (col - 1) * m.mosaicColGap,
            y: (row - 0.5) * m.mosaicRowGap + m.mosaicCenterY,
            scale: m.mosaicScale,
          });
        });
      };
      applyMosaicPositions();

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate: () => {
          syncFocusedCard(false);
        },
        scrollTrigger: {
          trigger: section,
          pin,
          start: 'top top',
          end: '+=240%',
          scrub: 0.6,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          refreshPriority: 0,
          onRefreshInit: () => {
            applyMosaicPositions();
          },
          onRefresh: () => {
            syncFocusedCard(false);
          },
          onUpdate: (self) => {
            if (progressBar) {
              gsap.set(progressBar, { scaleX: self.progress });
            }
          },
        },
      });

      // Phase 0 (0 -> 0.10): brief hold at readable 3x2 LazyFX Suite showcase
      tl.to({}, { duration: 0.1 });

      // Phase 1 (0.10 -> 0.34): camera dives in; outer suite frame expands and dissolves
      tl.to(
        shell,
        {
          scale: 1.24,
          opacity: 0,
          duration: 0.24,
          ease: EASE.cinema,
        },
        0.1,
      );
      tl.to(
        backdrop,
        {
          opacity: 1,
          duration: 0.22,
          ease: 'power1.inOut',
        },
        0.14,
      );

      // Phase 2 (0.14 -> 0.40): 3x2 mosaic unfolds cleanly into wide horizontal filmstrip (zero row overlap)
      cards.forEach((card, i) => {
        const isBottomRow = i >= 3;
        // Horizontal spread moves smoothly out first so bottom-row cards clear top-row cards cleanly
        tl.to(
          card,
          {
            x: () => {
              const m = getMetrics();
              return (i - 1) * m.stripStride;
            },
            scale: () => getMetrics().stripScale,
            duration: 0.26,
            ease: isBottomRow ? 'power2.out' : EASE.inOut,
          },
          0.14,
        );
        tl.to(
          card,
          {
            y: 12,
            duration: isBottomRow ? 0.2 : 0.24,
            ease: isBottomRow ? 'power2.inOut' : EASE.inOut,
          },
          isBottomRow ? 0.2 : 0.14,
        );
      });

      // Phase 3 (0.40 -> 0.78): editorial horizontal pan across all 6 plugin identities + subtle emblem parallax
      cards.forEach((card, i) => {
        tl.to(
          card,
          {
            x: () => {
              const m = getMetrics();
              return (i - 1) * m.stripStride - m.totalPan * 0.65;
            },
            duration: 0.38,
            ease: 'power1.inOut',
          },
          0.4,
        );
      });
      tl.to(
        emblems,
        {
          xPercent: 3,
          duration: 0.38,
          ease: 'none',
        },
        0.4,
      );

      // Phase 4 (0.78 -> 0.96): settle into balanced 6-plugin ecosystem lockup + reveal editorial headline
      cards.forEach((card, i) => {
        tl.to(
          card,
          {
            x: () => {
              const m = getMetrics();
              return (i - 2.5) * m.lockupStride;
            },
            y: 52,
            scale: () => getMetrics().lockupScale,
            duration: 0.18,
            ease: EASE.inOut,
          },
          0.78,
        );
      });
      tl.to(
        emblems,
        {
          scale: 1,
          xPercent: 0,
          duration: 0.18,
          ease: EASE.out,
        },
        0.78,
      );
      tl.to(
        backdrop,
        {
          opacity: 0.45,
          duration: 0.18,
          ease: 'power1.out',
        },
        0.78,
      );
      tl.to(
        header,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.14,
          ease: EASE.out,
        },
        0.82,
      );

      // Brief settle hold (0.96 -> 1.0)
      tl.to({}, { duration: 0.04 });

      return () => {
        viewport.removeEventListener('focusin', onViewportFocusIn);
        viewport.removeEventListener('focusout', onViewportFocusOut);
        section.classList.remove('is-cinematic');
        gsap.set([track, cards, emblems, metas, shell, backdrop, header], {
          clearProps: 'all',
        });
      };
    },
  );

  // Guard against late plugin reference elimination
  void ScrollTrigger;
}

document
  .querySelectorAll<HTMLElement>('[data-plugin-gallery]')
  .forEach(setupGallery);
