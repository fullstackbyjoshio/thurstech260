/// <reference types="astro/client" />
interface ImportMetaEnv {
  readonly PUBLIC_EMAILJS_SERVICE_ID?: string;
  readonly PUBLIC_EMAILJS_TEMPLATE_ID?: string;
  readonly PUBLIC_EMAILJS_PUBLIC_KEY?: string;
}
declare module "lucide-react/dist/esm/icons/*" {
  import type { ForwardRefExoticComponent, SVGProps } from "react";
  const Icon: ForwardRefExoticComponent<SVGProps<SVGSVGElement> & { size?: number | string }>;
  export default Icon;
}
