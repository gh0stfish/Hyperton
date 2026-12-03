# Visual language: comic book

Hyperton looks like a printed comic. The goal is that every screen could be a panel.

- **Ink:** `--hx-ink` outlines panels, buttons and portraits with 2–3px strokes. Shadows are hard offsets
  (`3px 3px 0 ink`), never soft blurs.
- **Panels:** nearly square corners (`--radius` is 5px; in-world panels use 4px). Phone apps keep rounded
  corners because they sit on an in-world phone.
- **Paper:** pages sit on a halftone dot screen (`--hx-halftone`). Big moments get a speed-burst or starburst
  (title cover, call screen, city events).
- **Lettering:**
  - Headings use **Bangers** through the `Hx Comic` face, scaled by 112% so it stays legible at UI sizes.
  - Body text is **Inter Tight**.
  - Small tracked labels are **JetBrains Mono**.
  - All fonts are self-hosted with Fontsource.
- **Colour:** red `--primary` for the one main action, yellow `--gold` for highlights and caption boxes,
  cyan for data, cream `#fffdf3` for speech bubbles.
- **Themes:**
  - The dark theme is "night edition" navy.
  - `.hx-light` is "newsprint": cream paper and navy ink, with the same red, yellow and cyan.
- **Buttons:** ink outline and offset shadow. They lift a pixel on hover and press flat into the page when
  clicked.
- **Conversations:** speech bubbles with tails (them on the left in cream, you on the right in yellow). Results
  appear as tilted blue caption boxes.
- **Icons:** [lucide](https://lucide.dev) line icons, tinted per meaning. There are no emojis. Old emoji ids
  in data are mapped to icons by `Glyph`.
- **Motion:** small pops and wobbles only. The title starburst stops spinning under
  `prefers-reduced-motion`.
