export const money = (n) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(n || 0))} Ks`;
export const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const dateText = (v) => (v ? new Date(v).toLocaleDateString() : "—");
export const ymd = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
export const isHm = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const hm = (v) => { const d = new Date(v); const p = (n) => String(n).padStart(2, "0"); return `${p(d.getHours())}:${p(d.getMinutes())}`; };
export const timeText = (v) => (v ? new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");
export const dateTimeText = (v) => (v ? new Date(v).toLocaleString() : "—");
export const minutesText = (m) => { const n = Math.max(0, Math.round(Number(m) || 0)); return `${Math.floor(n / 60)}h ${String(n % 60).padStart(2, "0")}m`; };
export const addDays = (s, n) => { const d = new Date(`${s}T00:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
export const uuid = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
export const listOf = (res, key) => {
  const raw = (key ? res?.[key] : null) ?? res?.data ?? res;
  return Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
};
export const METHOD_LABELS = { cash: "Cash", bank_transfer: "Bank transfer", mobile_wallet: "Mobile wallet", card: "Card" };

/** Payment choices: cash, the shop's accounts for this branch, then card. */
export function buildPayOptions(accounts, branchId, { card = true } = {}) {
  const list = (accounts || []).filter((a) => a.is_active !== false && (!a.branch_id || !branchId || String(a.branch_id) === String(branchId)));
  return [
    { value: "cash", label: "Cash", method: "cash", account: null },
    ...list.map((a) => ({
      value: `a:${a.id}`,
      label: `${a.bank_name || "Account"}${a.number_masked ? ` · ${a.number_masked}` : ""}`,
      method: a.account_type === "mobile_wallet" ? "mobile_wallet" : "bank_transfer",
      account: a,
    })),
    ...(list.length ? [] : [
      { value: "bank_transfer", label: "Bank transfer", method: "bank_transfer", account: null },
      { value: "mobile_wallet", label: "Mobile wallet", method: "mobile_wallet", account: null },
    ]),
    ...(card ? [{ value: "card", label: "Card", method: "card", account: null }] : []),
  ];
}
