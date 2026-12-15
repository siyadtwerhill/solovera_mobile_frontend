// Run from the mobile repo root: node apply-pos-parity.js
const fs = require("fs");
const file = "src/features/sales/PosScreen.js";
const raw = fs.readFileSync(file, "utf8");
let src = raw.replace(/\r\n/g, "\n");
const failed = [];
function swap(find, put) {
  const parts = src.split(find);
  if (parts.length !== 2) failed.push(`${parts.length - 1} matches: ${find.slice(0, 70)}`);
  else src = parts.join(put);
}

// Helpers
swap(`function Page({ children })`, `const unitsFor = (product, rules) => sellableUnits(product).filter((u) => rules.allow_alternate_units || u.is_base);
const overrideAllowed = (product, can) => product?.pricing_mode === "price_range" || (product?.pricing_mode === "negotiable" && can("negotiate-price"));
const knownStock = (product, variant) => (product?.stock_mode === "from_variants" ? variant?.current_stock : product?.available_stock ?? product?.stock_snapshot?.available_stock) != null;

function Page({ children })`);

// Reload sales flows whenever the screen regains focus
swap(`  useEffect(() => {
    if (!branchId) return;
    let mounted = true;
    apiService.getPosWorkflows`, `  useFocusEffect(useCallback(() => {
    if (!branchId) return;
    let mounted = true;
    apiService.getPosWorkflows`);
swap(`  }, [token, branchId]);`, `  }, [token, branchId]));`);

// Only units this flow allows; only active variants
swap(`const units = sellableUnits(product);
    if (!units.length)`, `const units = unitsFor(product, rules);
    if (!units.length)`);
swap(`state.variants = rowsOf(await apiService.getVariants(token, product.id, branchId || undefined));`, `state.variants = rowsOf(await apiService.getVariants(token, product.id, branchId || undefined)).filter((v) => (v.status ?? "active") === "active");`);
swap(`{sellableUnits(line.product).length > 1 ?`, `{unitsFor(line.product, rules).length > 1 ?`);
swap(`<Chips rows={sellableUnits(line.product)}`, `<Chips rows={unitsFor(line.product, rules)}`);

// Server price quotes, as on the web
swap(`  const discountValue = Math.max(0, num(discount));
  const total = Math.max(0, Math.round((cart.subtotal - discountValue) * 100) / 100);`, `  const [quotes, setQuotes] = useState({});
  const pricing = cart.lines.map((line) => {
    const quantity = cart.lines.filter((l) => l.product.id === line.product.id && l.unit.id === line.unit.id).reduce((sum, l) => sum + num(l.quantity), 0);
    const requested = overrideAllowed(line.product, can) && line.requestedPrice !== "" && line.requestedPrice != null ? num(line.requestedPrice) : null;
    return { line, quantity, requested, sig: [branchId, line.key, line.product.id, line.unit.id, line.variant?.id, quantity, requested].join("|") };
  });
  const pricingKey = pricing.map((p) => p.sig).join(";");
  useEffect(() => {
    if (!branchId) return;
    const timer = setTimeout(() => {
      pricing.forEach(({ line, quantity, requested, sig }) => {
        if (quotes[sig]?.price != null || (line.product.pricing_mode === "negotiable" && requested == null)) return;
        apiService.quotePrice(token, { product_id: line.product.id, unit_id: line.unit.id, variant_id: line.variant?.id ?? null, quantity, requested_price: requested, branch_id: Number(branchId) })
          .then((q) => setQuotes((all) => ({ ...all, [sig]: { price: Number(q.price) } }))
          .catch((e) => setQuotes((all) => ({ ...all, [sig]: { error: e.message || "Couldn't price this item." } })));
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [pricingKey, checkoutOpen, token]);
  const priceOf = (line) => quotes[pricing.find((p) => p.line.key === line.key)?.sig]?.price ?? linePrice(line);
  const subtotal = cart.lines.reduce((sum, line) => sum + priceOf(line) * num(line.quantity), 0);
  const unpriced = pricing.find((p) => quotes[p.sig]?.price == null);
  const short = pricing.find(({ line }) => knownStock(line.product, line.variant) && cart.lines
    .filter((l) => l.product.id === line.product.id && l.variant?.id === line.variant?.id)
    .reduce((sum, l) => sum + num(l.quantity) * Number(l.unit.conversion_factor ?? 1), 0) > availableStock(line.product, line.variant));

  const discountValue = rules.allow_discount ? Math.max(0, num(discount)) : 0;
  const total = Math.max(0, Math.round((subtotal - discountValue) * 100) / 100);`);

// Same blocking rules as web and server
swap(`    : payLater && !customer ?`, `    : unpriced ? quotes[unpriced.sig]?.error ?? (unpriced.line.product.pricing_mode === "negotiable" && unpriced.requested == null ? \`Enter the agreed price for \${unpriced.line.product.name}.\` : "Waiting for item prices.")
    : short ? \`Not enough stock for \${short.line.product.name}.\`
    : cart.lines.some((l) => !rules.allow_alternate_units && !l.unit.is_base) ? "This sales flow only sells base units. Change the unit."
    : discountValue > subtotal ? "Discount is more than the subtotal."
    : rules.max_discount_percent != null && discountValue * 100 > subtotal * Number(rules.max_discount_percent) ? \`Discount is limited to \${Number(rules.max_discount_percent)}%.\`
    : payLater && !customer ?`);

// Show quoted prices
swap(`{money(linePrice(line))}</Text></View>`, `{money(priceOf(line))}</Text></View>`);
swap(`{money(linePrice(line) * line.quantity)}`, `{money(priceOf(line) * num(line.quantity))}`);
swap(`{money(cart.subtotal)}`, `{money(subtotal)}`);
swap(`<Field label="Unit price (optional override)"`, `{overrideAllowed(line.product, can) ? <Field label={line.product.pricing_mode === "negotiable" ? "Agreed unit price" : "Sale unit price"}`);
swap(`placeholder={String(linePrice(line))} />`, `placeholder={String(priceOf(line))} /> : null}`);

// Pay later needs credit, not just part payment
swap(`{(rules.allow_credit || rules.allow_partial) && rules.customer_mode !== "hidden" ?`, `{rules.allow_credit && customer ?`);

// Changing branch clears the cart
swap(`value={branchId} onChange={setBranchId}`, `value={branchId} onChange={(id) => { if (String(id) !== String(branchId)) cart.clear(); setBranchId(String(id)); }}`);

// Receipt number in the confirmation
swap("`Sale #${sale?.id ?? \"\"} · Total", "`${sale?.receipt?.receipt_number ?? `Sale #${sale?.id ?? \"\"}`} · Total");

if (failed.length) { console.error("Nothing changed. Fix these:\n" + failed.join("\n")); process.exit(1); }
fs.writeFileSync(file, src);
console.log("PosScreen.js updated");
