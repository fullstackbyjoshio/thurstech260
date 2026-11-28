// Shared by the browser (Astro/React, via the @shared alias) and the Deno Edge Function (via deno.json import map).
// Only depends on "zod". Do not add other imports here.
import { z } from "zod";

export const NIGERIAN_STATES = [
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo",
  "Ekiti","Enugu","FCT (Abuja)","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos",
  "Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara",
] as const;

/** Accepts 080…/081…/070…/090…/091… and +234…/234…; returns E.164 (+234XXXXXXXXXX) or null. */
export function normalizeNigerianPhone(raw: string): string | null {
  const d = raw.replace(/[\s\-().]/g, "");
  const m = /^(?:\+234|234|0)([789][01]\d{8})$/.exec(d);
  return m ? `+234${m[1]}` : null;
}

export const enquiryItemSchema = z
  .object({ product_id: z.string().uuid(), quantity: z.number().int().min(1).max(500) })
  .strict();

export const enquirySchema = z
  .object({
    idempotency_key: z.string().uuid(),
    turnstile_token: z.string().min(1).max(2048),
    customer_name: z.string().trim().min(2, "Enter your name").max(100),
    phone: z.string().trim().max(20).transform((v, ctx) => {
      const n = normalizeNigerianPhone(v);
      if (!n) { ctx.addIssue({ code: "custom", message: "Enter a valid Nigerian phone number" }); return z.NEVER; }
      return n;
    }),
    email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(120)]).optional(),
    state: z.enum(NIGERIAN_STATES, { errorMap: () => ({ message: "Select your state" }) }),
    city: z.string().trim().min(2, "Enter your city or town").max(80),
    notes: z.string().trim().max(500).optional(),
    consent: z.literal(true, { errorMap: () => ({ message: "Consent is required to send your enquiry" }) }),
    items: z.array(enquiryItemSchema).min(1, "Your enquiry is empty").max(50)
      .refine((a) => new Set(a.map((i) => i.product_id)).size === a.length, "Duplicate products"),
  })
  .strict();

export type EnquiryInput = z.input<typeof enquirySchema>;
export type EnquiryParsed = z.output<typeof enquirySchema>;
