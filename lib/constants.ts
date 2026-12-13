// Dropdown values, kept the same as the Excel / Google Sheets lead tracker.
export const STAGES = [
  "1 New", "2 Contacted", "3 Replied", "4 Sample sent",
  "5 Negotiation", "6 Order won", "Lost", "Nurture",
] as const;
export const MARKETS = [
  "UAE", "Saudi Arabia", "Oman", "Kuwait", "Qatar", "Bahrain", "Sri Lanka", "Nepal",
  "Maldives", "Bangladesh", "Mauritius", "Mozambique", "Somalia", "Djibouti", "Sudan",
  "Ghana", "Kenya", "Tanzania", "Uganda", "Iraq", "Other",
];
export const BUYER_TYPES = [
  "Importer/distributor", "Wholesaler", "Retail chain", "Pharmacy chain",
  "Hospital/clinic", "E-commerce seller", "NGO/UN/tender", "Trader (re-export)",
];
export const OFFERS = ["Own brand", "Private label/OEM", "Tender/institutional"];
export const PRODUCTS = ["Adult diapers", "Baby diapers", "Sanitary pads", "Wet wipes", "Multiple"];
export const SOURCES = [
  "Trade data", "B2B portal RFQ", "LinkedIn", "Google/Maps", "Trade fair",
  "Embassy/FIEO", "Tender portal", "Referral", "Inbound website",
];
export const SCORES = ["A", "B", "C"];
export const CHANNELS = ["Email", "WhatsApp", "LinkedIn", "Call", "Meeting"];

export const SCORE_HELP: Record<string, string> = {
  A: "Imports HS 9619 (diapers/pads) now",
  B: "Sells hygiene/FMCG, imports other goods",
  C: "Retail only",
};

export const STAGE_COLORS: Record<string, string> = {
  "1 New": "bg-slate-100 text-slate-700",
  "2 Contacted": "bg-sky-100 text-sky-800",
  "3 Replied": "bg-amber-100 text-amber-800",
  "4 Sample sent": "bg-violet-100 text-violet-800",
  "5 Negotiation": "bg-orange-100 text-orange-800",
  "6 Order won": "bg-emerald-100 text-emerald-800",
  Lost: "bg-rose-100 text-rose-700",
  Nurture: "bg-stone-100 text-stone-600",
};

export const OPEN_STAGES = ["1 New", "2 Contacted", "3 Replied", "4 Sample sent", "5 Negotiation"];
