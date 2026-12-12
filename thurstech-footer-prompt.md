# TASK: Replace the existing THURSTECH footer (Astro project)

Act as a senior front-end engineer. My EXISTING website is built with **Astro** and already has a footer. Replace it with a new footer that follows the layout of the React reference at the bottom of this prompt. THURSTECH (RC 1577031) is a Nigerian HVAC, air conditioning and electronics company.

## 1. Inspect first, then report (no edits yet)
- Astro version, Tailwind version and setup (if any), TypeScript setup, path aliases.
- Theme: global CSS variables, Tailwind config or `@theme`, fonts, container widths, radius, dark mode (if any).
- The current footer and every place it is imported.
- The logo file, and the existing routes.
- From the current footer: company names, RC number, developer name and link, contact details, legal links, copyright text.

Show me what you found, what you will keep, what you will remove and which files you will change. Then wait for my approval.

## 2. Rules
- Build it as a native Astro component (`.astro`). The footer is static, so add no React, no `@astrojs/react`, no client directives and no client-side JavaScript.
- Do NOT run `shadcn init`, and do not create a `/components/ui` folder just for this. Follow the project's existing structure.
- The existing theme is the only source of colours, fonts, radius and spacing. Map reference tokens (`foreground`, `background`, `muted-foreground`, `border`) to the closest existing tokens. No new palette.
- If the project does not use Tailwind, write scoped Astro CSS with the existing variables instead of installing it.
- Copy names, developer credit, developer link, RC number and contact details exactly from the existing footer. Invent nothing. If something is missing or conflicts, ask me.

## 3. Converting the reference
- `next/link` → `<a>`; `className` → `class`; remove `"use client"`.
- Compute the year in the component frontmatter (it updates at each build).
- Icons: use inline SVG or the icon library already installed. Add no new dependency without asking.
- Check classes such as `bottom-34` and `duration-400` against the installed Tailwind version.
- Take only the design from the reference. None of its names, text or links.

## 4. Design (top to bottom, centred)
1. "THURSTECH" in bold.
2. "WE SELL. WE INSTALL. WE SERVICE."
3. One short sentence: "Air conditioning, HVAC and electronics: sales, installation, repairs and maintenance."
4. One link row: Contact Us, Privacy Policy, Terms & Conditions. Add WhatsApp only if the site already has the number. If the current footer has another legally required link, keep it and tell me.
5. Large faded "THURSTECH" watermark behind the lower area.
6. Centre tile: the existing THURSTECH logo instead of the icon. Keep the rounded border, blur and soft glow. Use a plain background so the logo's real colours show. Do not stretch, crop or recolour it. alt="THURSTECH logo".
7. Thin gradient divider.
8. Bottom bar: © year and company name | RC 1577031 | existing developer credit and link.

**Remove:** social icons, long link columns and any other extra buttons. List what you removed.

## 5. Responsive and accessibility
- Mobile first. Check 320, 375, 768, 1024 and 1440px.
- No horizontal scroll, and no overlap between watermark, logo, links and bottom bar.
- Stack and centre the bottom bar on mobile. Links wrap, with tap targets at least 44px high.
- Visible keyboard focus and readable contrast. Watermark is `aria-hidden="true"`.
- Subtle hover effects only; respect reduced motion.
- Reduce the reference's large minimum height if it leaves empty space.

## 6. Links and finish
- Internal links open in the same tab. External links use `target="_blank" rel="noopener noreferrer"`.
- If the Privacy or Terms page does not exist, tell me. Do not write legal text without my approval.
- Use the new footer wherever the old one was, delete the old one once nothing imports it, run `astro check` (if installed) and the build, then summarise the changes and any open items.

## 7. Reference component (visual guide only, do not paste into the project)

