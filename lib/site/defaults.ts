import type { Item, SectionId } from "./schema";

const OLD_SITE = "From the previous website. Confirm, then switch on.";
const img = (n: string) => `/site/img/${n}.webp`;

// Starting content, from the approved design prototype and the product catalogue.
// Facts nobody has confirmed yet start switched off, so they cannot go live by accident.
export const DEFAULT_CONTENT: Record<SectionId, Item> = {
  general: {
    company: "Four40 Health Care Pvt. Ltd.", logo: "", topline: "Manufacturer and exporter of hygiene products · Gujarat, India",
    notice: "", accent: "#d3222a", brand: "#34368f", footer: "Ahmedabad, Gujarat, India",
  },
  hero: {
    title: "Diapers, pads and wipes, manufactured for export",
    text: "Four40 Health Care is an Indian manufacturer of baby diapers, adult diapers, sanitary pads and wet wipes. We supply distributors, importers and private-label brands, from our own factory in Gujarat.",
    cta: "Request a quote", cta2: "Watch factory tour", video: "/site/hero.mp4", poster: img("hero-poster"), catalogue: "",
    stats: [
      { show: false, value: "10+", label: "Years manufacturing", note: "Based on starting in 2014. Confirm the year, then switch on." },
      { show: true, value: "4", label: "Own brands across 4 categories", note: "" },
      { show: true, value: "20+", label: "Sizes and pack formats", note: "" },
      { show: false, value: "15,000", label: "Dealers and stockists in India", note: OLD_SITE },
    ],
  },
  certs: {
    show: true,
    items: [
      { show: false, title: "ISO 9001:2015", text: "Quality management", icon: "medal", file: "", note: OLD_SITE },
      { show: false, title: "GMP compliant", text: "WHO good manufacturing practice", icon: "shield", file: "", note: OLD_SITE },
      { show: false, title: "93/42/EEC", text: "EU medical device directive", icon: "document", file: "", note: "From the previous website. The EU has replaced this directive with the MDR, so check what you hold." },
      { show: false, title: "IEC registered", text: "Licensed Indian exporter (DGFT)", icon: "globe", file: "", note: OLD_SITE },
      { show: true, title: "Own factory", text: "Vaghrol, Gujarat, India", icon: "factory", file: "", note: "" },
    ],
  },
  about: {
    show: true, kicker: "Company", title: "A family of hygiene brands, built in our own plant",
    intro: "Four40 Health Care Pvt. Ltd. manufactures, trades and exports baby diapers, adult diapers, sanitary pads and wet wipes. Quality, affordability and dependable supply are the three things we build every order around.",
    text: "Our products sell in India under four brands: Mommy Care, Simper, Four40 and LifeSpire. For export partners we produce the same products under our brands or yours, packed for your market.",
    brands: [
      { show: true, name: "Mommy Care", text: "Baby dry pants and reusable cloth diapers" },
      { show: true, name: "Simper", text: "Sanitary pads, day and night" },
      { show: true, name: "Four40", text: "Adult diapers, tape and pant type" },
      { show: true, name: "LifeSpire", text: "Baby wipes and bed bath wipes" },
    ],
    image: img("factory"), caption: "Manufacturing unit, Vaghrol, Gujarat",
  },
  products: {
    show: true, kicker: "Products", title: "Product range and specifications",
    intro: "Pick a category to see sizes, pack formats and construction. Every line is available for private label.",
    oem: "Available under your private label, with custom pack counts and bilingual packaging.",
    categories: [
      {
        show: true, title: "Baby diapers", brand: "Mommy Care", lines: [
          {
            show: true, name: "Baby dry pants", image: img("z-baby"),
            text: "Pant-style diapers with a comfortable fit that helps protect against rashes, and a wetness indicator that shows when it's time to change.",
            features: ["Up to 12 hours protection", "Wetness indicator", "Breathable outer cover", "3D leak guards", "Soft non-woven top sheet", "Elastic waist"],
            spec: { head: ["Size", "Baby weight", "Pack counts"], rows: [["Small", "4 to 8 kg", "1, 2, 5, 10, 20, 42"], ["Medium", "7 to 12 kg", "1, 2, 5, 10, 16, 32"], ["Large", "9 to 14 kg", "1, 2, 5, 10, 14, 30"], ["Extra large", "14 to 17 kg", "2, 5, 10, 12, 26"]] },
          },
          {
            show: true, name: "New born diapers", image: img("z-newborn"),
            text: "Gentle diapers sized for newborns up to 5 kg, with the same breathable, rash-protecting build as our dry pants.",
            features: ["Up to 12 hours protection", "Breathable material", "Soft on newborn skin", "Wetness indicator"],
            spec: { head: ["Size", "Baby weight", "Pack counts"], rows: [["New born", "Up to 5 kg", "5, 10, 20"]] },
          },
          {
            show: true, name: "Reusable cloth diaper", image: img("reusable"),
            text: "Printed, washable cloth diapers made from premium, skin-friendly materials. An eco-friendly line for modern retail.",
            features: ["Reusable 255+ times", "Organic cotton", "One size fits all", "0 lead or phthalates", "Lasts up to 12 hours", "Boxed retail pack"],
            spec: { head: ["Size", "Fit", "Pack"], rows: [["One size", "Adjustable snaps", "1 diaper, boxed"]] },
          },
        ],
      },
      {
        show: true, title: "Adult diapers", brand: "Four40", lines: [
          {
            show: true, name: "Adult diaper", image: img("z-adult"),
            text: "Unisex adult diapers for home care, hospitals and elder-care homes, with high absorption for up to 12 hours.",
            features: ["Tape and pant type", "Waist with 24 elastic strands", "3D leak guard", "Cloth-like breathable back sheet", "Sumitomo SAP core", "Unisex"],
            spec: { head: ["Size", "Waist", "Pack"], rows: [["Medium", "30 to 40 in", "10 diapers"], ["Large", "40 to 60 in", "10 diapers"], ["Extra large", "48 to 68 in", "10 diapers"]] },
          },
        ],
      },
      {
        show: true, title: "Sanitary pads", brand: "Simper", lines: [
          {
            show: true, name: "Maxi Regular", image: img("simper"), text: "Everyday pads with wings and high absorption, in a soft, hygienic cover.",
            features: ["With wings", "Soft cotton-feel cover", "High absorption"],
            spec: { head: ["Size", "Length", "Pack counts"], rows: [["L", "240 mm", "8, 20"], ["XL", "280 mm", "7, 20"], ["XXL", "320 mm", "6, 20"]] },
          },
          {
            show: true, name: "Ultra Fine", image: img("z-pads"), text: "Thin pads with wings for a discreet, comfortable feel.",
            features: ["With wings", "Ultra-thin", "Soft cover"],
            spec: { head: ["Size", "Length", "Pack"], rows: [["XL", "280 mm", "6"], ["XXL", "320 mm", "6"]] },
          },
          {
            show: true, name: "Night Edition", image: img("night"), text: "Longer Maxi Regular pads in value packs for overnight protection.",
            features: ["Night length", "Maxi Regular core", "Value packs"],
            spec: { head: ["Size", "Length", "Pack"], rows: [["XL", "280 mm", "60"], ["XXL", "320 mm", "40"]] },
          },
        ],
      },
      {
        show: true, title: "Wet wipes", brand: "LifeSpire", lines: [
          {
            show: true, name: "Baby wipes", image: img("wipes"), text: "Extra soft baby wipes enriched with aloe vera and olive oil.",
            features: ["Dermatologically tested", "Hypoallergenic", "pH balanced", "Water based", "Non-woven spunlace"],
            spec: { head: ["Pack", "Contents", "Use"], rows: [["72 wipes", "Aloe vera and olive oil", "Home"], ["10 wipes", "Aloe vera and olive oil", "Travel"]] },
          },
          {
            show: true, name: "Bed bath wipes", image: img("bedbath"), text: "Antimicrobial wipes for patient and guest hygiene without water.",
            features: ["Antimicrobial", "Gentle on skin", "Hygienically tested"],
            spec: { head: ["Pack", "Use"], rows: [["10 wipes", "Hotels, hospitals, salons, travel"]] },
          },
        ],
      },
    ],
  },
  factory: {
    show: true, kicker: "Factory", title: "See where your order is made",
    intro: "A 30-second drone tour of our manufacturing unit, office block and loading yard. Buyers are welcome to visit, or to book a live video walkthrough.",
    video: "/site/tour.mp4", poster: img("tour-poster"),
    photos: [
      { show: true, image: img("f1"), alt: "Factory and office from above" },
      { show: true, image: img("f3"), alt: "Trucks at the loading bay" },
      { show: true, image: img("f2"), alt: "Office building" },
    ],
    capacity: [
      { show: false, value: "", label: "Covered factory area", note: "Add the area in sq ft" },
      { show: false, value: "", label: "Diaper capacity", note: "Add pieces per month" },
      { show: false, value: "", label: "Pad capacity", note: "Add pieces per month" },
      { show: false, value: "", label: "Monthly export capacity", note: "Add containers per month" },
    ],
  },
  quality: {
    show: true, kicker: "Quality", title: "Checked from raw material to sealed carton",
    intro: "Quality is one of our core values. Every batch passes checks by our QA team, and raw materials come only from verified suppliers.",
    steps: [
      ["Raw material", "Non-woven, fluff pulp and SAP sourced from verified suppliers, checked on arrival."],
      ["In-line checks", "QA monitors the production cycle from the first piece of each run."],
      ["Product testing", "Absorption, leakage and fit checked on samples from every batch."],
      ["Packing", "Sealed, labelled and cartoned to the buyer's market requirements."],
      ["Dispatch", "Loading photos and documents shared before the container leaves."],
    ].map(([title, text]) => ({ show: false, title, text, note: "Draft wording. Check it against your real QC procedure, then switch on." })),
  },
  export: {
    show: true, kicker: "Export & private label", title: "Your brand or ours, shipped to your port",
    intro: "Start with our brands to test the market, or launch your own label on products that are already proven. Mixed containers let you combine categories in one shipment.",
    terms: [
      { show: false, value: "", label: "Minimum order", note: "Add MOQ per SKU" },
      { show: false, value: "", label: "Price basis", note: "FOB, CIF or both" },
      { show: false, value: "", label: "Lead time", note: "Add days after artwork approval" },
      { show: false, value: "", label: "Payment", note: "Advance, LC or other" },
    ],
    steps: [
      ["Enquiry", "Tell us your country, categories, sizes and monthly volume."],
      ["Samples & price", "We send samples and a quote with MOQ and terms."],
      ["Artwork", "Your design, or we adapt ours with your market's language and labelling."],
      ["Production", "Made and checked in our Gujarat plant."],
      ["Shipment", "Export documents, loading photos and tracking to your port."],
    ].map(([title, text]) => ({ show: true, title, text, note: "" })),
    markets: [
      { show: true, title: "Gulf (GCC)", text: "UAE, Saudi Arabia, Oman, Kuwait, Qatar and Bahrain. Bilingual Arabic and English packs.", tag: "Priority market" },
      { show: true, title: "South Asia", text: "Sri Lanka, Nepal, Bangladesh and the Maldives, a short shipment from India.", tag: "Priority market" },
      { show: true, title: "Africa", text: "Distributors in West, Central and Southern Africa, with mixed containers to start.", tag: "Growing market" },
    ],
  },
  faq: {
    show: true, kicker: "Buyer FAQ", title: "Questions importers ask us first", intro: "Something else on your mind? Send it with your quote request.",
    items: [
      { show: true, q: "Can you make diapers or pads under our own brand?", a: "Yes. Every product on this page is available for private label. You send your artwork, or we adapt one for you, and we print and pack it in your brand.", note: "" },
      { show: false, q: "What is your minimum order?", a: "Mixed containers across categories are possible.", note: "Add MOQ per SKU and per container, then switch on." },
      { show: true, q: "Can we get samples before ordering?", a: "Yes. Tell us the sizes you need and we courier samples to you.", note: "Add who pays for samples and courier, if you want to say so." },
      { show: false, q: "Which certificates can you share?", a: "ISO 9001:2015, GMP, an IEC export code and 93/42/EEC compliance. We share copies on request.", note: OLD_SITE },
      { show: false, q: "How long does production and shipping take?", a: "", note: "Add days from artwork approval to dispatch." },
      { show: false, q: "Which payment terms do you accept?", a: "", note: "Add your terms, for example advance and LC." },
    ],
  },
  quote: {
    kicker: "Request a quote", title: "Get prices for your market", intro: "Share a few details and our export team replies with prices, MOQ and a sample plan.",
    countries: ["United Arab Emirates", "Saudi Arabia", "Oman", "Kuwait", "Qatar", "Bahrain", "Sri Lanka", "Nepal", "Bangladesh", "Maldives", "Nigeria", "Ghana", "Other"],
    volumes: ["Trial order", "1 container", "2 to 5 containers", "More than 5 containers"],
    thanks: "Thank you. We received your request and our export team will reply soon.",
  },
  contact: {
    whatsapp: "+91 81548 14440", phone: "", email: "care@four40.in",
    factory: "Mushahid Bagh, Vaghrol-Kakoshi Road, Vaghrol 384266, Gujarat, India",
    office: "401 Ashman Complex, behind Ganesh Plaza, C G Road, Navrangpura, Ahmedabad 380009",
    social: [],
  },
  seo: {
    title: "Four40 Health Care | Diaper, pad and wipes manufacturer, India",
    description: "Indian manufacturer and exporter of baby diapers, adult diapers, sanitary pads and wet wipes. Own brands and private label for importers and distributors.",
    image: img("factory"), index: true,
  },
};
