export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: "admin" | "exec";
};

export type Lead = {
  id: string;
  code: string;
  created_at: string;
  updated_at: string;
  company: string;
  country: string | null;
  city: string | null;
  website: string | null;
  buyer_type: string | null;
  score: string | null;
  source: string | null;
  product: string | null;
  offer: string | null;
  contact_name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  current_supplier: string | null;
  est_volume_containers: number | null;
  stage: string;
  touches_sent: number;
  last_contact_date: string | null;
  last_channel: string | null;
  next_action: string | null;
  next_action_date: string | null;
  sample_awb: string | null;
  quote_value_usd: number | null;
  order_value_usd: number | null;
  owner_id: string | null;
  notes: string | null;
  do_not_contact: boolean;
  seq_status: "none" | "active" | "paused" | "replied" | "done";
  seq_step: number;
  seq_thread_id: string | null;
  next_email_at: string | null;
  domain: string | null;
  source_url: string | null;
  ai_opener: string | null;
};

export type Activity = {
  id: string;
  lead_id: string;
  type: string;
  subject: string | null;
  body: string | null;
  meta: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
};

export type EmailTemplate = {
  id: string;
  step: number;
  delay_days: number;
  subject: string;
  body: string;
  active: boolean;
};