```tsx
"use client";
import React from "react";
import Link from "next/link";
import { NotepadTextDashed } from "lucide-react";
import { cn } from "@/lib/utils";

interface FooterLink {
  label: string;
  href: string;
}

interface SocialLink {
  icon: React.ReactNode;
  href: string;
  label: string;
}

interface FooterProps {
  brandName?: string;
  brandDescription?: string;
  socialLinks?: SocialLink[];
  navLinks?: FooterLink[];
  creatorName?: string;
  creatorUrl?: string;
  brandIcon?: React.ReactNode;
  className?: string;
}

export const Footer = ({
  brandName = "YourBrand",
  brandDescription = "Your description here",
  socialLinks = [],
  navLinks = [],
  creatorName,
  creatorUrl,
  brandIcon,
  className,
}: FooterProps) => {
  return (
    <section className={cn("relative w-full mt-0 overflow-hidden", className)}>
      <footer className="border-t bg-background mt-20 relative">
        <div className="max-w-7xl flex flex-col justify-between mx-auto min-h-[30rem] sm:min-h-[35rem] md:min-h-[40rem] relative p-4 py-10">
          <div className="flex flex-col mb-12 sm:mb-20 md:mb-0 w-full">
            <div className="w-full flex flex-col items-center">
              <div className="space-y-2 flex flex-col items-center flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-foreground text-3xl font-bold">
                    {brandName}
                  </span>
                </div>
                <p className="text-muted-foreground font-semibold text-center w-full max-w-sm sm:w-96 px-4 sm:px-0">
                  {brandDescription}
                </p>
              </div>

              {socialLinks.length > 0 && (
                <div className="flex mb-8 mt-3 gap-4">
                  {socialLinks.map((link, index) => (
                    <Link
                      key={index}
                      href={link.href}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <div className="w-6 h-6 hover:scale-110 duration-300">
                        {link.icon}
                      </div>
                      <span className="sr-only">{link.label}</span>
                    </Link>
                  ))}
                </div>
              )}

              {navLinks.length > 0 && (
                <div className="flex flex-wrap justify-center gap-4 text-sm font-medium text-muted-foreground max-w-full px-4">
                  {navLinks.map((link, index) => (
                    <Link
                      key={index}
                      className="hover:text-foreground duration-300 hover:font-semibold"
                      href={link.href}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-20 md:mt-24 flex flex-col gap-2 md:gap-1 items-center justify-center md:flex-row md:items-center md:justify-between px-4 md:px-0">
            <p className="text-base text-muted-foreground text-center md:text-left">
              ©{new Date().getFullYear()} {brandName}. All rights reserved.
            </p>
            {creatorName && creatorUrl && (
              <nav className="flex gap-4">
                <Link
                  href={creatorUrl}
                  target="_blank"
                  className="text-base text-muted-foreground hover:text-foreground transition-colors duration-300 hover:font-medium"
                >
                  Crafted by {creatorName}
                </Link>
              </nav>
            )}
          </div>
        </div>

        {/* Large background text */}
        <div
          className="bg-gradient-to-b from-foreground/20 via-foreground/10 to-transparent bg-clip-text text-transparent leading-none absolute left-1/2 -translate-x-1/2 bottom-40 md:bottom-32 font-extrabold tracking-tighter pointer-events-none select-none text-center px-4"
          style={{ fontSize: "clamp(3rem, 12vw, 10rem)", maxWidth: "95vw" }}
        >
          {brandName.toUpperCase()}
        </div>

        {/* Bottom logo */}
        <div className="absolute hover:border-foreground duration-400 drop-shadow-[0_0px_20px_rgba(0,0,0,0.5)] dark:drop-shadow-[0_0px_20px_rgba(255,255,255,0.3)] bottom-24 md:bottom-20 backdrop-blur-sm rounded-3xl bg-background/60 left-1/2 border-2 border-border flex items-center justify-center p-3 -translate-x-1/2 z-10">
          <div className="w-12 sm:w-16 md:w-24 h-12 sm:h-16 md:h-24 bg-gradient-to-br from-foreground to-foreground/80 rounded-2xl flex items-center justify-center shadow-lg">
            {brandIcon || (
              <NotepadTextDashed className="w-8 sm:w-10 md:w-14 h-8 sm:h-10 md:h-14 text-background drop-shadow-lg" />
            )}
          </div>
        </div>

        {/* Bottom line */}
        <div className="absolute bottom-32 sm:bottom-34 backdrop-blur-sm h-1 bg-gradient-to-r from-transparent via-border to-transparent w-full left-1/2 -translate-x-1/2"></div>

        {/* Bottom shadow */}
        <div className="bg-gradient-to-t from-background via-background/80 blur-[1em] to-background/40 absolute bottom-28 w-full h-24"></div>
      </footer>
    </section>
  );
};
```
