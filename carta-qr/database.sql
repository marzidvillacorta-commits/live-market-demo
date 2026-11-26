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

-- ============================================================
-- Cuentas por nombre de usuario (sin correo, sin registro público).
-- Uso desde el SQL Editor:
--   select private.crear_usuario('karina', '123456');
--   select private.cambiar_clave('karina', 'nuevaClave');
-- Internamente el usuario "karina" se guarda como karina@cartaqr.local.
-- ============================================================
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.crear_usuario(p_usuario text, p_clave text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := lower(trim(p_usuario)) || '@cartaqr.local';
begin
  if lower(trim(p_usuario)) !~ '^[a-z0-9._-]{2,40}$' then
    raise exception 'Usuario no válido: solo letras, números, punto, guion';
  end if;
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'El usuario % ya existe', p_usuario;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    v_email, extensions.crypt(p_clave, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('usuario', lower(trim(p_usuario))),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());

  return v_id;
end $$;

create or replace function private.cambiar_clave(p_usuario text, p_clave text)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update auth.users
     set encrypted_password = extensions.crypt(p_clave, extensions.gen_salt('bf')), updated_at = now()
   where email = lower(trim(p_usuario)) || '@cartaqr.local';
$$;

revoke all on function private.crear_usuario(text, text) from public, anon, authenticated;
revoke all on function private.cambiar_clave(text, text) from public, anon, authenticated;
