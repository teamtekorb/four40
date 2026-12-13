-- Four40 Export CRM: database schema
-- Run this in Supabase (it is safe to run again after an update): Dashboard > SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

-- ---------- Team members ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'exec' check (role in ('admin', 'exec')),
  created_at timestamptz not null default now()
);

-- First person to sign in becomes admin; everyone after is an export exec.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when exists (select 1 from public.profiles) then 'exec' else 'admin' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Leads ----------
create sequence if not exists public.lead_code_seq;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('L' || lpad(nextval('public.lead_code_seq')::text, 4, '0')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  company text not null,
  country text,
  city text,
  website text,
  buyer_type text,
  score text check (score in ('A', 'B', 'C')),
  source text,
  product text,
  offer text,
  contact_name text,
  title text,
  email text,
  phone text,
  linkedin_url text,
  current_supplier text,
  est_volume_containers numeric,
  stage text not null default '1 New',
  touches_sent int not null default 0,
  last_contact_date date,
  last_channel text,
  next_action text,
  next_action_date date,
  sample_awb text,
  quote_value_usd numeric,
  order_value_usd numeric,
  owner_id uuid references public.profiles(id) on delete set null,
  notes text,
  do_not_contact boolean not null default false,
  -- email sequence state
  seq_status text not null default 'none' check (seq_status in ('none', 'active', 'paused', 'replied', 'done')),
  seq_step int not null default 0,
  seq_thread_id text,
  next_email_at timestamptz
);

create index if not exists leads_owner_idx on public.leads (owner_id);
create index if not exists leads_stage_idx on public.leads (stage);
create index if not exists leads_email_idx on public.leads (lower(email));
create index if not exists leads_seq_idx on public.leads (seq_status, next_email_at);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads
  for each row execute function public.touch_updated_at();

-- ---------- Activity timeline ----------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  type text not null check (type in (
    'email_sent', 'email_reply', 'call', 'whatsapp', 'linkedin', 'meeting',
    'note', 'stage_change', 'sample', 'quote', 'order', 'enquiry'
  )),
  subject text,
  body text,
  meta jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists activities_lead_idx on public.activities (lead_id, created_at desc);
create index if not exists activities_type_idx on public.activities (type, created_at desc);

-- ---------- Email templates (the follow-up sequence) ----------
create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  step int not null unique check (step between 1 and 10),
  delay_days int not null default 0,
  subject text not null,
  body text not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- Phone notifications ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------- Internal state for the background jobs ----------
create table if not exists public.app_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- Version 2 additions (safe to re-run on an existing database) ----------
alter table public.leads add column if not exists domain text;
alter table public.leads add column if not exists source_url text;
alter table public.leads add column if not exists ai_opener text;
create index if not exists leads_domain_idx on public.leads (domain);

alter table public.activities drop constraint if exists activities_type_check;
alter table public.activities add constraint activities_type_check check (type in (
  'email_sent', 'email_reply', 'call', 'whatsapp', 'linkedin', 'meeting',
  'note', 'stage_change', 'sample', 'quote', 'order', 'enquiry'
));

-- One row per AI lead finder run, for the Settings page.
create table if not exists public.finder_runs (
  id uuid primary key default gen_random_uuid(),
  target text,
  status text not null default 'running',
  found int default 0,
  added int default 0,
  skipped int default 0,
  input_tokens int default 0,
  output_tokens int default 0,
  searches int default 0,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.leads enable row level security;
alter table public.activities enable row level security;
alter table public.email_templates enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_state enable row level security;
alter table public.finder_runs enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own or admin" on public.profiles;
create policy "profiles update own or admin" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid())));

-- Admins see every lead. Execs see their own leads and unassigned ones.
drop policy if exists "leads read" on public.leads;
create policy "leads read" on public.leads for select to authenticated
  using (public.is_admin() or owner_id = auth.uid() or owner_id is null);
drop policy if exists "leads insert" on public.leads;
create policy "leads insert" on public.leads for insert to authenticated with check (true);
drop policy if exists "leads update" on public.leads;
create policy "leads update" on public.leads for update to authenticated
  using (public.is_admin() or owner_id = auth.uid() or owner_id is null);
drop policy if exists "leads delete" on public.leads;
create policy "leads delete" on public.leads for delete to authenticated using (public.is_admin());

drop policy if exists "activities read" on public.activities;
create policy "activities read" on public.activities for select to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id));
drop policy if exists "activities insert" on public.activities;
create policy "activities insert" on public.activities for insert to authenticated
  with check (exists (select 1 from public.leads l where l.id = lead_id));

drop policy if exists "templates read" on public.email_templates;
create policy "templates read" on public.email_templates for select to authenticated using (true);
drop policy if exists "templates write" on public.email_templates;
create policy "templates write" on public.email_templates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "finder runs admin" on public.finder_runs;
create policy "finder runs admin" on public.finder_runs for select to authenticated using (public.is_admin());
-- app_state has no policies: only the server (service role) can touch it.

-- ---------- Starter email sequence (edit in the app under Templates) ----------
insert into public.email_templates (step, delay_days, subject, body) values
(1, 0, '{{product}} supply for {{company}} from an ISO 9001 Indian manufacturer',
'Hi {{first_name}},

{{ai_opener}}

I''m {{sender_name}} from Four40 Healthcare, an ISO 9001:2015 manufacturer of adult diapers, baby diapers, sanitary pads and wet wipes in Ahmedabad, India (since 2014).

We supply importers and distributors in {{country}} under our own brands and as private label. Compared with many current origins, Indian supply usually means competitive FOB pricing, flexible MOQs and shorter transit to the Gulf, South Asia and Africa.

Would it help if I sent our {{product}} spec sheet and FOB price list for {{company}}?

Best regards,
{{sender_name}}
Four40 Healthcare Pvt Ltd'),
(2, 3, 'Re: {{product}} supply for {{company}} from an ISO 9001 Indian manufacturer',
'Hi {{first_name}},

Following up on my note. Happy to ship free samples of our {{product}} to {{city}} so your team can compare quality and absorbency with what you sell today.

Shall I arrange them?

{{sender_name}}'),
(3, 7, 'Re: {{product}} supply for {{company}} from an ISO 9001 Indian manufacturer',
'Hi {{first_name}},

Quick one: we also make {{product}} as private label, with your brand on the pack, from a mixed container. Many distributors start with one 40ft container across 2 to 3 SKUs.

Is private label of interest to {{company}}, or do you prefer established brands?

{{sender_name}}'),
(4, 14, 'Re: {{product}} supply for {{company}} from an ISO 9001 Indian manufacturer',
'Hi {{first_name}},

I''ll close the loop here so I don''t crowd your inbox. If {{product}} sourcing becomes a priority for {{company}}, just reply to this email and I''ll send prices and samples the same day.

Best regards,
{{sender_name}}
Four40 Healthcare Pvt Ltd')
on conflict (step) do nothing;
