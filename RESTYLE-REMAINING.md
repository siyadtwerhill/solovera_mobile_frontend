# Restyle guide — remaining pages

All pages should match the shared "photo style" already applied across the app.
Use the shared components instead of local list/search/card markup.

## Shared building blocks (already in the project)

| Component | Import | Use for |
|---|---|---|
| `Card` | `import { Card } from "../common/Ui"` | White rounded container, `marginBottom: 10` |
| `AddButton` | `import { AddButton } from "../common/Ui"` | Green square "+" button for list headers |
| `Intro` | `import { Intro } from "../common/Ui"` | Hint text + action buttons row (replaces `Heading` subtitle) |
| `SearchPill` | `import { SearchPill } from "../common/Ui"` | Rounded search field with icon + clear button |
| `Row` | `import { Row } from "../common/Ui"` | List item card: icon/image/initial avatar, title, sub, meta, value, tag |
| `Segments` | `import Segments from "../common/Segments"` | Pill filter row, options = `{ value, label }[]` |

Shared helpers still exported from `src/features/sales/SalesScreens.js`:
`Button` (filled pill), `Heading` (header-aware — stack screens get the title in the app header), `Card`, `Empty`, `ErrorBox`, `Pill`, `ChipRow`, `Field`, `Sheet` is in `src/features/team/TeamUi.js`.

Theme values come from `useTheme()` (`src/theme.js`): `page`, `surface`, `text`, `textSoft`, `muted`, `primary`, `primaryDark`, `soft`, `coral`, `warning`, `border`, `onPrimary`. Fonts via `fontFamily` (`regular`, `medium`, `semibold`, `bold`, `extraBold`).

### `Row` props

```jsx
<Row
  icon={Icon}              // lucide icon, or
  image={url}              // remote image, or
  initial={name}           // first-letter avatar fallback
  title="..." sub="..."    // bold title, medium sub line
  meta="..."               // small muted line
  value="..."              // right-aligned amount/text
  tag="Active"             // small pill
  tone={theme.primaryDark} // tag color (use theme.coral for bad/inactive)
  onPress={fn}             // whole card tappable
>
  {/* children render as right-aligned action buttons */}
</Row>
```

## Pages still to restyle

### 1. Sales detail — `/(app)/sales/[saleId]`
File: `src/features/sales/SalesScreens.js` (`SaleDetailScreen`)

- Header already handled by `Heading` → `Stack.Screen` title.
- Keep the items table layout; restyle totals block into a `Card`.
- Replace action buttons with shared `Button` (already styled — check it uses `secondary`/`danger` variants correctly).
- Status pill → use `tag`/`tone` pattern or keep `Pill` with `statusTone`.

### 2. Receipts — `/(app)/receipts` + `/(app)/receipts/[id]`
File: `src/features/sales/SalesScreens.js` (`ReceiptsScreen`, `ReceiptDetailScreen`)

- List rows → `Row` with `Receipt`/`FileText` icon, title `Receipt #id`, meta = date · sale ref, value = total, tag = payment method.
- Add `SearchPill` if a search box exists; filters → `Segments`.
- Detail: keep layout; wrap sections in `Card`, buttons already shared.

### 3. Returns — `/(app)/returns` + `/(app)/returns/[returnId]` + `/(app)/returns/create`
Files: `src/features/sales/SalesScreens.js` (`ReturnsScreen`, `ReturnDetailScreen`), `src/features/sales/CreateReturnScreen.js`

- List rows → `Row` with `Undo2`/`RotateCcw` icon, title `Return #id`, sub = original sale, meta = date · items, value = refund amount, tag = status.
- Status filter chips → `Segments`.
- `CreateReturnScreen.js`: form fields → `Field` from `ProductFormKit` or `TeamUi`; submit → shared `Button`.

### 4. Customers tab — `/(app)/(tabs)/customers`
File: `app/(app)/(tabs)/customers.js` (inline screen, separate from `CustomersScreens.js`)

- This is a tab screen: `Heading` renders a centered title automatically — keep one `Heading`.
- Search box → `SearchPill`; status/type chips → `Segments`.
- Customer cards → `Row` with initial avatar, name, phone/email sub, "Owes {money}" tag (same as the restyled customers list in `CustomersScreens.js` — copy that pattern).

### 5. Customer detail — `/(app)/customers/[customerId]` + `/(app)/customers/create`
File: `src/features/customers/CustomersScreens.js`

- Detail header → `Intro` + `AddButton`-style actions where applicable.
- Ledger/payment rows → `Row` with `ArrowDownLeft`/`ArrowUpRight` icons (same pattern as `TxRow` in `BankAccountsScreen.js`).
- Info sections → `Card`; edit form → `Field`; save → `Button`.

### 6. Inventory module — all in `src/features/inventory/InventoryScreens.js`
Routes: `/(app)/purchases`, `/(app)/stock-activity`, `/(app)/stock-transfers`, `/(app)/stocktakes`, `/(app)/suppliers`, `/(app)/warehouses`

This is the biggest remaining block. For each screen:

- Remove local `Card`/`Title`/`AddButton` if defined; import from `../common/Ui`.
- Add `Stack.Screen options={{ title }}` or keep `Heading` (it now sets the header title — do not render a second title in the body).
- Search boxes → `SearchPill`; filter chips → `Segments` with `{ value, label }` options.
- List rows → `Row`. Suggested icons: `ShoppingBag`/`Truck` (purchases), `ArrowLeftRight` (transfers), `ClipboardList` (stocktakes), `Factory`/`Store` (suppliers/warehouses), `Activity` (stock-activity). Meta lines: dates, quantities, branch/warehouse names. Tags for status with `theme.primaryDark` / `theme.coral` / `theme.warning` tones.
- Detail/sheet forms: keep `Sheet`, `Field`, `ChipRow` from `TeamUi`/`ProductFormKit`; buttons → shared `Button`.
- Watch for screen-specific logic (stocktake variance calculations, transfer approval states) — restyle presentation only, do not change data flow.

### 7. Cash registers — `src/features/cashregisters/CashRegisterScreens.js`
Routes: `/(app)/cash-registers`, `/(app)/cash-registers/[registerId]`, `/(app)/cash-registers/audit`

- List rows → `Row` with `Landmark`/`Wallet` icon, register name, branch meta, open/closed tag.
- Open/close/audit buttons → shared `Button`; status filters → `Segments`.
- Audit log rows → `Row` or `TxRow`-style (amount in/out with `theme.primaryDark`/`theme.coral`).

### 8. Attendance extras — `src/features/attendance/AttendanceManagerScreen.js`
QR display / QR settings sub-screens

- Mostly functional screens; apply `Card` wrappers, `Button` for actions, `Field` for inputs. QR itself stays as-is.

## Rules for every page

1. Never render a title in the body on stack screens — `Heading`/`Stack.Screen` puts it in the app header.
2. `Row` already wraps itself in `Card` — don't nest it inside another `Card`.
3. Keep all API calls, sheets, and save/delete logic unchanged — presentation only.
4. After editing, parse-check: `node -e "require('@babel/parser').parse(require('fs').readFileSync('FILE','utf8'),{sourceType:'module',plugins:['jsx']})"`
5. Check for unused imports afterward (old `SearchBox`, `ChipRow`, `Plus`, local `Card`/`Title`/`AddButton`).
