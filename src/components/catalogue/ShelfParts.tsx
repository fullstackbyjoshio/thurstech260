import { useState } from 'react';
import type { DisplaySize, Product } from '../../lib/catalogue/types';
import { Fan } from 'lucide-react';

export const STAGE: Record<DisplaySize, string> = {
  S: 'h-[104px] sm:h-[128px]',
  M: 'h-[150px] sm:h-[180px]',
  L: 'h-[190px] sm:h-[230px]',
  XL: 'h-[230px] sm:h-[280px]',
};

export function Shelf() {
  return (
    <div aria-hidden className="relative -mt-[6px] h-[16px]">
      <div className="absolute inset-x-0 top-0 h-[8px] bg-[linear-gradient(to_bottom,#e6e6ea,#fbfbfd)]" />
      <div className="absolute inset-x-0 top-[8px] h-[8px] bg-[linear-gradient(to_bottom,#ffffff,#ececf0)] shadow-[0_1px_0_rgba(0,0,0,0.04)]" />
      <div className="absolute inset-x-[2%] top-[16px] h-[34px] bg-[radial-gradient(50%_100%_at_50%_0%,rgba(0,0,0,0.13),transparent)]" />
    </div>
  );
}

export function ShelfProductImage({
  product,
  hidden = false,
  placeholder = false,
}: {
  product: Product;
  hidden?: boolean;
  placeholder?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = product.images[0];

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        className={`relative h-full w-full object-contain object-bottom mix-blend-multiply transition-transform duration-300 ease-out group-hover:-translate-y-1 ${hidden ? 'opacity-0' : ''}`}
      />
    );
  }

  return placeholder ? (
    <span className="mx-1 mb-2 line-clamp-2 max-w-full rounded-lg border border-dashed border-[var(--cat-line)] bg-white/80 px-2 py-3 text-center text-[11px] font-medium leading-tight text-[var(--cat-ink)] sm:text-sm">
      {product.name}
    </span>
  ) : (
    <Fan className="mb-2 size-10 text-[var(--cat-faint)]" strokeWidth={1.2} aria-hidden />
  );
}
