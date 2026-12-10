-- tuvehiculoGT: inventario externo de subastas para importación
-- Copart / IAAI. Ejecutar en Supabase SQL Editor después de revisar el esquema existente.
-- No almacena credenciales ni puja en nombre del usuario.

create table if not exists public.external_auction_listings (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('copart','iaai')),
  lot_number text not null,
  source_url text not null,
  brand text not null,
  model text not null,
  vehicle_year integer not null check (vehicle_year between 1900 and 2100),
  mileage integer check (mileage is null or mileage >= 0),
  mileage_unit text not null default 'mi' check (mileage_unit in ('mi','km')),
  vin text,
  primary_damage text,
  secondary_damage text,
  title_type text,
  location text,
  sale_date timestamptz,
  current_bid numeric(12,2) check (current_bid is null or current_bid >= 0),
  buy_now_price numeric(12,2) check (buy_now_price is null or buy_now_price >= 0),
  currency text not null default 'USD' check (currency in ('USD')),
  image_urls text[] not null default '{}',
  listing_status text not null default 'draft'
    check (listing_status in ('draft','published','watching','won','lost','withdrawn','expired')),
  data_origin text not null default 'manual'
    check (data_origin in ('manual','authorized_feed','api')),
  last_verified_at timestamptz,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(source, lot_number)
);

create index if not exists external_auction_listings_public_idx
  on public.external_auction_listings(listing_status, sale_date);
create index if not exists external_auction_listings_source_idx
  on public.external_auction_listings(source, listing_status);
create index if not exists external_auction_listings_search_idx
  on public.external_auction_listings using gin (
    to_tsvector('simple', coalesce(brand,'') || ' ' || coalesce(model,'') || ' ' || coalesce(lot_number,''))
  );

alter table public.external_auction_listings enable row level security;

drop policy if exists "public reads published external auction listings" on public.external_auction_listings;
create policy "public reads published external auction listings"
  on public.external_auction_listings for select
  using (listing_status = 'published' or public.is_admin());

drop policy if exists "admins insert external auction listings" on public.external_auction_listings;
create policy "admins insert external auction listings"
  on public.external_auction_listings for insert to authenticated
  with check (public.is_admin());

drop policy if exists "admins update external auction listings" on public.external_auction_listings;
create policy "admins update external auction listings"
  on public.external_auction_listings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete external auction listings" on public.external_auction_listings;
create policy "admins delete external auction listings"
  on public.external_auction_listings for delete to authenticated
  using (public.is_admin());

create or replace function public.set_external_auction_listing_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists external_auction_listings_updated_at on public.external_auction_listings;
create trigger external_auction_listings_updated_at
before update on public.external_auction_listings
for each row execute function public.set_external_auction_listing_updated_at();

comment on table public.external_auction_listings is
  'Lotes externos de Copart e IAAI registrados por personal autorizado para mostrar oportunidades de importación. No habilita pujas desde tuvehiculoGT.';
