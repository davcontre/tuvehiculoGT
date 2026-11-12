-- tuvehiculoGT — esquema inicial Supabase/PostgreSQL
-- Ejecutar en un proyecto Supabase nuevo. Subastas se preparan, pero no se habilitan pujas reales todavía.
-- v0.1.1: vehicles y vehicle_images usan los mismos nombres de columnas y estados que la aplicación (app/).
-- En un proyecto que ya tiene datos, comparar primero con el esquema existente antes de ejecutar.
create extension if not exists pgcrypto;

create type public.app_role as enum ('customer','seller','company','admin');
create type public.vehicle_status as enum ('draft','published','paused','sold');
create type public.vehicle_source as enum ('own_inventory','import','third_party');
create type public.auction_status as enum ('draft','scheduled','open','closed','awarded','cancelled');
create type public.lot_status as enum ('draft','scheduled','open','closed','awarded','withdrawn');
create type public.participant_status as enum ('pending','approved','rejected','suspended');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  tax_id text,
  contact_name text,
  contact_email text,
  contact_phone text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected','suspended')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner','manager','member')),
  created_at timestamptz not null default now(),
  primary key(company_id,user_id)
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  brand text not null,
  model text not null,
  vehicle_year integer not null check (vehicle_year between 1900 and 2100),
  category text,
  price numeric(12,2) not null check (price > 0),
  mileage integer check (mileage is null or mileage >= 0),
  transmission text,
  fuel_type text,
  description text,
  vin text,
  source_type public.vehicle_source not null default 'own_inventory',
  status public.vehicle_status not null default 'draft',
  is_featured boolean not null default false,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index vehicles_status_created_idx on public.vehicles(status,created_at desc);
create index vehicles_owner_idx on public.vehicles(owner_id);
create index vehicles_search_idx on public.vehicles using gin (to_tsvector('spanish', coalesce(brand,'') || ' ' || coalesce(model,'') || ' ' || coalesce(description,'')));

create table public.vehicle_images (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  image_url text not null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique(vehicle_id,image_url)
);
create index vehicle_images_vehicle_idx on public.vehicle_images(vehicle_id);

create table public.vehicle_inquiries (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  name text,
  email text,
  phone text,
  message text,
  source text not null default 'app',
  created_at timestamptz not null default now()
);

-- Subastas: estructura creada desde el MVP; el módulo debe permanecer inactivo hasta aprobación comercial/legal.
create table public.auction_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  company_id uuid references public.companies(id) on delete set null,
  status public.auction_status not null default 'draft',
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  timezone text not null default 'America/Guatemala',
  terms_version text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table public.auction_lots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.auction_events(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  lot_number text not null,
  status public.lot_status not null default 'draft',
  starting_price_gtq numeric(12,2) not null check (starting_price_gtq >= 0),
  reserve_price_gtq numeric(12,2) check (reserve_price_gtq is null or reserve_price_gtq >= starting_price_gtq),
  minimum_increment_gtq numeric(12,2) not null default 500 check (minimum_increment_gtq > 0),
  current_price_gtq numeric(12,2),
  bid_count integer not null default 0 check (bid_count >= 0),
  winner_user_id uuid references public.profiles(id) on delete set null,
  awarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id,lot_number)
);

create table public.auction_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.auction_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status public.participant_status not null default 'pending',
  terms_accepted_at timestamptz,
  verified_at timestamptz,
  deposit_status text not null default 'not_required' check (deposit_status in ('not_required','pending','received','refunded','forfeited')),
  created_at timestamptz not null default now(),
  unique(event_id,user_id)
);

create table public.auction_rules (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.auction_events(id) on delete cascade,
  rule_key text not null,
  rule_value jsonb not null,
  created_at timestamptz not null default now(),
  unique(event_id,rule_key)
);

-- No INSERT/UPDATE policy for clients: offers reales deberán pasar por una función transaccional segura del servidor.
create table public.auction_bids (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.auction_lots(id) on delete restrict,
  participant_id uuid not null references public.auction_participants(id) on delete restrict,
  amount_gtq numeric(12,2) not null check (amount_gtq > 0),
  status text not null default 'accepted' check (status in ('accepted','outbid','withdrawn','invalidated')),
  placed_at timestamptz not null default now(),
  request_id uuid not null default gen_random_uuid(),
  unique(request_id)
);
create index auction_bids_lot_amount_idx on public.auction_bids(lot_id,amount_gtq desc,placed_at asc);

