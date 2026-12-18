-- ============================================================================
-- PIXEL CNC — Esquema completo de Base de Datos, Seguridad (RLS) y Storage
-- Ejecuta este archivo UNA SOLA VEZ en: Supabase -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Categorías de la tienda
create table if not exists public.categories (
  name text primary key,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Productos (incluye variantes/tamaños con foto propia en JSONB)
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  description text not null default '',
  pricing_mode text not null default 'fixed' check (pricing_mode in ('fixed', 'wholesale', 'quote')),
  display_style text not null default 'grid' check (display_style in ('grid', 'promo', 'featured')),
  price integer not null default 0,
  original_price integer,
  wholesale_price integer,
  min_wholesale integer,
  quote_note text,
  image text not null default '',
  real_photo text,
  dimensions text,
  material text,
  lead_time text,
  badge text,
  specifications jsonb not null default '[]'::jsonb,
  variants jsonb,
  allow_custom_text boolean not null default true,
  custom_text_label text,
  custom_text_placeholder text,
  allow_photo_ref boolean not null default false,
  rating numeric(2,1) not null default 4.9,
  sold_count integer not null default 0,
  active boolean not null default true,
  hue integer not null default 20,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Directorio privado de clientes (SOLO visible para admin autenticado)
create table if not exists public.customers (
  id text primary key,
  full_name text not null,
  phone text not null,
  document_id text not null default '',
  address text not null default '',
  neighborhood text not null default '',
  city text not null default 'Bucaramanga',
  department text not null default 'Santander',
  segment text not null default 'Detal' check (segment in ('Detal', 'Mayorista', 'Empresa / Iglesia')),
  hue integer not null default 200,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Órdenes / Pedidos (SOLO visibles para admin autenticado)
create table if not exists public.orders (
  id text primary key,
  customer_id text not null,
  customer_name text not null,
  hue integer not null default 200,
  channel text not null default 'web' check (channel in ('web', 'manual')),
  delivery_type text not null default 'envio' check (delivery_type in ('envio', 'taller')),
  payment_method text not null default 'Nequi',
  payment_paid boolean not null default false,
  status text not null default 'pendiente' check (status in ('pendiente', 'produccion', 'listo', 'enviado', 'entregado')),
  shipping_cost integer not null default 0,
  lines jsonb not null default '[]'::jsonb,
  shipping jsonb not null default '{}'::jsonb,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Configuración pública del taller / remitente (etiquetas y WhatsApp)
create table if not exists public.store_settings (
  id text primary key default 'default',
  sender jsonb not null default '{}'::jsonb,
  theme text not null default 'light',
  palette text not null default 'mono',
  updated_at timestamptz not null default now()
);

-- Secuencia para numeración limpia de pedidos (#PC-1049, #PC-1050, ...)
create sequence if not exists public.order_number_seq start with 1049;

-- ============================================================================
-- SEGURIDAD: Row Level Security (RLS)
-- ============================================================================
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.store_settings enable row level security;

-- Categorías: lectura pública, escritura solo Admin autenticado
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "categories_admin_all" on public.categories;
create policy "categories_admin_all" on public.categories
  for all to authenticated using (true) with check (true);

-- Productos: clientes leen solo activos, Admin gestiona todo
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select to anon using (active = true);

drop policy if exists "products_admin_all" on public.products;
create policy "products_admin_all" on public.products
  for all to authenticated using (true) with check (true);

-- Configuración tienda: lectura pública (WhatsApp/nombre), escritura solo Admin
drop policy if exists "settings_public_read" on public.store_settings;
create policy "settings_public_read" on public.store_settings
  for select to anon, authenticated using (true);

drop policy if exists "settings_admin_all" on public.store_settings;
create policy "settings_admin_all" on public.store_settings
  for all to authenticated using (true) with check (true);

-- Clientes: 100% PRIVADO (nadie anónimo puede leer teléfonos, direcciones ni cédulas)
drop policy if exists "customers_admin_all" on public.customers;
create policy "customers_admin_all" on public.customers
  for all to authenticated using (true) with check (true);

-- Pedidos: 100% PRIVADO (solo Admin lee, actualiza o elimina)
drop policy if exists "orders_admin_all" on public.orders;
create policy "orders_admin_all" on public.orders
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- FUNCIÓN SEGURA PARA QUE CLIENTES ENVÍEN PEDIDOS SIN EXPONER DATOS PRIVADOS
-- ============================================================================
create or replace function public.submit_web_order(
  p_customer jsonb,
  p_delivery_type text,
  p_payment_method text,
  p_shipping_cost integer,
  p_lines jsonb,
  p_shipping jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_num bigint;
  v_order_id text;
  v_phone_clean text;
  v_existing_cust_id text;
  v_cust_id text;
  v_full_name text;
  v_hue integer;
  v_total_units integer;
  v_segment text;
begin
  v_full_name := coalesce(nullif(trim(p_customer->>'fullName'), ''), 'Cliente Web');
  v_phone_clean := regexp_replace(coalesce(p_customer->>'phone', ''), '\D', '', 'g');
  v_hue := coalesce((p_customer->>'hue')::integer, 200);

  -- Buscar si el cliente ya existe por teléfono para no duplicarlo
  if length(v_phone_clean) >= 7 then
    select id into v_existing_cust_id
    from public.customers
    where regexp_replace(phone, '\D', '', 'g') = v_phone_clean
    limit 1;
  end if;

  select coalesce(sum((elem->>'qty')::integer), 1)
  into v_total_units
  from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) as elem;

  v_segment := case when v_total_units >= 6 then 'Mayorista' else 'Detal' end;

  if v_existing_cust_id is not null then
    v_cust_id := v_existing_cust_id;
    update public.customers
    set
      full_name = v_full_name,
      document_id = coalesce(nullif(trim(p_customer->>'documentId'), ''), document_id),
      address = coalesce(nullif(trim(p_customer->>'address'), ''), address),
      neighborhood = coalesce(nullif(trim(p_customer->>'neighborhood'), ''), neighborhood),
      city = coalesce(nullif(trim(p_customer->>'city'), ''), city),
      department = coalesce(nullif(trim(p_customer->>'department'), ''), department),
      updated_at = now()
    where id = v_cust_id;
  else
    v_cust_id := 'c-web-' || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    insert into public.customers (
      id, full_name, phone, document_id, address, neighborhood, city, department, segment, hue
    ) values (
      v_cust_id,
      v_full_name,
      coalesce(p_customer->>'phone', ''),
      coalesce(p_customer->>'documentId', ''),
      coalesce(p_customer->>'address', ''),
      coalesce(p_customer->>'neighborhood', ''),
      coalesce(nullif(p_customer->>'city', ''), 'Bucaramanga'),
      coalesce(nullif(p_customer->>'department', ''), 'Santander'),
      v_segment,
      v_hue
    );
  end if;

  -- Generar consecutivo único #PC-XXXX sin colisiones con pedidos manuales
  loop
    v_order_num := nextval('public.order_number_seq');
    v_order_id := '#PC-' || v_order_num::text;
    exit when not exists (select 1 from public.orders where id = v_order_id);
  end loop;

  insert into public.orders (
    id, customer_id, customer_name, hue, channel, delivery_type,
    payment_method, payment_paid, status, shipping_cost, lines, shipping, history
  ) values (
    v_order_id,
    v_cust_id,
    v_full_name,
    v_hue,
    'web',
    case when p_delivery_type = 'taller' then 'taller' else 'envio' end,
    coalesce(nullif(p_payment_method, ''), 'Nequi'),
    false,
    'pendiente',
    greatest(0, coalesce(p_shipping_cost, 0)),
    coalesce(p_lines, '[]'::jsonb),
    coalesce(p_shipping, '{}'::jsonb),
    jsonb_build_array(jsonb_build_object('status', 'pendiente', 'ago', 0, 'by', 'Catálogo web'))
  );

  return v_order_id;
end;
$$;

grant execute on function public.submit_web_order(jsonb, text, text, integer, jsonb, jsonb) to anon, authenticated;

-- ============================================================================
-- STORAGE BUCKET PARA FOTOS DE PRODUCTOS Y TAMAÑOS
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('pixel-cnc-images', 'pixel-cnc-images', true)
on conflict (id) do nothing;

drop policy if exists "pixel_images_public_read" on storage.objects;
create policy "pixel_images_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'pixel-cnc-images');

drop policy if exists "pixel_images_admin_insert" on storage.objects;
create policy "pixel_images_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pixel-cnc-images');

drop policy if exists "pixel_images_admin_update" on storage.objects;
create policy "pixel_images_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'pixel-cnc-images');

drop policy if exists "pixel_images_admin_delete" on storage.objects;
create policy "pixel_images_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pixel-cnc-images');

-- ============================================================================
-- REALTIME (para que los pedidos nuevos aparezcan en vivo en /admin)
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.categories;
exception when duplicate_object then null;
end $$;

-- ============================================================================
-- NOTIFICACIONES PUSH (Celular Android/iPhone y PC Barra de Tareas)
-- ============================================================================
alter table public.orders
  add column if not exists push_notified boolean not null default false;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  role text not null default 'admin' check (role in ('admin', 'customer')),
  order_id text,
  device_label text not null default 'Dispositivo',
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_role
  on public.push_subscriptions (role);

create index if not exists idx_push_subscriptions_order
  on public.push_subscriptions (order_id)
  where order_id is not null;

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_admin_all" on public.push_subscriptions;
create policy "push_subscriptions_admin_all" on public.push_subscriptions
  for all to authenticated using (true) with check (true);

create or replace function public.register_customer_push(
  p_order_id text,
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_label text default 'Celular cliente',
  p_user_agent text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
begin
  if p_order_id is null or length(trim(p_order_id)) < 3 then
    return false;
  end if;
  if p_endpoint is null or left(trim(p_endpoint), 8) <> 'https://' then
    return false;
  end if;

  select exists (
    select 1
    from public.orders
    where id = trim(p_order_id)
      and created_at >= now() - interval '2 hours'
  ) into v_valid;

  if not v_valid then
    return false;
  end if;

  insert into public.push_subscriptions (
    endpoint, p256dh, auth, role, order_id, device_label, user_agent, updated_at
  ) values (
    trim(p_endpoint),
    trim(p_p256dh),
    trim(p_auth),
    'customer',
    trim(p_order_id),
    coalesce(nullif(trim(p_device_label), ''), 'Cliente'),
    coalesce(left(p_user_agent, 200), ''),
    now()
  )
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    role = 'customer',
    order_id = excluded.order_id,
    device_label = excluded.device_label,
    user_agent = excluded.user_agent,
    updated_at = now();

  return true;
end;
$$;

grant execute on function public.register_customer_push(text, text, text, text, text, text) to anon, authenticated;

-- ============================================================================
-- CONSTANTES PRIVADAS DEL COTIZADOR LÁSER (SOLO ADMIN AUTENTICADO)
-- ============================================================================
create table if not exists public.admin_quote_config (
  id text primary key default 'default',
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.admin_quote_config enable row level security;

drop policy if exists "admin_quote_config_admin_all" on public.admin_quote_config;
create policy "admin_quote_config_admin_all" on public.admin_quote_config
  for all to authenticated using (true) with check (true);
