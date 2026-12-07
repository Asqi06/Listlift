# ListLift Design System: The Catalog Instrument

## Direction

ListLift is a measuring instrument for marketplace listings. Every channel has hard title caps, UTF-8 byte budgets, required facts, and claim rules. The interface should feel like a precise editorial instrument built around that work: warm paper stock, dense ink, one signal color, and ruler-like measurement details.

This is not a generic "AI SaaS" skin. No purple gradients, no glass panels, no floating orbs, no 3D blob illustrations, no sparkle icons. The futuristic quality comes from information design: exact numbers, live meters, serial labels, and product UI that looks like it belongs on a listing desk.

**Reading this as:** a B2B catalog tool for marketplace sellers, in a warm editorial instrument style, dial **ENERGY 2 / RHYTHM 3 / MOTION 2**.

## Design Dials

| Dial | Value | Reason |
|---|---|---|
| **ENERGY** | 2 | Confident and high-contrast, but calm enough for sellers comparing byte limits and prices. |
| **RHYTHM** | 3 | Asymmetric hero, full-width statement, pipeline diagram, ledger rows, editorial splits. Sections must not repeat one card-grid template. |
| **MOTION** | 2 | One orchestrated hero entrance, quiet scroll reveals, and hover transitions. No endless marquees, pulses, or floating decoration. |

## Identity: "The Measure"

The recurring motif is measurement. Character caps, byte budgets, and marketplace limits are the product's native language, so the interface uses them as its visual grammar:

- A title-cap ruler in the hero console, with ticks at 0, 60, 120, 200 characters.
- Mono readouts for every count, cap, and byte budget.
- Numbered section indexes (`01 / THE WORK`, `02 / THE PIPELINE`).
- Hairline rules and registration marks, not a decorative page-wide grid.
- One signal red used where a live value, primary action, or active state needs attention.

The motif is functional first. Remove the numbers and the design would lose its meaning, which is the point.

## Palette

| Role | Hex | Variable | Use |
|---|---|---|---|
| **Paper** | `#F4F1E7` | `--bg` | Page canvas |
| **Paper deep** | `#E9E5D8` | `--surface` | Tinted bands, secondary panels |
| **Panel** | `#FBF9F3` | `--elevated` | Cards, fields, floating surfaces |
| **Ink** | `#151512` | `--text-primary` | Text, ink panels |
| **Ink soft** | `#44433D` | `--text-secondary` | Body copy on paper |
| **Ink muted** | `#66655D` | `--text-muted` | Captions and metadata |
| **Signal** | `#C33A16` | `--primary` | Primary action, live value, active rule |
| **Signal deep** | `#9F2D0E` | `--primary-dark` | Hover and accent text on paper |
| **Pass** | `#1E6346` | `--success` | Valid, within limit, safe state |
| **Warn** | `#8A5306` | `--warning` | Near-limit, caution |
| **Fail** | `#A52A24` | `--danger` | Blocked, over-limit, error |

Core palette is paper, ink, and signal red. Green, amber, and red appear only as real state colors, never as decoration. One accent is used at the key moment per screen.

## Typography

| Role | Family | Reason |
|---|---|---|
| **Display** | Newsreader | Editorial authority and human warmth. A catalog voice, not a developer-tool default. |
| **UI** | DM Sans | Neutral, compact, highly legible at 13 to 16px. |
| **Data** | IBM Plex Mono | Character caps and byte counts are the product's data. Mono is functional here, not a terminal costume. |
| **Devanagari** | Noto Sans Devanagari | Required for Indian language output and seller-facing copy. |

Rules:
- H1 and H2 use Newsreader, weight 400 to 500, tight leading, optical sizing.
- Italic Newsreader marks the one emphasized phrase in a display line. Never more than one phrase per heading.
- H3 and UI headings use DM Sans 600.
- Labels are set in mono at 11 to 12px with 0.06em tracking, sentence case where possible. No wide-tracked uppercase slogans.
- Body copy stays at 15 to 17px with 1.55 to 1.65 leading.
- Tabular numerals are used for every limit, price, and count.

## Surface & Shape

- **Radius hierarchy:** controls 6px, cards 8px, large panels 10 to 12px, badges 3px. Pills are reserved for genuinely status-like controls, not every button.
- **Borders:** 1px hairlines in `rgba(21,21,18,0.16)` are the primary separation tool. Strong borders are used for focus and hierarchy.
- **Shadow:** flat by default. Shadow appears only on menus, dialogs, the mobile drawer, and the single featured pricing surface. Elevation is a functional marker, not a page-wide effect.
- **Ink panels:** used for the hero console, the primary CTA closer, the footer, and one featured plan. The contrast gives the page a spine without turning the whole site dark.

## Layout

- Container: 1180px max with 20px mobile and 32px desktop gutters.
- The homepage opens with a 7/5 split: editorial claim on paper, product console in ink.
- Section compositions vary: split, full-width statement, process rail, numbered list, data table, ledger, FAQ split.
- Components are built around the content: a marketplace has a cap row, a tool has a spec, a plan has a price and limits.
- Mobile collapses to one column with 44px minimum tap targets and no horizontal overflow.

## Motion

- Hero entrance: masked display lines rise; console fields settle in sequence. This mimics a spec sheet being laid down and focuses the eye on the sample listing.
- Scroll: headings and rows reveal once, 16 to 22px, 180 to 260ms. A single hairline may draw on scroll.
- Hover: border darkens, arrow block shifts, rows gain a subtle ink wash. No scale-bounce, no floating loops.
- `prefers-reduced-motion` removes all non-essential motion.
- No marquees. Logos are static, with real links.

## Component Rules

### Header
Solid paper, 1px bottom rule, sticky. Brand mark is a compact ink square with the ListLift cut. Navigation uses quiet links and one signal CTA. No glass. Mobile drawer is a solid paper sheet.

### Buttons
Primary: signal fill, white text, 6px radius, 44px minimum. Secondary: panel fill with a strong hairline. Ink: dark fill for use on paper bands. The primary CTA alone carries the square arrow block. Text is specific: "Create a free listing", "Audit a live URL", "Compare plans".

### Cards
Cards exist only where content has a card shape: a marketplace rule, a tool, a plan. Flat panel, hairline, 8px radius, no shadow. Interactive cards show a border and a 2px lift on hover.

### Data displays
Limits and counts use mono, tabular numerals, and a real state color. Meters show the limit and the used amount. No invented statistics, no fake dashboards.

### FAQ
Accordion rows with a square plus/minus control. First item may open. Every question is specific to ListLift.

### Footer
Ink panel with a large wordmark and an editorial link index. Not a four-column template. Legal line is small and complete.

## Copy Rules

- No em dash character.
- No "AI powered", "seamless", "revolutionary", "next generation", "supercharge".
- Every number has a real source in `PRODUCT.md` or `catalog.ts`. If it is a sample, the interface says so.
- CTAs name the action and the object.
- Headlines are short enough to read at a glance and specific enough that a competitor's name could not replace ListLift.
- Keep product facts intact: 9 marketplaces, 9 languages, 12 free browser tools, 8 KB extension, 3 runs per day, 250-byte Amazon budget, 200-character Flipkart cap, 150-character Meesho cap, 13 Etsy tags.

## Accessibility

- WCAG AA contrast in both light and dark themes.
- Every control is native or has an equivalent role, a visible focus ring, and a 44px touch target.
- All images carry dimensions and meaningful alt text. The hero photo is eager and high priority.
- Keyboard order follows the page. Menus and dialogs close with Escape.
- Reduced motion is respected globally.
