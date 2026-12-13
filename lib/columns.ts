// Column headers used by the Excel / Google Sheets lead tracker, mapped to database fields.
export const EXPORT_COLUMNS: [string, string][] = [
  ["Lead ID", "code"],
  ["Date added", "created_at"],
  ["Company", "company"],
  ["Country", "country"],
  ["City", "city"],
  ["Website", "website"],
  ["Buyer type", "buyer_type"],
  ["Score", "score"],
  ["Source", "source"],
  ["Products of interest", "product"],
  ["Offer", "offer"],
  ["Contact name", "contact_name"],
  ["Title", "title"],
  ["Email", "email"],
  ["WhatsApp / phone", "phone"],
  ["LinkedIn URL", "linkedin_url"],
  ["Current supplier / origin", "current_supplier"],
  ["Est. annual volume (containers)", "est_volume_containers"],
  ["Stage", "stage"],
  ["Touches sent", "touches_sent"],
  ["Last contact date", "last_contact_date"],
  ["Last channel", "last_channel"],
  ["Next action", "next_action"],
  ["Next action date", "next_action_date"],
  ["Sample AWB", "sample_awb"],
  ["Quote value (USD)", "quote_value_usd"],
  ["Order value (USD)", "order_value_usd"],
  ["Owner", "owner_id"],
  ["Notes", "notes"],
];

// Fields that can be imported (Lead ID, date added and owner are set by the app).
export const IMPORT_FIELDS = EXPORT_COLUMNS.filter(([, k]) => !["code", "created_at", "owner_id"].includes(k));
export const NUMERIC_FIELDS = ["est_volume_containers", "quote_value_usd", "order_value_usd", "touches_sent"];
export const DATE_FIELDS = ["last_contact_date", "next_action_date"];
