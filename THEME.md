# Solvera Retail Mobile — Theme & Typography

Source of truth: `src/theme.js`. Everything below is generated from that file — if you change a value there, update this doc.

## How theming works

- `ThemeProvider` wraps the app and resolves one of three modes: `system` (default), `light`, `dark`.
- The chosen mode is persisted in `SecureStore` under `solvera_appearance_mode_v1` (web uses `localStorage`).
- Components read colors via `const theme = useTheme();` — never hardcode palette colors in screens.
- Mode switching uses `const { themeMode, setThemeMode } = useAppearance();`

```js
import { useTheme, useAppearance, fontFamily } from "../theme";

const theme = useTheme();                 // resolved palette (light or dark)
<View style={{ backgroundColor: theme.surface }} />
<Text style={{ color: theme.text, fontFamily: fontFamily.semibold }} />
```

## Color palette

### Light mode

| Token | Hex | Typical use |
|---|---|---|
| `page` | `#F5F7F8` | App background / screen canvas |
| `surface` | `#FFFFFF` | Cards, sheets, elevated panels |
| `field` | `#FFFFFF` | Text inputs, chip backgrounds |
| `text` | `#10243B` | Primary text |
| `textSoft` | `#1E344F` | Secondary/emphasized text |
| `muted` | `#64748B` | Hints, captions, timestamps |
| `primary` | `#15966B` | Buttons, active states, links |
| `primaryDark` | `#08734F` | Text/icons on light green fills |
| `soft` | `#DDF3E9` | Selected chip background, subtle highlights |
| `onPrimary` | `#FFFFFF` | Text/icons on `primary` buttons |
| `coral` | `#FF6B6B` | Destructive actions, errors, alerts |
| `warning` | `#E3A63A` | Warnings, pending states |
| `border` | `rgba(16,36,59,0.12)` | Card borders, dividers, input outlines |

### Dark mode

| Token | Hex | Typical use |
|---|---|---|
| `page` | `#07110E` | App background |
| `surface` | `#0E1D18` | Cards, sheets |
| `field` | `#0B1914` | Inputs, chips |
| `text` | `#E6F2EC` | Primary text |
| `textSoft` | `#BED4C8` | Secondary text |
| `muted` | `#8FA69A` | Hints, captions |
| `primary` | `#3FD8A2` | Buttons, active states (brighter for dark bg) |
| `primaryDark` | `#2DBE8C` | Text/icons on green fills |
| `soft` | `#152D24` | Selected chip background |
| `onPrimary` | `#07110E` | Text/icons on `primary` buttons (dark on bright green) |
| `coral` | `#FF7878` | Destructive/errors |
| `warning` | `#E3A63A` | Warnings (same in both modes) |
| `border` | `rgba(230,242,236,0.13)` | Borders/dividers |

### Semantic color recipes already in use

- **Error / 403 boxes:** `coral` text on `` `${theme.coral}10` `` background, border `` `${theme.coral}55` ``
- **Danger pill:** text `theme.coral` on `` `${theme.coral}18` ``
- **Violet pill** (leave types, special badges): `#6D28D9` text on `#6D28D91A` — hardcoded, no theme token
- **Selected chip:** border `theme.primary`, background `theme.soft`, text `theme.primaryDark`
- **Unselected chip:** border `theme.border`, background `theme.field`, text `theme.text`
- **QR scanner overlay:** white text `#fff` on camera; QR card itself uses a literal `#fff` background (required — QR needs contrast)

## Typography

Two font families are bundled via `@expo-google-fonts`:

| Family | Source | Weights loaded | `fontFamily` keys |
|---|---|---|---|
| SolveraJakarta (Latin) | Plus Jakarta Sans | 400, 500, 600, 700, 800 | `regular`, `medium`, `semibold`, `bold`, `extraBold` |
| SolveraMyanmar | Noto Sans Myanmar | 400, 500, 600, 700 | `myanmar`, `myanmarMedium`, `myanmarSemiBold`, `myanmarBold` |

```js
<Text style={{ fontFamily: fontFamily.semibold, fontSize: 14, color: theme.text }} />
<Text style={{ fontFamily: fontFamily.myanmar, fontSize: 14 }} />   // Myanmar script text
```

### Weight usage conventions

| Weight key | Typical use |
|---|---|
| `extraBold` | Screen titles (20–24px), big stat numbers |
| `bold` | Card titles, list item names, button labels |
| `semibold` | Section headers (12–13px), labels, pills |
| `medium` | Body text in lists, secondary emphasis |
| `regular` | Captions, timestamps, hints (usually `muted`) |

### Common font sizes

- Screen title: `fontSize: 20–24`, `extraBold`
- Section header: `fontSize: 13–14`, `bold`/`semibold`, color `textSoft`
- List item title: `fontSize: 13–14`, `semibold`/`bold`
- Body/caption: `fontSize: 11–13`, `regular`/`medium`, color `muted` or `textSoft`
- Stat numbers: `fontSize: 17–18`, `extraBold`

## Shape & spacing

- `radius.field = 12` — inputs, small buttons
- `radius.card = 16` — cards (most screens use 12–17 inline; there is no enforced scale)
- Common radii in practice: chips/buttons `8–12`, cards `12–17`, pills `99`, avatars `20–24`
- Spacing rhythm: screen padding `16`, card inner padding `10–14`, section gaps `8–14`, `marginBottom: 8` between list cards

## Hardcoded colors to watch when restyling

These exist outside the palette — search before a redesign:

- `#6D28D9` / `#6D28D91A` — violet pill (TeamUi `Pill` tone `"violet"`)
- `#fff` — QR code card, camera overlay text, Switch thumb
- `#000` — camera scanner background
- `#ff8a80` — scanner error text
- `#D6A632`, `#C85A5A`, `#FFD2CB`, `#B9F2D8` — one-off chart/status colors in sales screens
- `rgba(0,0,0,.55)` — sheet scrim

## Quick checklist for a UI update

1. Change values in `src/theme.js` `palettes` — both `light` and `dark`.
2. Grep for hardcoded hex values (`grep -rn "#[0-9A-Fa-f]" src app`) and decide if they should become tokens.
3. Font changes go in `fontAssets` + the `@expo-google-fonts/*` imports; keep the `fontFamily` keys stable so screens don't need edits.
4. Update this document.
