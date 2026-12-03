# LazyFX Studio motion specification

These values describe the running review implementation at commit `61ee901`.

| Interaction | Mapping |
| --- | --- |
| Studio scene | Desktop starts at 850 px wide and 600 px high with ordinary motion enabled. A sticky viewport sits inside a 265 vh section. Progress is the distance scrolled through the section divided by section height minus viewport height, clamped to 0–1. |
| Editor entrance and hold | The workspace remains at natural scale through 12% progress. Between 12% and 48%, scale increases to 1.85. |
| Artwork handoff | The print enters between 44% and 58%. The editor fades between 50% and 60%. The composition’s SVG screen matrix supplies the initial position and scale of the print artwork. |
| Print settlement | Between 50% and 92%, the artwork moves from the measured editor coordinates to the print bounds. The caption appears with the same progress. The scroll phases use smoothstep, 3t² − 2t³. |
| Reverse navigation | Reverse scrolling retraces the sequence. Edit composition returns to the editor while keeping the visitor’s arrangement. |
| Compact and reduced-motion views | Workspace and print appear in document order. The user can operate both without completing the pinned sequence. |
| Source reel | Form rotation and scale alternate over six seconds with ease-in-out and independently offset starting phases. The pause button freezes the current pose. |
| Layer arrangement | Pointer selection of an arrangement interpolates the piece transform over 250 ms. The curve is cubic-bezier(.22,.61,.36,1). Keyboard changes and reduced-motion mode settle immediately. |
| Timeline | The four-second composition exposes 24 frames per second. Playback, scrubbing and frame stepping share its playhead. Preview magnification leaves the print framing independent. |

The scroll and docking implementation is in [studio.ts](../../src/scripts/studio.ts). Responsive conditions and local transitions are in [studio.css](../../src/styles/studio.css).
