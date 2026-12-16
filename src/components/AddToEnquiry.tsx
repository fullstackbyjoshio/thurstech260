import { useState } from "react";
import Plus from "lucide-react/dist/esm/icons/plus";
import Minus from "lucide-react/dist/esm/icons/minus";
import { addItem } from "../lib/cart-store";
import Flow from "./ui/Flow";

interface Props { id: string; slug: string; name: string; sku: string; price: number | null; disabled?: boolean }

export default function AddToEnquiry({ id, slug, name, sku, price, disabled }: Props) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center rounded-lg border border-slate-400" role="group" aria-label="Quantity">
        <button type="button" className="btn min-h-[44px] min-w-[44px] px-0" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={18} aria-hidden /></button>
        <span className="min-w-[2.5rem] text-center font-bold" aria-live="polite">{qty}</span>
        <button type="button" className="btn min-h-[44px] min-w-[44px] px-0" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(500, q + 1))}><Plus size={18} aria-hidden /></button>
      </div>
      <button type="button" disabled={disabled} className="flow btn btn-primary flex-1"
        onClick={() => { addItem({ id, slug, name, sku, price }, qty); setAdded(true); setTimeout(() => setAdded(false), 1500); }}>
        <Flow>{added ? "Added ✓" : "Add to enquiry"}</Flow>
      </button>
    </div>
  );
}
