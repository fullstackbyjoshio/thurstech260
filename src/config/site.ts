// Business inputs supplied by the owner. Address/domain/hours are NOT invented (blueprint U-04, U-05).
const wa = (import.meta.env.PUBLIC_WHATSAPP_NUMBER as string | undefined) ?? "2348034060091";
export const SITE = {
  name: "THURSTECH",
  legalName: "THURSTECH Nigeria Limited",
  rc: "RC 1577031",
  slogan: "WE SELL. WE INSTALL. WE SERVICE.",
  phones: [
    { display: "0803 406 0091", tel: "+2348034060091" },
    { display: "0817 557 8322", tel: "+2348175578322" },
  ],
  email: "thurstechnigltd@gmail.com",
  whatsapp: wa,
  nav: [
    { href: "/", label: "Home" },
    { href: "/products/", label: "Products" },
    { href: "/services/", label: "Services" },
    { href: "/about/", label: "About" },
    { href: "/contact/", label: "Contact" },
  ],
};
export const waLink = (text?: string) =>
  `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