create table public.auction_results (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null unique references public.auction_lots(id) on delete restrict,
  winning_bid_id uuid references public.auction_bids(id) on delete set null,
  winner_user_id uuid references public.profiles(id) on delete set null,
  final_price_gtq numeric(12,2),
  outcome text not null check (outcome in ('awarded','reserve_not_met','no_bids','cancelled')),
  adjudicated_by uuid references public.profiles(id) on delete set null,
  adjudicated_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid references public.vehicles(id) on delete set null,
  auction_result_id uuid references public.auction_results(id) on delete set null,
  payer_user_id uuid references public.profiles(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  basis_amount_gtq numeric(12,2) not null check (basis_amount_gtq >= 0),
  rate_percent numeric(6,3) not null check (rate_percent >= 0 and rate_percent <= 100),
  amount_gtq numeric(12,2) not null check (amount_gtq >= 0),
  status text not null default 'pending' check (status in ('pending','invoiced','paid','waived','cancelled')),
  created_at timestamptz not null default now()
);

create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings(key,value,description) values
 ('auctions_enabled','false'::jsonb,'Interruptor global: habilitar subastas solo tras revisión comercial y legal'),
 ('currency','"GTQ"'::jsonb,'Moneda de la plataforma'),
 ('country','"GT"'::jsonb,'País inicial de operación')
on conflict(key) do nothing;

-- Perfil al crear una cuenta. El rol siempre se crea como customer; no aceptar role desde metadata del cliente.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id,full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name','')) on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_images enable row level security;
alter table public.vehicle_inquiries enable row level security;
alter table public.auction_events enable row level security;
alter table public.auction_lots enable row level security;
alter table public.auction_participants enable row level security;
alter table public.auction_rules enable row level security;
alter table public.auction_bids enable row level security;
alter table public.auction_results enable row level security;
alter table public.commissions enable row level security;
alter table public.platform_settings enable row level security;

create policy "profiles read own or admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles update own limited app fields" on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy "read published or own vehicles" on public.vehicles for select using (status = 'published' or owner_id = auth.uid() or public.is_admin());
create policy "signed in users create own vehicle drafts" on public.vehicles for insert to authenticated with check (owner_id = auth.uid() and status = 'draft');
-- El propietario edita y cambia el estado de sus vehículos; un vehículo vendido ya no se modifica.
create policy "owners update own non-sold listings" on public.vehicles for update to authenticated using ((owner_id = auth.uid() and status <> 'sold') or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy "read images of visible vehicles" on public.vehicle_images for select using (exists(select 1 from public.vehicles v where v.id=vehicle_id and (v.status='published' or v.owner_id=auth.uid() or public.is_admin())));
create policy "owners or admins manage images" on public.vehicle_images for all to authenticated using (public.is_admin() or exists(select 1 from public.vehicles v where v.id=vehicle_id and v.owner_id=auth.uid())) with check (public.is_admin() or exists(select 1 from public.vehicles v where v.id=vehicle_id and v.owner_id=auth.uid()));
create policy "create inquiries" on public.vehicle_inquiries for insert with check (user_id is null or user_id=auth.uid());
create policy "read own inquiries or admin" on public.vehicle_inquiries for select using (user_id=auth.uid() or public.is_admin() or exists(select 1 from public.vehicles v where v.id=vehicle_id and v.owner_id=auth.uid()));
create policy "company members read own company" on public.companies for select to authenticated using (public.is_admin() or exists(select 1 from public.company_members m where m.company_id=id and m.user_id=auth.uid()));
create policy "members read memberships" on public.company_members for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "public read scheduled auctions only when global enabled" on public.auction_events for select using ((status in ('scheduled','open','closed','awarded') and coalesce((select (value::text)::boolean from public.platform_settings where key='auctions_enabled'),false)) or public.is_admin());
create policy "public read lots for visible events" on public.auction_lots for select using (public.is_admin() or exists(select 1 from public.auction_events e where e.id=event_id and e.status in ('scheduled','open','closed','awarded') and coalesce((select (value::text)::boolean from public.platform_settings where key='auctions_enabled'),false)));
create policy "participants read own applications" on public.auction_participants for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "participants apply when auctions enabled" on public.auction_participants for insert to authenticated with check (user_id=auth.uid() and status='pending' and exists(select 1 from public.auction_events e where e.id=event_id and e.status in ('scheduled','open') and coalesce((select (value::text)::boolean from public.platform_settings where key='auctions_enabled'),false)));
create policy "rules visible only to admins or enabled events" on public.auction_rules for select using (public.is_admin() or (coalesce((select (value::text)::boolean from public.platform_settings where key='auctions_enabled'),false) and exists(select 1 from public.auction_events e where e.id=event_id and e.status in ('scheduled','open','closed','awarded'))));
create policy "bids not client readable until auctions enabled" on public.auction_bids for select using (public.is_admin() or (coalesce((select (value::text)::boolean from public.platform_settings where key='auctions_enabled'),false) and exists(select 1 from public.auction_participants p where p.id=participant_id and p.user_id=auth.uid())));
create policy "results visible after public activation" on public.auction_results for select using (public.is_admin() or (coalesce((select (value::text)::boolean from public.platform_settings where key='auctions_enabled'),false) and outcome <> 'cancelled'));
create policy "commission records admin only" on public.commissions for select using (public.is_admin());
create policy "platform settings public read non-sensitive" on public.platform_settings for select using (key in ('currency','country','auctions_enabled') or public.is_admin());

-- Importante: no se crean políticas de INSERT/UPDATE para pujas, resultados, comisiones ni configuración.
-- Esas operaciones deben implementarse en funciones RPC/Edge Functions seguras, con validación transaccional.
-- Impedir que un usuario eleve su propio rol desde la app cliente.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, updated_at) on public.profiles to authenticated;

-- Almacenamiento de fotografías: bucket público de lectura; cada usuario sube solo a su carpeta (usuario/vehículo/archivo.jpg).
insert into storage.buckets (id, name, public) values ('vehicle-images','vehicle-images', true) on conflict (id) do nothing;
create policy "vehicle images public read" on storage.objects for select using (bucket_id = 'vehicle-images');
create policy "users upload to own folder" on storage.objects for insert to authenticated with check (bucket_id = 'vehicle-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own files" on storage.objects for delete to authenticated using (bucket_id = 'vehicle-images' and (storage.foldername(name))[1] = auth.uid()::text);
