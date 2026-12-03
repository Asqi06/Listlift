# ListLift Design System — Premium Dark Glassmorphism (SellerMitra-Inspired, Unslopped)

## Direction
- **Product**: Photo-to-listing workshop software for Indian and global marketplace sellers — drop one product photo to generate rule-checked titles, bullets, tags, and HSN/GST pricing across 9 marketplaces in 9 languages, then fill live seller portals in 1 click.
- **Character**: Premium, technical, trustworthy, high-energy but refined. A pro tool that feels like a modern dev platform.
- **World**: Dark-first glassmorphism with cyan/emerald/amber gradients, razor-sharp typography, micro-interactions that feel instantaneous. Every surface has depth.
- **Moments**:
  1. **Hero Portal** — Gradient headline, live demo preview, magnetic CTA, trust badges
  2. **Feature Grid** — Glass cards with gradient icon backgrounds, hover lift + glow
  3. **Interactive Proof** — Tabbed marketplace preview with live ScoreRing, auto-advance carousel
  4. **Persona Selector** — 3 premium cards with gradient accents, magnetic hover
  5. **Pricing** — Tier cards with glow, credit packs, ROI calculator
  5. **Conversion Closer** — Ambient gradient orb, dual magnetic CTAs

## Design Dials (Locked)
- **ENERGY**: 3/10 — Bold, premium, high-contrast
- **RHYTHM**: 2/10 — Consistent card grid, varied section backgrounds
- **MOTION**: 2/10 — Micro-interactions (hover lift, magnetic, shimmer), no scroll-jacking

## Color Palette (Dark-First, Premium)

| Role | Hex | CSS Variable | Usage |
|------|-----|--------------|-------|
| **Background Deep** | `#0A0C1E` | `--bg-deep` | Page background |
| **Background Card** | `#0F1219` | `--bg-card` | Cards, panels |
| **Background Elevated** | `#161C3D` | `--bg-elevated` | Modals, dropdowns |
| **Border Subtle** | `#1E293B` | `--border-subtle` | Card borders |
| **Border Accent** | `#3B82F6` | `--border-accent` | Focus, active states |
| **Text Primary** | `#F1F5F9` | `--text-primary` | Headlines |
| **Text Secondary** | `#94A3B8` | `--text-secondary` | Body copy |
| **Text Muted** | `#64748B` | `--text-muted` | Captions, meta |
| **Primary Blue** | `#3B82F6` | `--primary` | Primary actions, links |
| **Primary Light** | `#60A5FA` | `--primary-light` | Hover, gradients |
| **Primary Dark** | `#2563EB` | `--primary-dark` | Active states |
| **Cyan Accent** | `#06B6D4` | `--cyan` | Gradients, highlights |
| **Emerald Success** | `#10B981` | `--emerald` | Success, positive |
| **Amber Warning** | `#F59E0B` | `--amber` | Warnings, credit packs |
| **Rose Error** | `#F43F5E` | `--rose` | Errors, destructive |
| **Gradient Start** | `#3B82F6` | `--grad-start` | Primary gradient |
| **Gradient Mid** | `#06B6D4` | `--grad-mid` | Primary gradient |
| **Gradient End** | `#10B981` | `--grad-end` | Primary gradient |

## Typography
- **Display Headlines**: `Space Grotesk` (700, -0.02em tracking) — gradient text capable
- **UI Headings**: `Space Grotesk` (600, -0.01em tracking)
- **Body**: `Inter` (400/500, 1.6 line-height) — clean, readable
- **Mono/Numbers**: `JetBrains Mono` (tabular-nums) — metrics, prices, SKUs
- **Devanagari**: `Noto Sans Devanagari` (400/500/600) paired with Inter

## Spacing & Sizing
- **Base Unit**: 4px (`--space-1: 4px` through `--space-20: 80px`)
- **Container**: `max-w-7xl` (1280px) / `max-w-6xl` (1152px) for content
- **Border Radius**: `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 16px`, `--radius-xl: 24px`, `--radius-full: 9999px`
- **Shadows**: `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl`, `--shadow-glow` (colored)

## Motion Tokens
```css
--duration-fast: 150ms;
--duration-normal: 200ms;
--duration-slow: 300ms;
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
```

## Component Patterns (Unslopped)

### Buttons
- **Primary**: Gradient `from-primary to-primary-light`, `rounded-xl`, `hover:scale-105`, `shadow-glow-primary`
- **Secondary**: `bg-white/5`, `border-white/10`, `hover:bg-white/10`, `backdrop-blur-xl`
- **Ghost**: `text-text-secondary`, `hover:text-primary`, `hover:bg-white/5`
- **All**: `transition-all duration-200`, `focus-visible:ring-2 focus-visible:ring-primary`

### Cards (Glassmorphism)
```css
.card-glass {
  background: rgba(15, 18, 25, 0.8);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(30, 41, 59, 0.6);
  border-radius: 16px;
  transition: all 300ms cubic-bezier(0.16, 1, 0.3, 1);
}
.card-glass:hover {
  border-color: rgba(59, 130, 246, 0.4);
  box-shadow: 0 20px 40px rgba(0,0,0,0.4), 0 0 0 1px rgba(59,130,246,0.1);
  transform: translateY(-4px);
}
```

### Gradients
- **Text Gradient**: `bg-gradient-to-r from-primary via-cyan to-emerald bg-clip-text text-transparent`
- **Border Gradient**: `border-gradient` via pseudo-element
- **Orb**: `radial-gradient(ellipse at center, var(--primary)/0.15, transparent 70%)`

### Trust Signals
- Animated ping rings for "live" status
- Gradient badges with icons
- Live counters with stagger entrance

## Icon System
- **Library**: Lucide React (consistent 2px stroke, 24×24)
- **Sizes**: `w-4 h-4` (inline), `w-5 h-5` (buttons), `w-6 h-6` (features), `w-8 h-8` (hero)
- **Colors**: `text-primary`, `text-text-secondary`, gradient when in colored containers

## Accessibility (Non-Negotiable)
- WCAG AA contrast on all text (4.5:1 minimum)
- `prefers-reduced-motion` disables all animations
- Focus visible on all interactive elements
- Semantic HTML, ARIA labels, keyboard navigation
- No color-only meaning

## Anti-Slop Rules (Enforced)
- No fake stats/testimonials — only real data or `[DATA]` placeholders
- No generic "AI-powered" badges — specific claims only
- No template layouts — each section serves content
- No emoji icons — Lucide only
- No nested cards — flat hierarchy
- Every animation has a UX purpose