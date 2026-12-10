-- Seguimiento privado de importaciones para tuvehiculoGT.
-- El cliente solo consulta los campos públicos de su propia importación.
-- Los costos y notas internas se separan en tablas exclusivas del administrador.

alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and (p.email is null or p.email = '');

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $
begin
  insert into public.profiles(id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.prevent_customer_role_escalation()
returns trigger language plpgsql security definer set search_path = public as $
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only an administrator can change profile roles';
  end if;
  return new;
end;
$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles
for each row execute function public.prevent_customer_role_escalation();

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set email = new.email, updated_at = now()
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
after update of email on auth.users
for each row execute procedure public.sync_profile_email();

create table if not exists public.import_shipments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  external_listing_id uuid references public.external_auction_listings(id) on delete set null,
  source text not null check (source in ('copart','iaai','other')),
  lot_number text,
  vin text,
  brand text not null,
  model text not null,
  vehicle_year integer not null check (vehicle_year between 1900 and 2100),
  current_stage text not null default 'purchased'
    check (current_stage in ('purchased','auction_yard','us_transport','origin_port','ocean_transit','guatemala_arrival','customs','ready_for_delivery','delivered')),
  estimated_arrival date,
  customer_status text not null default 'active'
    check (customer_status in ('active','completed','cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists import_shipments_customer_idx
  on public.import_shipments(customer_id, created_at desc);

create table if not exists public.import_tracking_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.import_shipments(id) on delete cascade,
  stage text not null
    check (stage in ('purchased','auction_yard','us_transport','origin_port','ocean_transit','guatemala_arrival','customs','ready_for_delivery','delivered')),
  title text not null,
  details text,
  location text,
  event_at timestamptz not null default now(),
  image_urls text[] not null default '{}',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists import_tracking_events_timeline_idx
  on public.import_tracking_events(shipment_id, event_at desc);

-- Información estrictamente interna: no existe política de lectura para clientes.
create table if not exists public.import_shipment_private (
  shipment_id uuid primary key references public.import_shipments(id) on delete cascade,
  purchase_price_usd numeric(12,2),
  auction_fees_usd numeric(12,2),
  inland_transport_usd numeric(12,2),
  ocean_freight_usd numeric(12,2),
  customs_cost_gtq numeric(12,2),
  other_costs jsonb not null default '{}'::jsonb,
  internal_notes text,
  updated_at timestamptz not null default now()
);

alter table public.import_shipments enable row level security;
alter table public.import_tracking_events enable row level security;
alter table public.import_shipment_private enable row level security;

drop policy if exists "customers read own import shipments" on public.import_shipments;
create policy "customers read own import shipments"
on public.import_shipments for select to authenticated
using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "admins manage import shipments" on public.import_shipments;
create policy "admins manage import shipments"
on public.import_shipments for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "customers read own tracking timeline" on public.import_tracking_events;
create policy "customers read own tracking timeline"
on public.import_tracking_events for select to authenticated
using (
  public.is_admin() or exists (
    select 1 from public.import_shipments s
    where s.id = shipment_id and s.customer_id = auth.uid()
  )
);

drop policy if exists "admins manage tracking timeline" on public.import_tracking_events;
create policy "admins manage tracking timeline"
on public.import_tracking_events for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins manage private import costs" on public.import_shipment_private;
create policy "admins manage private import costs"
on public.import_shipment_private for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create or replace function public.set_import_tracking_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists import_shipments_updated_at on public.import_shipments;
create trigger import_shipments_updated_at
before update on public.import_shipments
for each row execute function public.set_import_tracking_updated_at();

comment on table public.import_shipments is
  'Ficha de importación visible únicamente para el cliente asignado y el administrador.';
comment on table public.import_tracking_events is
  'Historial de seguimiento visible para el cliente asignado y el administrador.';
comment on table public.import_shipment_private is
  'Costos, márgenes y notas internas de importación; solo administrador.';
