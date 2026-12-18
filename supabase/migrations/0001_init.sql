-- PartFinder initial schema for Junction 2027 (Problem Statement 2: The Missing Spare Part)
-- Enables trigram fuzzy matching, row-level security, realtime alerts, and atomic first-yes-wins claims.

create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- 1. Suppliers across Vidarbha industrial clusters
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('factory_store', 'dealer', 'repair_shop')),
  cluster text not null check (cluster in ('Hingna MIDC', 'Butibori MIDC', 'Kalmeshwar', 'MIHAN')),
  address text not null,
  lat double precision not null,
  lng double precision not null,
  phone text not null,
  trust_score integer not null default 80 check (trust_score >= 0 and trust_score <= 100),
  avg_response_mins integer not null default 12 check (avg_response_mins >= 1),
  verified boolean not null default false,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Verified substitute catalog (human-curated compatibility pairs)
create table if not exists public.part_substitutes (
  id uuid primary key default gen_random_uuid(),
  canonical_code text not null,
  substitute_code text not null,
  compatibility_note text not null,
  safety_caveat text not null default 'Verify dimensions, seal type, and load rating before installing.',
  created_at timestamptz not null default now(),
  unique (canonical_code, substitute_code)
);

-- 3. Supplier spare-parts inventory (supports imperfect/messy records & per-item opt-in sharing)
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  raw_name text not null,
  canonical_code text not null,
  part_category text not null check (part_category in ('bearing', 'sensor', 'belt', 'valve', 'seal', 'electrical', 'other')),
  brand text,
  spec text,
  quantity integer not null default 0 check (quantity >= 0),
  unit_price_inr integer check (unit_price_inr is null or unit_price_inr >= 0),
  is_shared boolean not null default true,
  confidence_score numeric(3, 2) not null default 1.00 check (confidence_score >= 0 and confidence_score <= 1),
  needs_review boolean not null default false,
  source_type text not null default 'manual' check (source_type in ('manual', 'register_photo', 'csv', 'whatsapp_text')),
  last_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_inventory_canonical_trgm
  on public.inventory_items using gin (canonical_code gin_trgm_ops);

create index if not exists idx_inventory_raw_name_trgm
  on public.inventory_items using gin (raw_name gin_trgm_ops);

create index if not exists idx_inventory_shared_supplier
  on public.inventory_items (supplier_id, is_shared)
  where is_shared = true and quantity > 0;

-- 4. Breakdown spare-part requests
create table if not exists public.spare_requests (
  id uuid primary key default gen_random_uuid(),
  requester_name text not null,
  factory_name text not null,
  cluster text not null check (cluster in ('Hingna MIDC', 'Butibori MIDC', 'Kalmeshwar', 'MIHAN')),
  lat double precision not null,
  lng double precision not null,
  raw_input text not null,
  canonical_code text not null,
  part_category text not null check (part_category in ('bearing', 'sensor', 'belt', 'valve', 'seal', 'electrical', 'other')),
  quantity integer not null default 1 check (quantity >= 1),
  urgency text not null check (urgency in ('line_down', 'urgent', 'routine')),
  status text not null default 'open' check (status in ('open', 'escalated', 'claimed', 'in_transit', 'resolved', 'cancelled')),
  claimed_supplier_id uuid references public.suppliers(id),
  claimed_item_id uuid references public.inventory_items(id),
  fulfilment_mode text not null default 'pickup' check (fulfilment_mode in ('pickup', 'simulated_rider')),
  downtime_cost_per_hour_inr integer not null default 15000 check (downtime_cost_per_hour_inr >= 0),
  search_radius_km integer not null default 10,
  matched_at timestamptz,
  resolved_at timestamptz,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Alerts fanned out to top-ranked nearby suppliers
create table if not exists public.request_alerts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.spare_requests(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  inventory_item_id uuid not null references public.inventory_items(id) on delete cascade,
  match_type text not null check (match_type in ('exact', 'substitute', 'fuzzy')),
  rank_score numeric(5, 2) not null,
  distance_km numeric(6, 2) not null,
  eta_minutes integer not null,
  caveat text,
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'expired')),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, supplier_id)
);

-- Atomic first-yes-wins RPC: prevents two suppliers from claiming the same breakdown request concurrently.
create or replace function public.claim_request_alert(
  p_request_id uuid,
  p_alert_id uuid,
  p_supplier_id uuid
)
returns table (
  claimed boolean,
  reason text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req_status text;
  v_alert_item_id uuid;
  v_alert_status text;
begin
  select status into v_req_status
  from public.spare_requests
  where id = p_request_id
  for update;

  if not found then
    return query select false, 'Request not found';
    return;
  end if;

  if v_req_status not in ('open', 'escalated') then
    return query select false, 'Already claimed or closed';
    return;
  end if;

  select inventory_item_id, status
  into v_alert_item_id, v_alert_status
  from public.request_alerts
  where id = p_alert_id
    and request_id = p_request_id
    and supplier_id = p_supplier_id
  for update;

  if not found then
    return query select false, 'Matching alert not found for supplier';
    return;
  end if;

  if v_alert_status <> 'sent' then
    return query select false, 'Alert is no longer active';
    return;
  end if;

  update public.spare_requests
  set
    status = 'claimed',
    claimed_supplier_id = p_supplier_id,
    claimed_item_id = v_alert_item_id,
    matched_at = now()
  where id = p_request_id;

  update public.request_alerts
  set
    status = 'accepted',
    responded_at = now()
  where id = p_alert_id;

  update public.request_alerts
  set
    status = 'expired',
    responded_at = now()
  where request_id = p_request_id
    and id <> p_alert_id
    and status = 'sent';

  return query select true, 'Claimed successfully';
end;
$$;

-- Enable Row-Level Security on all tables
alter table public.suppliers enable row level security;
alter table public.part_substitutes enable row level security;
alter table public.inventory_items enable row level security;
alter table public.spare_requests enable row level security;
alter table public.request_alerts enable row level security;

-- Read policies (demo & authenticated cluster discovery)
create policy "Public read suppliers"
  on public.suppliers for select
  using (true);

create policy "Public read verified substitutes"
  on public.part_substitutes for select
  using (true);

create policy "Public read shared or demo inventory"
  on public.inventory_items for select
  using (is_shared = true);

create policy "Public read spare requests"
  on public.spare_requests for select
  using (true);

create policy "Public read request alerts"
  on public.request_alerts for select
  using (true);

-- Write policies: mutations run through validated Next.js API routes / service-role or authenticated supplier scope.
-- shortcut: Round 1 prototype allows demo inserts/updates when authenticated or via server service client; tighten to auth.uid() supplier ownership before production pilot.
create policy "Authenticated insert suppliers"
  on public.suppliers for insert
  to authenticated
  with check (true);

create policy "Authenticated manage inventory"
  on public.inventory_items for all
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated manage requests"
  on public.spare_requests for all
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated manage alerts"
  on public.request_alerts for all
  to authenticated
  using (true)
  with check (true);

grant execute on function public.claim_request_alert(uuid, uuid, uuid) to anon, authenticated;

-- Enable Supabase Realtime for live supplier alerts & buyer tracker updates
alter publication supabase_realtime add table public.spare_requests;
alter publication supabase_realtime add table public.request_alerts;
