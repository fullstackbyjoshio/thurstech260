import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export default function Flow({ children }: { children: ReactNode }) {
  return (
    <>
      <ArrowRight className="flow-arrow flow-arrow-in" aria-hidden="true" />
      <span className="flow-label">{children}</span>
      <span className="flow-circle" aria-hidden="true" />
      <ArrowRight className="flow-arrow flow-arrow-out" aria-hidden="true" />
    </>
  );
}
