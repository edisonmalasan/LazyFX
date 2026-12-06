import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Flip } from 'gsap/Flip';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

let registered = false;

export const EASE = {
  out: 'lazyOut',
  inOut: 'lazyInOut',
  drawer: 'lazyDrawer',
  cinema: 'lazyCinema',
  snap: 'lazySnap',
} as const;

export function initGsap() {
  if (registered) return gsap;
  gsap.registerPlugin(
    ScrollTrigger,
    Flip,
    SplitText,
    CustomEase,
    DrawSVGPlugin,
    ScrollToPlugin,
  );
  CustomEase.create(EASE.out, '0.23, 1, 0.32, 1');
  CustomEase.create(EASE.inOut, '0.77, 0, 0.175, 1');
  CustomEase.create(EASE.drawer, '0.32, 0.72, 0, 1');
  CustomEase.create(EASE.cinema, '0.25, 0.46, 0.45, 0.94');
  CustomEase.create(EASE.snap, '0.22, 1.12, 0.32, 1');
  registered = true;
  return gsap;
}

export {
  gsap,
  ScrollTrigger,
  Flip,
  SplitText,
  CustomEase,
  DrawSVGPlugin,
  ScrollToPlugin,
};
