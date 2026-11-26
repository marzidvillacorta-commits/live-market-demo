-- Carta QR: un QR fijo por restaurante, la carta cambia por fecha.
-- Ejecuta este script completo en Supabase > SQL Editor.

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  created_at timestamptz not null default now()
);

create table if not exists menus (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  menu_date date not null,
  note text,
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (restaurant_id, menu_date)
);

create index if not exists menus_restaurant_date on menus (restaurant_id, menu_date desc);

-- El slug va impreso dentro del QR: no se permite cambiarlo nunca.
create or replace function prevent_slug_change() returns trigger language plpgsql as $$
begin
  if new.slug <> old.slug then
    raise exception 'El enlace del QR no se puede cambiar';
  end if;
  return new;
end $$;

drop trigger if exists restaurants_lock_slug on restaurants;
create trigger restaurants_lock_slug before update on restaurants
  for each row execute function prevent_slug_change();

-- RLS
alter table restaurants enable row level security;
alter table menus enable row level security;

drop policy if exists "restaurants public read" on restaurants;
create policy "restaurants public read" on restaurants for select using (true);

drop policy if exists "restaurants owner insert" on restaurants;
create policy "restaurants owner insert" on restaurants for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "restaurants owner update" on restaurants;
create policy "restaurants owner update" on restaurants for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "menus public read" on menus;
create policy "menus public read" on menus for select using (true);

drop policy if exists "menus owner write" on menus;
create policy "menus owner write" on menus for all to authenticated
  using (exists (select 1 from restaurants r where r.id = restaurant_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from restaurants r where r.id = restaurant_id and r.owner_id = auth.uid()));

-- Storage: bucket público para las imágenes de la carta.
-- Las rutas son <restaurant_id>/<fecha>/<archivo>.jpg
insert into storage.buckets (id, name, public)
values ('cartas', 'cartas', true)
on conflict (id) do update set public = true;

drop policy if exists "cartas owner upload" on storage.objects;
create policy "cartas owner upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'cartas'
    and exists (select 1 from restaurants r
                where r.id::text = (storage.foldername(name))[1] and r.owner_id = auth.uid())
  );

drop policy if exists "cartas owner delete" on storage.objects;
create policy "cartas owner delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'cartas'
    and exists (select 1 from restaurants r
                where r.id::text = (storage.foldername(name))[1] and r.owner_id = auth.uid())
  );
