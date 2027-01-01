// What can be edited on the public website. The admin editor, the validation on save and the
// live/preview filtering are all driven by this one description, so a new field is added here once.

export type SimpleType = "text" | "textarea" | "url" | "color" | "toggle" | "image" | "video" | "file" | "strings" | "table" | "select";
export type Field =
  | { key: string; label: string; type: SimpleType; help?: string; max?: number; options?: string[]; def?: boolean; private?: boolean }
  | { key: string; label: string; type: "list"; help?: string; noun: string; title: string; fields: Field[]; max?: number };
export type Section = { id: SectionId; title: string; desc: string; anchor: string; fields: Field[] };
export type Table = { head: string[]; rows: string[][] };
// Values are checked against the schema at runtime (see clean.ts).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Item = Record<string, any>;

export const SECTION_IDS = ["general", "contact", "hero", "certs", "about", "products", "factory", "quality", "export", "faq", "quote", "seo"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

const show: Field = { key: "show", label: "Show on the live site", type: "toggle", def: true };
const note: Field = { key: "note", label: "Private note (never shown on the website)", type: "text", private: true };
const head: Field[] = [
  { key: "kicker", label: "Small label", type: "text", max: 60 },
  { key: "title", label: "Heading", type: "text", max: 140 },
  { key: "intro", label: "Introduction", type: "textarea" },
];
const steps = (label: string): Field => ({
  key: "steps", label, type: "list", noun: "step", title: "title", max: 8,
  fields: [show, { key: "title", label: "Step", type: "text", max: 60 }, { key: "text", label: "Description", type: "textarea" }, note],
});
const figures = (key: string, label: string, help: string): Field => ({
  key, label, type: "list", noun: "figure", title: "label", max: 6, help,
  fields: [show, { key: "value", label: "Figure", type: "text", max: 40 }, { key: "label", label: "What it means", type: "text", max: 80 }, note],
});

export const ICONS = ["medal", "shield", "document", "globe", "factory"];

export const SECTIONS: Section[] = [
  {
    id: "general", title: "Brand and header", desc: "Company name, logo, colours, notice bar and footer", anchor: "top",
    fields: [
      { key: "company", label: "Company name", type: "text", max: 120 },
      { key: "logo", label: "Logo image", type: "image", help: "Leave empty to use the FOUR40 text logo." },
      { key: "topline", label: "Line above the menu", type: "text" },
      { key: "notice", label: "Notice bar", type: "text", help: "For news such as a trade fair. Leave empty to hide it." },
      { key: "accent", label: "Accent colour (buttons)", type: "color" },
      { key: "brand", label: "Brand colour (headings, icons)", type: "color" },
      { key: "footer", label: "Footer line", type: "text" },
    ],
  },
  {
    id: "hero", title: "Top of the page", desc: "Headline, drone video and key figures", anchor: "top",
    fields: [
      { key: "title", label: "Headline", type: "text", max: 140 },
      { key: "text", label: "Text under the headline", type: "textarea" },
      { key: "cta", label: "Main button", type: "text", max: 40 },
      { key: "cta2", label: "Second button (goes to the factory video)", type: "text", max: 40 },
      { key: "video", label: "Background video", type: "video", help: "MP4, silent, ideally under 5 MB so it loads fast on phones." },
      { key: "poster", label: "Picture shown before the video loads", type: "image" },
      { key: "catalogue", label: "Catalogue PDF", type: "file", help: "Adds a Download catalogue button." },
      figures("stats", "Key figures", "Only confirmed figures should be switched on."),
    ],
  },
  {
    id: "certs", title: "Certificates", desc: "The certificate strip under the headline", anchor: "certs",
    fields: [
      show,
      {
        key: "items", label: "Certificates", type: "list", noun: "certificate", title: "title", max: 10,
        fields: [show, { key: "title", label: "Name", type: "text", max: 60 }, { key: "text", label: "Description", type: "text", max: 120 },
          { key: "icon", label: "Icon", type: "select", options: ICONS }, { key: "file", label: "Certificate copy (PDF)", type: "file" }, note],
      },
    ],
  },
  {
    id: "about", title: "Company", desc: "Introduction, brands and factory photo", anchor: "about",
    fields: [
      show, ...head,
      { key: "text", label: "More text", type: "textarea" },
      {
        key: "brands", label: "Brands", type: "list", noun: "brand", title: "name", max: 8,
        fields: [show, { key: "name", label: "Brand", type: "text", max: 60 }, { key: "text", label: "What it covers", type: "text", max: 160 }],
      },
      { key: "image", label: "Photo", type: "image" },
      { key: "caption", label: "Photo caption", type: "text", max: 120 },
    ],
  },
  {
    id: "products", title: "Products", desc: "Categories, products, sizes, pack counts and photos", anchor: "products",
    fields: [
      show, ...head,
      { key: "oem", label: "Private-label line under each product", type: "text" },
      {
        key: "categories", label: "Categories", type: "list", noun: "category", title: "title", max: 12,
        fields: [
          show, { key: "title", label: "Category", type: "text", max: 60 }, { key: "brand", label: "Brand", type: "text", max: 60 },
          {
            key: "lines", label: "Products", type: "list", noun: "product", title: "name", max: 30,
            fields: [
              show, { key: "name", label: "Product name", type: "text", max: 80 }, { key: "image", label: "Photo", type: "image" },
              { key: "text", label: "Description", type: "textarea" },
              { key: "features", label: "Features (one per line)", type: "strings" },
              { key: "spec", label: "Sizes and packs", type: "table" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "factory", title: "Factory", desc: "Tour video, photos and capacity", anchor: "factory",
    fields: [
      show, ...head,
      { key: "video", label: "Tour video", type: "video" },
      { key: "poster", label: "Picture shown before the video plays", type: "image" },
      {
        key: "photos", label: "Photos", type: "list", noun: "photo", title: "alt", max: 24,
        fields: [show, { key: "image", label: "Photo", type: "image" }, { key: "alt", label: "Describe the photo", type: "text", max: 160 }],
      },
      figures("capacity", "Capacity", "Buyers ask for these first. Fill in the figure and switch it on."),
    ],
  },
  { id: "quality", title: "Quality", desc: "Quality process from raw material to dispatch", anchor: "quality", fields: [show, ...head, steps("Quality steps")] },
  {
    id: "export", title: "Export and private label", desc: "Terms, order steps and markets", anchor: "export",
    fields: [
      show, ...head,
      figures("terms", "Trade terms", "Fill in your MOQ, price basis, lead time and payment terms, then switch them on."),
      steps("Order steps"),
      {
        key: "markets", label: "Markets", type: "list", noun: "market", title: "title", max: 9,
        fields: [show, { key: "title", label: "Region", type: "text", max: 60 }, { key: "text", label: "Description", type: "textarea" }, { key: "tag", label: "Tag", type: "text", max: 40 }],
      },
    ],
  },
  {
    id: "faq", title: "Buyer questions", desc: "Questions importers ask, with answers", anchor: "faq",
    fields: [
      show, ...head,
      {
        key: "items", label: "Questions", type: "list", noun: "question", title: "q", max: 40,
        fields: [show, { key: "q", label: "Question", type: "text" }, { key: "a", label: "Answer", type: "textarea" }, note],
      },
    ],
  },
  {
    id: "quote", title: "Quote form", desc: "The enquiry form that creates leads in this CRM", anchor: "rfq",
    fields: [
      ...head,
      { key: "countries", label: "Countries in the list (one per line)", type: "strings" },
      { key: "volumes", label: "Monthly volume choices (one per line)", type: "strings" },
      { key: "thanks", label: "Message after sending", type: "textarea" },
    ],
  },
  {
    id: "contact", title: "Contact details", desc: "Phone, WhatsApp, email, addresses and social links", anchor: "rfq",
    fields: [
      { key: "whatsapp", label: "WhatsApp number, with country code", type: "text", max: 30 },
      { key: "phone", label: "Phone, if different from WhatsApp", type: "text", max: 30 },
      { key: "email", label: "Email", type: "text", max: 120 },
      { key: "factory", label: "Factory address", type: "textarea" },
      { key: "office", label: "Office address", type: "textarea" },
      {
        key: "social", label: "Social links", type: "list", noun: "link", title: "name", max: 8,
        fields: [show, { key: "name", label: "Name", type: "text", max: 40 }, { key: "url", label: "Address (https://…)", type: "url" }],
      },
    ],
  },
  {
    id: "seo", title: "Google and sharing", desc: "Search title, description and share picture", anchor: "top",
    fields: [
      { key: "title", label: "Title in Google", type: "text", max: 80 },
      { key: "description", label: "Description in Google", type: "textarea", max: 300 },
      { key: "image", label: "Picture when the link is shared", type: "image" },
      { key: "index", label: "Let Google list the website", type: "toggle" },
    ],
  },
];

export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id);
