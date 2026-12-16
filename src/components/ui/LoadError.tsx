import { useEffect, useRef, useState } from "react";
import { MessageCircle, RotateCw } from "lucide-react";
import type { LoadErrorKind } from "../../lib/load-guard";
import Flow from "./Flow";

type Props = {
  whatsappHref: string;
  kind?: LoadErrorKind;
  /** What failed, e.g. "the products" or "this product". */
  subject?: string;
  /** Leave out to reload the page (needed when used from an .astro file). */
  onRetry?: () => void | Promise<unknown>;
};

const COPY = {
  network: { word: "No signal", body: "Check your connection, then try again." },
  server: { word: "Not loaded", body: "The problem is on our side. Try again in a moment." },
} as const;

const BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border px-6 font-bold " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default function LoadError({
  whatsappHref,
  kind = "network",
  subject = "the products",
  onRetry,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);
  const inFlight = useRef(false);

  async function retry() {
    if (inFlight.current) return;
    if (!navigator.onLine) {
      setStillOffline(true);
      return;
    }
    inFlight.current = true;
    setStillOffline(false);
    setBusy(true);
    if (!onRetry) {
      window.location.reload();
      return;
    }
    try {
      await onRetry();
    } catch {
      // The parent keeps its error state, so this screen stays up.
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  // Retry by itself when the phone gets its connection back.
  const retryRef = useRef(retry);
  retryRef.current = retry;
  useEffect(() => {
    const onOnline = () => void retryRef.current();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  const { word, body } = COPY[kind];

  return (
    <div
      role="alert"
      className="flex min-h-[55vh] w-full flex-col items-center justify-center overflow-hidden px-4 py-12 text-center"
    >
      <p
        aria-hidden="true"
        className="select-none whitespace-nowrap text-[clamp(3.5rem,17vw,9rem)] font-extrabold leading-none tracking-tighter text-navy [-webkit-mask-image:linear-gradient(to_bottom,#000_20%,transparent_85%)] [mask-image:linear-gradient(to_bottom,#000_20%,transparent_85%)]"
      >
        {word}
      </p>
      <h2 className="relative -mt-3 text-xl font-bold text-navy sm:-mt-6 sm:text-2xl">
        We couldn’t load {subject}
      </h2>
      <p className="mt-2 max-w-sm text-slate-600">{body}</p>

      <div className="mt-6 flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={() => void retry()}
          disabled={busy}
          className={`flow ${BUTTON} border-accent bg-accent text-navy disabled:opacity-70`}
        >
          <Flow>
            <RotateCw
              aria-hidden="true"
              className={`size-4 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`}
            />
            {busy ? "Trying again…" : "Try again"}
          </Flow>
        </button>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`flow ${BUTTON} border-brand bg-white text-brand`}
        >
          <Flow><MessageCircle aria-hidden="true" className="size-4" />Ask on WhatsApp</Flow>
        </a>
      </div>

      <p aria-live="polite" className="mt-3 min-h-5 text-sm text-slate-600">
        {stillOffline ? "You’re still offline." : ""}
      </p>
    </div>
  );
}
