const PAYMENT = {
  cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', mobile_wallet: 'Mobile wallet',
  kbzpay: 'KBZPay', wavepay: 'WavePay', aya_pay: 'AYA Pay', cb_pay: 'CB Pay',
  uab_pay: 'UAB Pay', ok_dollar: 'OK Dollar', other_wallet: 'Other wallet',
};

const LABELS = {
  payment_method: ['Payment method', 'ငွေပေးချေမှုနည်းလမ်း'],
  transactions: ['Transactions', 'အရောင်းအဝယ်အရေအတွက်'],
  branch_name: ['Branch', 'ဆိုင်ခွဲ'],
  cashier: ['Cashier', 'ငွေကိုင်'],
  product_name: ['Product', 'ကုန်ပစ္စည်း'],
  total_sales: ['Sales', 'ရောင်းအား'],
  sales: ['Sales', 'ရောင်းအား'],
  quantity: ['Quantity', 'အရေအတွက်'],
  units_sold: ['Units sold', 'ရောင်းရသည့်ယူနစ်'],
  date: ['Date', 'ရက်စွဲ'],
  attendance_date: ['Date', 'ရက်စွဲ'],
};

const MONEY = /(sales|amount|total|subtotal|discount|revenue|profit|cost|price|value|valuation|balance|expense|paid|due|budget|spent|remaining|variance|collected)/i;
const NOT_MONEY = /(count|qty|quantity|units|items|days|hours|percent|rate|number|transactions|status|date|_at$|_id$)/i;
const TITLE_KEYS = ['product_name', 'name', 'customer', 'customer_name', 'supplier', 'supplier_name', 'employee', 'employee_name', 'branch_name', 'cashier', 'payment_method', 'category', 'brand', 'date'];

export function labelFor(key) {
  const [en, my] = LABELS[key] ?? [key.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase())];
  return my ? `${en} / ${my}` : en;
}

export function formatValue(value, key, family) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  if (key === 'payment_method') return PAYMENT[value] ?? String(value);

  const numeric = typeof value === 'number' || /^-?\d+(\.\d+)?$/.test(value);
  if (!numeric) return String(value);
  if (/(_id$|^id$|number|phone|code|sku|barcode|year)/i.test(key)) return String(value);

  const formatted = Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });
  // Leave balances and stocktake variances are quantities, not money.
  const isMoney =
    family !== 'attendance' &&
    MONEY.test(key) &&
    !NOT_MONEY.test(key) &&
    !(family === 'inventory' && !/(cost|price|value|valuation|amount)/i.test(key));
  return isMoney ? `${formatted} Ks` : formatted;
}

export function titleKeyFor(row) {
  return TITLE_KEYS.find((key) => row[key]) ?? Object.keys(row)[0];
}

const pad = (n) => String(n).padStart(2, '0');
export const toYMD = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function presetRange(preset) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const ranges = {
    today: [now, now],
    week: [new Date(y, m, d - ((now.getDay() + 6) % 7)), now],
    month: [new Date(y, m, 1), now],
    lastMonth: [new Date(y, m - 1, 1), new Date(y, m, 0)],
  };
  const [from, to] = ranges[preset];
  return { from: toYMD(from), to: toYMD(to) };
}

export function rangeError(from, to) {
  const valid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
  if (!valid(from) || !valid(to)) return 'Enter both dates as YYYY-MM-DD.';
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (days < 0) return 'The start date is after the end date.';
  if (days > 366) return 'Choose a range of 366 days or less.';
  return '';
}
