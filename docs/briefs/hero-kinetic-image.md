# Image brief: hero headline characters

**Role.** Image. **Spec.** [Hero headline kinetic typography intro](../SPEC.md#feature-hero-headline-kinetic-typography-intro), Visual ingredients and Legibility rule. **Rounds.** At most two revision rounds.

## Goal

Four small, original LazyFX characters. Each one's body forms a single letter of the hero headline "Less repetition. More motion.", so the word stays readable while the character stands in for that letter for about half a second.

## The four characters

| File | Letter | Pose |
| --- | --- | --- |
| `char-L.webp` | "L" in "Less" | Leaning back on its heels. The upright body is the stem, and the outstretched legs and feet form the foot of the L. |
| `char-p.webp` | "p" in "repetition." | The stem is a long body and leg, and a round belly forms the bowl. It looks cheerful and slightly smug. |
| `char-M.webp` | "M" in "More" | Both arms raised in a big stretch. The arms and body trace the M's peaks and valley. |
| `char-i.webp` | "i" in "motion." | A slim body is the stem, and a floating round head is the dot. A small hop pose. |

## Style

- Flat, hand-drawn line art with a slightly wobbly ink outline in Ink `#19171c`, about 6 % of the character's height.
- Fills from the LazyFX plugin palette only: `#00afff`, `#783fed`, `#f4ff70` and `#dad0ff`. Use one main fill per character, and vary it across the four.
- Simple faces: two dot eyes and a small mouth. No text, logos or extra props.
- One family: the four must look drawn by the same hand.
- Original work. They must not resemble any existing brand's mascot or character.

## Delivery

- Transparent background. Crop tightly to the letter's bounding box, with the character's proportions close to the same letter in a heavy grotesk at weight 800.
- WebP with alpha, 400 px tall, at most 15 KB each. Also send a PNG master at 1200 px tall.
- Put the files in `apps/storefront/public/studio/hero/` on branch `feat/hero-kinetic-type`. Do not change any other file.

## Acceptance

- At 64 px tall, on both a light (`#f5f2eb`) and a dark (`#19171c`) background, each character reads at a glance as its letter.
- Size and transparency meet the delivery list.
- Return: pass or fail, the file list with sizes, and any round you could not complete.
