# Full-App Translation Guide (English ⇄ မြန်မာ)

Goal: when the user picks **မြန်မာ** in Settings → Language (or the sidebar),
every screen shows Burmese. English remains the fallback.

The infrastructure is already in place (`src/i18n/index.js`, locale files,
`LanguageSwitcher`, `/(app)/language`, General settings → Language tab).
What remains is converting each screen's hardcoded strings to `t()` calls.

---

## The two rules

Every user-visible string in a screen needs **both** of these changes:

1. **Text** → `t("namespace.key", { defaultValue: "English text" })`
2. **Font** → `fontFamily.medium` → `ff.medium` (from `useT()`)

Rule 2 matters because the app's English fonts (Jakarta) cannot render
Burmese script. `ff` automatically swaps to the Myanmar fonts when the
language is `mm` and is a no-op for English.

---

## Step 1 — Import the helper

`src/i18n/useT.js` is already written. In each screen file add:

```js
import { useT } from "../../src/i18n/useT";   // adjust the depth to the file
```

Then inside the component:

```js
const { t, ff, isMm } = useT();
```

---

## Step 2 — Convert strings

### Simple label

```jsx
// before
<Text style={text(15, theme.text)}>Dashboard</Text>

// after
<Text style={text(15, theme.text, ff.semibold)}>{t("dashboard.title", { defaultValue: "Dashboard" })}</Text>
```

### With a variable (interpolation)

```jsx
// before
<Text>Sale {sale.receipt_number}</Text>

// after — value in locale file: "Sale {{number}}"
<Text>{t("sales.saleNumber", { number: sale.receipt_number, defaultValue: "Sale {{number}}" })}</Text>
```

### Buttons / alerts / error messages

Same pattern anywhere a string is shown or passed to `Alert.alert`:

```js
Alert.alert(
  t("common.error", { defaultValue: "Error" }),
  t("sales.saveFailed", { defaultValue: "Could not save the sale." })
);
```

### `defaultValue` — why it matters

`defaultValue` is the English text shown when the key is missing. This lets
you convert a screen **without touching `en.json`** — English keeps working,
and you only add Burmese to `mm.json`. When a key already exists in both
locale files (the 175 shipped keys under `common.*`, `auth.*`, `dashboard.*`,
`products.*`, `orders.*`, `inventory.*`, `logistics.*`, `customers.*`,
`settings.*`, `errors.*`), call `t("common.save")` with no `defaultValue`.

---

## Step 3 — Convert fonts

Most screens define a local helper like:

```js
const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({
  color, fontSize: size, fontFamily: family,
});
```

**Option A (recommended, smallest diff):** change the default to `ff.medium`
and swap every `fontFamily.X` call site to `ff.X`:

```js
const text = (size = 13, color = theme.text, family = ff.medium) => ({
  color, fontSize: size, fontFamily: family,
});
```

Once no `fontFamily.` references remain, remove the `fontFamily` import.

**Option B:** inline styles — replace the family directly:

```jsx
// before
<Text style={{ fontFamily: fontFamily.bold }}>Total</Text>
// after
<Text style={{ fontFamily: ff.bold }}>{t("sales.total", { defaultValue: "Total" })}</Text>
```

---

## Step 4 — Add the Burmese translation

For every NEW key, add it to `src/i18n/locales/mm.json` under the right
namespace. English needs nothing (`defaultValue` covers it), though you may
also add the key to `en.json` for tidiness.

Namespaces that already exist: `common`, `auth`, `dashboard`, `products`,
`orders`, `inventory`, `logistics`, `customers`, `settings`, `errors`.
Reuse them; add a new top-level namespace (e.g. `"sales"`, `"pos"`) only if
none fits.

`mm.json` example:

```json
{
  "sales": {
    "title": "အရောင်းများ",
    "total": "စုစုပေါင်း",
    "saleNumber": "အရောင်း {{number}}"
  }
}
```

Interpolation uses `{{name}}` — the value passed in `t()` fills it.

### Plurals (only if needed)

English needs two forms, Myanmar only one:

```json
// en.json
"items_one": "{{count}} item",
"items_other": "{{count}} items"
// mm.json
"items_other": "ပစ္စည်း {{count}} ခု"
```

Call: `t("sales.items", { count: n })`.

---

## Step 5 — Screen-by-screen checklist

Work through `app/(app)/**` and `src/features/**`. For each screen:

- [ ] Add `useT()` and destructure `{ t, ff }`
- [ ] Replace every hardcoded `Text`/label/`placeholder`/`Alert` string with `t()`
- [ ] Replace every `fontFamily.*` with `ff.*`
- [ ] Add new keys + Burmese to `mm.json`
- [ ] Check `placeholderTextColor`, empty states ("No results"), and error messages — easy to miss
- [ ] Test: switch to မြန်မာ, confirm no tofu boxes (□) and no English leftovers

Priority order (most-used first): POS (`sell.js` / `PosScreen.js`), Sales,
Products, Dashboard, Receipts, Customers, then the rest.

---

## Things that do NOT need translating

- Numbers, dates, currency — format with `toLocaleString`/existing helpers
- Brand names, SKUs, product names — user data, shown as-is
- Icon-only buttons — add `accessibilityLabel` via `t()` if you want, optional

---

## Quick sanity test

```bash
node --check src/i18n/useT.js
node -e "const mm=require('./src/i18n/locales/mm.json'); console.log(Object.keys(mm))"
```

Then in the app: Profile → Language → မြန်မာ → visit each converted screen.
Burmese text must render in the Myanmar font (not boxed/tofu), and switching
back to English must restore Jakarta fonts with zero layout breakage.

---

## Shortcut

If you'd rather not hand-convert ~40 screens, ask and I can do the conversion
screen-by-screen — starting with POS and Dashboard. Each screen takes one
pass: strings → `t()`, fonts → `ff`, keys → `mm.json`.
