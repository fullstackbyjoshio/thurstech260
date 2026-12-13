export const homeCopy = {
  services: {
    eyebrow: "Services",
    heading: "What we do",
    introduction: "From browsing HVAC equipment to installation, repairs and ongoing service.",
    action: "Browse units",
    explorePrefix: "Explore",
  },
  categories: {
    eyebrow: "Find what you need",
    heading: "Shop by category",
  },
  whyChoose: {
    eyebrow: "Why THURSTECH",
    heading: "Why choose THURSTECH?",
  },
  howItWorks: {
    eyebrow: "Simple steps",
    heading: "How it works",
  },
  serviceArea: {
    label: "Service area",
    location: "Sagamu, Ogun State",
    action: "Chat on WhatsApp",
  },
  feedback: {
    eyebrow: "Customer feedback",
    heading: "What customers say",
  },
  faq: {
    eyebrow: "FAQ",
    heading: "Questions, answered.",
    introduction: "A few things people often ask. Need help with something else?",
    action: "Contact us",
  },
  finalCta: {
    heading: "Need help choosing?",
    introduction: "Talk to our team.",
    whatsapp: "WhatsApp us",
    callPrefix: "Call",
  },
  featuredProducts: {
    heading: "Featured products",
  },
} as const;

export const services = [
  {
    key: "sell",
    title: "Sell",
    description: "HVAC equipment and electronics from multiple manufacturers.",
    href: "/products/",
    image: "/service-section-images/sell.webp",
    imageAlt: "THURSTECH technician servicing a Hisense outdoor air conditioner",
  },
  {
    key: "install",
    title: "Install",
    description: "Installation and commissioning for homes, businesses and industry.",
    href: "/services/",
    image: "/service-section-images/install.webp",
    imageAlt: "Technician installing an outdoor air conditioner",
  },
  {
    key: "service",
    title: "Service",
    description: "Repairs, troubleshooting and preventive maintenance.",
    href: "/services/",
    image: "/service-section-images/service.webp",
    imageAlt: "THURSTECH technician repairing an indoor air conditioner",
  },
] as const;

export const categories = [
  { title: "Air Conditioners", slug: "air-conditioners", icon: "snowflake" },
  { title: "Commercial & Industrial HVAC", slug: "commercial-industrial-hvac", icon: "factory" },
  { title: "Refrigerators & Freezers", slug: "refrigerators-freezers", icon: "refrigerator" },
  { title: "Televisions", slug: "televisions", icon: "tv" },
  { title: "Washing Machines", slug: "washing-machines", icon: "washing-machine" },
  { title: "Accessories", slug: "accessories", icon: "plug" },
] as const;

export const reasons = [
  { text: "CAC registered (RC 1577031)", icon: "badge-check" },
  { text: "Panasonic, LG and Hisense", icon: "tag" },
  { text: "Quotes on WhatsApp", icon: "message-circle" },
  { text: "Sales, installation and service in one place", icon: "wrench" },
  { text: "Based in Sagamu, Ogun State", icon: "map-pin" },
  { text: "Send an enquiry list in one message", icon: "list-checks" },
] as const;

export const steps = [
  { title: "Pick your unit", description: "Browse the products and choose the unit you need." },
  { title: "Send an enquiry", description: "Add your selections to an enquiry and send it to us." },
  { title: "Get a quote on WhatsApp", description: "We’ll follow up about your enquiry on WhatsApp." },
] as const;

export const faqs = [
  {
    question: "Which brands do you sell?",
    answer: "We list Panasonic, LG and Hisense products.",
    ownerConfirm: true,
  },
  {
    question: "Where do you work?",
    answer: "THURSTECH is based in Sagamu, Ogun State.",
    ownerConfirm: true,
  },
  {
    question: "How do I get a quote?",
    answer: "Send an enquiry for the products you’re interested in, and we’ll follow up on WhatsApp.",
    ownerConfirm: true,
  },
  {
    question: "Do you install and service units as well as sell them?",
    answer: "Yes. THURSTECH sells, installs and services HVAC units.",
  },
  {
    question: "Is sending an enquiry the same as placing an order?",
    answer: "No. Submitting an enquiry does not by itself create an order.",
  },
] as const;

export type Testimonial = {
  quote: string;
  name: string;
  image?: string;
  imageAlt?: string;
};

export const testimonials: Testimonial[] = [];
