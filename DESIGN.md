# Socrate — Design System (Direction 1: Monograph & Museum Print)

## Aesthetic Thesis
Socrate is styled as a living digital monograph: luminous gallery ivory, crisp archival hairline rules, expressive high-contrast editorial serif typography with true italics, and four curated museum pigments. The layout stays calm and uncluttered for hours of study, while the landing page opens with a museum-lit 3D sculpture of matte travertine and unglazed ceramic stones.

## Typography
| Role | Family | Weights & Styles | Usage |
|---|---|---|---|
| Display / Headings | **Newsreader** | 400–600, optical size 6–72, **true italics** | `h1`, `h2`, `h3`, brand wordmark, italic emphasis words |
| Body / Reading / UI | **Source Serif 4** | 400–600, optical size 8–60, italics | Paragraphs, notes, controls, playlists, rubrics |
| Metadata / Code | **JetBrains Mono** | 400–500 | Timestamps, museum-placard catalog indices (`01`, `I`), code blocks, tabular counts |

## Colour Tokens & Accessible Contrast
All text tokens meet **WCAG AA (>= 4.5:1)** on both light ivory (`#FBF9F5`) and dark gallery ink (`#0D0F16`). Raw pigments are used for fills, rules, swatches, and 3D ceramic inlays; text on ivory uses the dedicated `*-ink` tokens (especially Ochre, where raw `#D49B2A` is reserved for fills/rules and `#8E610E` is used for text at **5.4:1** contrast).

| Token | Light (Museum Ivory) | Dark (Nocturnal Gallery) | Role |
|---|---|---|---|
| `--background` | `#FBF9F5` | `#0D0F16` | Page canvas |
| `--card` | `#FFFFFF` | `#131620` | Archival plates & panels |
| `--secondary` / `--muted` | `#F2EDE3` | `#1A1E2B` | Recessed strips & secondary fills |
| `--foreground` | `#14161D` | `#F3F0EA` | Primary ink |
| `--muted-foreground` | `#575B68` | `#9CA2B2` | Secondary ink (6.4:1 light) |
| `--border` | `#E3DDD0` | `#252A38` | 1px archival hairline rules |
| `--ultramarine` (`--primary`) | `#2146C7` (7.2:1) | `#6E8FFF` | Primary actions, foundations, skill tree |
| `--vermilion` / `--vermilion-ink` | `#D95338` / `#B43820` (5.8:1) | `#F27B63` | Readings, applied tier, roadmap, editorial accent |
| `--viridian` / `--viridian-ink` | `#0E8A7A` / `#0B6D60` (5.8:1) | `#32C4B0` | Embedded studio, videos, core tier, schedule |
| `--ochre` / `--ochre-ink` | `#D49B2A` / `#8E610E` (5.4:1) | `#E8B84E` | Spaced repetition, mastery tier, projects/review |

## Surfaces, Borders & Radii
- **Hairline borders:** `1px solid var(--border)` with zero heavy drop shadows.
- **Archival radii:** `--radius: 0.375rem` (6px) for crisp print-plate geometry.
- **Museum-placard metadata:** Monospace catalog numbers (`01`, `02`, `I`, `II`, `III`) and hairline dividers separate sections without nested card clutter.
- **Painterly colour wash:** Hero background uses a soft radial wash of Ultramarine, Viridian, and Ochre (`.socrate-hero-wash`); starter path cards carry a crisp `2px` pigment top rule.

## Motion
- Restrained, purposeful motion following Emil Kowalski's philosophy: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
- Tactile button press (`scale(0.97)`, 150ms), linked card lift (`-2px`, 180ms) gated to `(hover: hover) and (pointer: fine)`, zero scroll-triggered fade-ins, full `prefers-reduced-motion` support.

## 3D Scene Art Direction (`SocrateScene3D.tsx`)
- **Materials:** Procedural matte travertine & unglazed ceramic grain (inline 2D canvas bump/roughness texture) with brushed Ultramarine & Viridian pigment bands, a warm Vermilion ceramic apex stone, and a thin Ochre meridian ring.
- **Orbiting artifacts:** Paper-thin archival exhibition spec-cards (`0.032` depth) with crisp pigment top rules and miniature editorial line bars.
- **Lighting:** Warm overhead museum track key light, soft gallery ambient bounce, and gentle rim separation.
