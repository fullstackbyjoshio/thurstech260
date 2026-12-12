import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

type Props = {
  busy: boolean;
  onVerify: (code: string) => Promise<boolean>;
  onVerified: () => void;
};

const emptyCode = ["", "", "", "", "", ""];

export default function CodeBoxes({ busy, onVerify, onVerified }: Props) {
  const [digits, setDigits] = useState(emptyCode);
  const [state, setState] = useState<"idle" | "checking" | "success" | "wrong">("idle");
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const submitted = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function submit(code: string) {
    if (submitted.current || code.length !== 6) return;
    submitted.current = true;
    setState("checking");
    let valid = false;
    try {
      valid = await onVerify(code);
    } catch {
      setState("wrong");
      timer.current = window.setTimeout(() => {
        setDigits(emptyCode);
        setState("idle");
        submitted.current = false;
        refs.current[0]?.focus();
      }, 600);
      return;
    }
    if (valid) {
      setState("success");
      timer.current = window.setTimeout(onVerified, 400);
      return;
    }
    setState("wrong");
    timer.current = window.setTimeout(() => {
      setDigits(emptyCode);
      setState("idle");
      submitted.current = false;
      refs.current[0]?.focus();
    }, 600);
  }

  function setDigit(index: number, raw: string) {
    const nextDigit = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = nextDigit;
    setDigits(next);
    if (!nextDigit) return;
    if (index < 5) refs.current[index + 1]?.focus();
    if (next.every(Boolean)) void submit(next.join(""));
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length !== 6) return;
    event.preventDefault();
    const next = [...pasted];
    setDigits(next);
    refs.current[5]?.focus();
    void submit(pasted);
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
    } else if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    }
  }

  const locked = busy || state === "checking" || state === "success";
  const boxClass = state === "success"
    ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]"
    : state === "wrong"
      ? "border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D] animate-code-shake"
      : "border-[#D3DCE8] bg-white text-navy focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <div>
      <div className="flex justify-center gap-2" aria-label="Six-digit authenticator code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { refs.current[index] = element; }}
            aria-label={`Digit ${index + 1} of 6`}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            inputMode="numeric"
            pattern="[0-9]"
            maxLength={1}
            value={digit}
            disabled={locked}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value.length > 1) {
                const pasted = value.replace(/\D/g, "").slice(0, 6);
                if (pasted.length === 6) {
                  const next = [...pasted];
                  setDigits(next);
                  refs.current[5]?.focus();
                  void submit(pasted);
                  return;
                }
              }
              setDigit(index, value);
            }}
            onPaste={onPaste}
            onKeyDown={(event) => onKeyDown(index, event)}
            className={`h-14 w-12 rounded-lg border-2 text-center text-2xl font-bold outline-none disabled:opacity-70 sm:w-14 ${boxClass}`}
          />
        ))}
      </div>
      {state === "wrong" && <p role="alert" className="mt-3 text-center font-bold text-[#B91C1C]">Wrong code. Try again.</p>}
      {(busy || state === "checking") && (
        <p role="status" className="mt-3 flex items-center justify-center gap-2 text-sm text-slate-600">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-hidden="true" />
          Checking…
        </p>
      )}
      <style>{`@keyframes code-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}.animate-code-shake{animation:code-shake 300ms ease-in-out}@media(prefers-reduced-motion:reduce){.animate-code-shake{animation:none}}`}</style>
    </div>
  );
}
