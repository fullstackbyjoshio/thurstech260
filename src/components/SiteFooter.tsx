import { SITE, waLink } from "../config/site";
import PushpinTearFooter from "./ui/pushpin-tear-footer";

const FOOTER_WHATSAPP_MESSAGE =
  "Hello THURSTECH, I love your website and I'd like a quotation for my installation. How can I get one?";

export default function SiteFooter() {
  const whatsapp = waLink(FOOTER_WHATSAPP_MESSAGE);

  return (
    <PushpinTearFooter
      brand="THURSTECH"
      name="THURSTECH Nigeria Limited"
      logoHref="/"
      logo={
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: 8,
            borderRadius: 8,
            backgroundColor: "#fff",
          }}
        >
          <img src="/brand/logo-icon.png" alt="" width="48" height="27" />
        </span>
      }
      socials={[
        { icon: "chat", label: "WhatsApp", href: whatsapp },
        { icon: "mail", label: "Email", href: `mailto:${SITE.email}` },
      ]}
      email={SITE.email}
      newsletter={null}
      status={{ label: "Chat with us on WhatsApp", href: whatsapp }}
      mark="RC 1577031"
      timeZone=""
      timeLabel=""
      columns={[
        {
          title: "company",
          links: [
            { label: "Products", href: "/products/" },
            { label: "Services", href: "/services/" },
            { label: "About", href: "/about/" },
            { label: "Contact", href: "/contact/" },
          ],
          cta: { label: "quote.", href: "/contact/" },
        },
        {
          title: "reach us",
          links: [
            { label: "WhatsApp", href: whatsapp },
            { label: "Call 0803 406 0091", href: "tel:+2348034060091" },
            { label: "Call 0817 557 8322", href: "tel:+2348175578322" },
            { label: "Email us", href: `mailto:${SITE.email}` },
          ],
          cta: { label: "talk.", href: `mailto:${SITE.email}` },
        },
      ]}
      chat={{ label: "WhatsApp", href: whatsapp }}
      sideLinks={[
        { icon: "shield", label: "privacy", href: "/privacy-policy/" },
        { icon: "doc", label: "terms", href: "/terms/" },
      ]}
      copyright={`© ${new Date().getFullYear()} THURSTECH Nigeria Limited. All rights reserved.`}
      credit={
        <>
          Website by{" "}
          <a href="https://fullstackbyjosh.io" target="_blank" rel="noopener noreferrer">
            fullstackbyjosh.io
          </a>{" "}
          · powered by JCL STUDIO
        </>
      }
      handle={null}
      sheet="#1557A6"
      sheetInk="#FFFFFF"
      paper="#F4F6F9"
      paperInk="#0B2D50"
      pinColor="#F47721"
      seed={7}
      height="clamp(680px, 100svh, 820px)"
      className="shrink-0"
      fontSans='Inter, ui-sans-serif, system-ui, "Segoe UI", Roboto, Arial, sans-serif'
    />
  );
}
