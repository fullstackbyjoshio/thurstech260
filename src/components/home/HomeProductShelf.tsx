import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Product } from '../../lib/catalogue/types';
import { fetchProducts } from '../../lib/catalogue/data';
import { errorKind, withTimeout } from '../../lib/load-guard';
import { priceLabel, stockState } from '../../lib/catalogue/format';
import { Shelf, ShelfProductImage, STAGE } from '../catalogue/ShelfParts';
import '../catalogue/catalogue.css';
import LoadError from '../ui/LoadError';
import { FOOTER_WHATSAPP_MESSAGE, waLink } from '../../config/site';
import Flow from '../ui/Flow';

type Status = 'loading' | 'ready' | 'error';

export default function HomeProductShelf({ heading }: { heading: string }) {
  const [all, setAll] = useState<Product[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      setAll(await withTimeout(fetchProducts()));
      setLoadError(null);
      setStatus('ready');
    } catch (error) {
      console.error('Home product shelf failed to load products:', error);
      setLoadError(error);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const homeProducts = useMemo(
    () => [...all.filter((product) => product.featured), ...all.filter((product) => !product.featured)].slice(0, 3),
    [all],
  );

  return (
    <section aria-labelledby="featured-products-title" className="thur-cat reveal py-14 lg:py-[5.5rem]">
      <div className="container-page">
        <h2 id="featured-products-title" className="reveal mb-6 font-display text-[2rem] leading-tight lg:text-5xl">
          {heading}
        </h2>
        {status === 'loading' && (
          <div aria-hidden>
            <div className="grid grid-cols-3 items-end gap-2 md:gap-6">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className={`cat-skeleton ${STAGE.M}`} />
              ))}
            </div>
            <Shelf />
          </div>
        )}
        {status === 'error' && (
          <LoadError
            kind={errorKind(loadError)}
            subject="the products"
            whatsappHref={waLink(FOOTER_WHATSAPP_MESSAGE)}
            onRetry={load}
          />
        )}
        {status === 'ready' && homeProducts.length === 0 && (
          <p className="py-12 text-center text-sm text-[var(--cat-muted)]">No products are available right now.</p>
        )}
        {status === 'ready' && homeProducts.length > 0 && (
          <>
            <div className="grid grid-cols-3 items-end gap-2 md:gap-6">
              {homeProducts.map((product) => {
                const stock = stockState(product);
                return (
                  <article key={product.id} className="motion-card min-w-0">
                    <a
                      href={`/products/${product.slug}/`}
                      aria-label={`${product.name}, ${priceLabel(product)}, ${stock.label}`}
                      className={`group relative flex w-full items-end justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--cat-ink)] ${STAGE[product.displaySize]}`}
                    >
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-[14%] bottom-0 h-3 rounded-[50%] bg-[radial-gradient(closest-side,rgba(0,0,0,0.2),transparent)] transition-opacity duration-300 group-hover:opacity-60"
                      />
                      <ShelfProductImage product={product} placeholder />
                    </a>
                    <div className="mt-5 min-w-0 text-center">
                      {product.brand && (
                        <div className="truncate text-[10px] uppercase tracking-[0.12em] text-[var(--cat-faint)] sm:text-[11px]">
                          {product.brand}
                        </div>
                      )}
                      <h3 className="[overflow-wrap:anywhere] text-[11px] font-medium leading-tight sm:text-[14px]">
                        <a href={`/products/${product.slug}/`} className="hover:underline">
                          {product.name}
                        </a>
                      </h3>
                      <div className="mt-0.5 text-[10px] tabular-nums text-[var(--cat-muted)] sm:text-[13px]">
                        {priceLabel(product)}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--cat-faint)] sm:text-[11px]">{stock.label}</div>
                    </div>
                  </article>
                );
              })}
            </div>
            <Shelf />
            <div className="mt-8 text-center">
              <a
                href="/products/"
                className="flow flow-on-navy inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-bold text-white"
              >
                <Flow>View all products</Flow>
              </a>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
