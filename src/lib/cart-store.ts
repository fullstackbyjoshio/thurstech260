// Tiny external store (no dependency). Cart persists in localStorage under a versioned key (Blueprint E.2).
import { useSyncExternalStore } from "react";

export interface CartItem { id: string; slug: string; name: string; sku: string; price: number | null; quantity: number }
interface State { items: CartItem[]; open: boolean; idempotencyKey: string | null }
export interface LastEnquiry { reference: string; message: string }

const KEY = "tt_cart_v1", LAST = "tt_last_enquiry_v1";
const EMPTY: State = { items: [], open: false, idempotencyKey: null };
let state: State = EMPTY;
const subs = new Set<() => void>();

const safe = <T,>(fn: () => T, fallback: T): T => { try { return fn(); } catch { return fallback; } };
const persist = () => safe(() => localStorage.setItem(KEY, JSON.stringify({ v: 1, items: state.items, idem: state.idempotencyKey })), undefined);
const emit = (save = true) => { if (save) persist(); subs.forEach((f) => f()); };
const valid = (i: unknown): i is CartItem => !!i && typeof (i as CartItem).id === "string" && Number.isInteger((i as CartItem).quantity);

export function hydrateCart() {
  safe(() => {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (p?.v === 1 && Array.isArray(p.items)) state = { ...state, items: p.items.filter(valid).slice(0, 50), idempotencyKey: p.idem ?? null };
  }, undefined);
  emit(false);
  window.addEventListener("storage", (e) => { if (e.key === KEY) hydrateCart(); });
}
export const useCart = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => EMPTY);

const clampQty = (n: number) => Math.min(500, Math.max(1, Math.floor(n) || 1));
export function addItem(item: Omit<CartItem, "quantity">, qty = 1) {
  const ex = state.items.find((i) => i.id === item.id);
  state = { ...state, open: true, items: ex ? state.items.map((i) => (i.id === item.id ? { ...i, quantity: clampQty(i.quantity + qty) } : i)) : [...state.items, { ...item, quantity: clampQty(qty) }].slice(0, 50) };
  emit();
}
export function setQty(id: string, qty: number) { state = { ...state, items: state.items.map((i) => (i.id === id ? { ...i, quantity: clampQty(qty) } : i)) }; emit(); }
export function removeItem(id: string) { state = { ...state, items: state.items.filter((i) => i.id !== id) }; emit(); }
export function openCart() { state = { ...state, open: true }; emit(false); }
export function closeCart() { state = { ...state, open: false }; emit(false); }
/** One key per checkout attempt; reused on retries/refresh so the server can de-duplicate. */
export function ensureIdempotencyKey() { if (!state.idempotencyKey) { state = { ...state, idempotencyKey: crypto.randomUUID() }; persist(); } return state.idempotencyKey!; }
export function completeCheckout(last: LastEnquiry) {
  safe(() => localStorage.setItem(LAST, JSON.stringify(last)), undefined);
  state = { ...state, items: [], idempotencyKey: null }; emit();
}
export const getLastEnquiry = (): LastEnquiry | null => safe(() => JSON.parse(localStorage.getItem(LAST) ?? "null"), null);
export const clearLastEnquiry = () => safe(() => localStorage.removeItem(LAST), undefined);
