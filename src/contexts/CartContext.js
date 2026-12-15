import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);
export const lineKey = (product, unit, variant) => `${product.id}:${unit.id}:${variant?.id ?? 0}`;

export function unitPriceOf(product, unit, variant) {
  return Number(variant?.selling_price ?? product?.bundle?.bundle_price ?? unit?.selling_price ?? product?.selling_price ?? product?.base_unit?.selling_price ?? 0);
}

export function linePrice(line) {
  const value = line.requestedPrice;
  return value !== null && value !== "" && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : unitPriceOf(line.product, line.unit, line.variant);
}

export function CartProvider({ children }) {
  const { token } = useAuth();
  const [lines, setLines] = useState([]);
  useEffect(() => { if (!token) setLines([]); }, [token]);

  const add = useCallback((product, unit, variant = null) => {
    const key = lineKey(product, unit, variant);
    setLines((previous) => previous.some((line) => line.key === key)
      ? previous.map((line) => line.key === key ? { ...line, quantity: line.quantity + 1 } : line)
      : [...previous, { key, product, unit, variant, quantity: 1, requestedPrice: null }]);
  }, []);
  const setQuantity = useCallback((key, quantity) => {
    const amount = Number(quantity);
    setLines((previous) => amount > 0 && Number.isFinite(amount)
      ? previous.map((line) => line.key === key ? { ...line, quantity: amount } : line)
      : previous.filter((line) => line.key !== key));
  }, []);
  const setUnit = useCallback((key, unit) => setLines((previous) => {
    const source = previous.find((line) => line.key === key);
    if (!source) return previous;
    const nextKey = lineKey(source.product, unit, source.variant);
    const target = previous.find((line) => line.key === nextKey);
    if (target && target.key !== key) {
      return previous.filter((line) => line.key !== key && line.key !== nextKey)
        .concat({ ...target, quantity: target.quantity + source.quantity, requestedPrice: null });
    }
    return previous.map((line) => line.key === key
      ? { ...line, key: nextKey, unit, requestedPrice: null } : line);
  }), []);
  const setRequestedPrice = useCallback((key, requestedPrice) => setLines((previous) => previous.map((line) => line.key === key ? { ...line, requestedPrice } : line)), []);
  const clear = useCallback(() => setLines([]), []);
  const value = useMemo(() => ({
    lines, count: lines.length,
    subtotal: lines.reduce((total, line) => total + Math.round(linePrice(line) * line.quantity * 100) / 100, 0),
    add, setQuantity, setUnit, setRequestedPrice, clear,
  }), [lines, add, setQuantity, setUnit, setRequestedPrice, clear]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider.");
  return context;
}
