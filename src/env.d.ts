/// <reference types="astro/client" />
declare module "lucide-react/dist/esm/icons/*" {
  import type { ForwardRefExoticComponent, SVGProps } from "react";
  const Icon: ForwardRefExoticComponent<SVGProps<SVGSVGElement> & { size?: number | string }>;
  export default Icon;
}
