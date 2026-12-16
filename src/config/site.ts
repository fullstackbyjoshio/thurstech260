// Business inputs supplied by the owner. Address/domain/hours are NOT invented (blueprint U-04, U-05).
const wa = (import.meta.env.PUBLIC_WHATSAPP_NUMBER as string | undefined) ?? "2348034060091";
export const FOOTER_WHATSAPP_MESSAGE =
  "Hello THURSTECH, I love your website and I'd like a quotation for my installation. How can I get one?";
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

// Keep category href slugs aligned with the category slugs in the database; this
// static list ensures navigation is present on every page, including prerendered pages.
export const NAV = [
  { label: "Home", href: "/" },
  {
    label: "Products",
    href: "/products/",
    columns: [
      {
        title: "By category",
        items: [
          { label: "Air Conditioners", desc: "Residential and commercial units", href: "/products/?category=air-conditioners", icon: "snowflake" },
          { label: "Commercial & Industrial HVAC", desc: "Cooling and ventilation equipment", href: "/products/?category=commercial-industrial-hvac", icon: "factory" },
          { label: "Refrigerators & Freezers", desc: "Household and commercial", href: "/products/?category=refrigerators-freezers", icon: "refrigerator" },
        ],
      },
      {
        title: "More",
        items: [
          { label: "Televisions", desc: "Browse the range", href: "/products/?category=televisions", icon: "tv" },
          { label: "Washing Machines", desc: "Browse the range", href: "/products/?category=washing-machines", icon: "washing-machine" },
          { label: "Accessories", desc: "Browse accessories", href: "/products/?category=accessories", icon: "plug" },
        ],
      },
    ],
    footerLink: { label: "Browse all products", href: "/products/" },
  },
  {
    label: "Services",
    href: "/services/",
    columns: [
      {
        title: "What we do",
        items: [
          { label: "AC installation", desc: "Installation and commissioning", href: "/services/#ac-installation", icon: "wrench" },
          { label: "AC repairs", desc: "Fault finding and repair", href: "/services/#ac-repairs", icon: "settings" },
          { label: "Maintenance", desc: "Preventive servicing", href: "/services/#maintenance", icon: "calendar-check" },
          { label: "Commercial & industrial HVAC", desc: "Larger sites", href: "/services/#commercial-hvac", icon: "building-2" },
        ],
      },
    ],
    footerLink: { label: "All services", href: "/services/" },
  },
  {
    label: "Company",
    href: "/about/",
    columns: [
      {
        title: "THURSTECH",
        items: [
          { label: "About us", desc: "Who we are", href: "/about/", icon: "info" },
          { label: "Contact us", desc: "Call, email or WhatsApp", href: "/contact/", icon: "phone" },
          { label: "Privacy Policy", desc: "How we handle your data", href: "/privacy-policy/", icon: "shield-check" },
          { label: "Terms", desc: "Enquiries and pricing", href: "/terms/", icon: "file-text" },
        ],
      },
    ],
  },
];

export const waLink = (text?: string) =>
  `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
