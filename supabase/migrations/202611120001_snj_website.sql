create schema if not exists snj_private;
revoke all on schema snj_private from public, anon, authenticated;

create table public.snj_products (
  capacity text primary key check (capacity in ('250 ml','500 ml','1 L','2 L','5 L','20 L')),
  name text not null,
  image_path text not null,
  display_order smallint not null,
  active boolean not null default true
);

create table public.snj_site_settings (
  id smallint primary key default 1 check (id = 1),
  contact_phone text not null default '918143957997',
  contact_display text not null default '+91 81439 57997',
  processing_video_url text check (processing_video_url is null or processing_video_url ~ '^https://'),
  updated_at timestamptz not null default now()
);

create table public.snj_enquiries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (phone ~ '^\+[0-9]{10,15}$'),
  city text not null check (char_length(city) between 2 and 120),
  enquiry_type text not null check (enquiry_type in ('product','distributor','customized','bulk')),
  product_size text references public.snj_products(capacity),
  quantity integer check (quantity between 1 and 1000000),
  message text not null default '' check (char_length(message) <= 2000),
  brand_name text check (char_length(brand_name) <= 100),
  label_text text check (char_length(label_text) <= 80),
  label_color text check (label_color is null or label_color ~ '^#[0-9a-fA-F]{6}$'),
  occasion text check (occasion in ('event','special occasion','restaurant','other')),
  artwork_path text,
  artwork_name text check (char_length(artwork_name) <= 120),
  status text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now(),
  check (enquiry_type <> 'customized' or char_length(brand_name) >= 2)
);
create index snj_enquiries_created_at_idx on public.snj_enquiries(created_at desc);
create index snj_enquiries_product_size_idx on public.snj_enquiries(product_size);

create table snj_private.request_limits (
  key_hash text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key(key_hash, window_start)
);

alter table public.snj_products enable row level security;
alter table public.snj_site_settings enable row level security;
alter table public.snj_enquiries enable row level security;
alter table snj_private.request_limits enable row level security;

revoke all on public.snj_products, public.snj_site_settings, public.snj_enquiries from anon, authenticated;
grant select on public.snj_products, public.snj_site_settings to anon, authenticated;
grant all on public.snj_products, public.snj_site_settings, public.snj_enquiries to service_role;
create policy snj_active_products_are_public on public.snj_products for select to anon, authenticated using (active = true);
create policy snj_site_settings_are_public on public.snj_site_settings for select to anon, authenticated using (id = 1);
-- Enquiries have no public read/insert/update/delete grants or policies.

create function public.snj_consume_enquiry_limit(p_ip_hash text, p_phone_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / 900) * 900);
  v_hits integer;
  v_allowed boolean := true;
begin
  if p_ip_hash !~ '^[0-9a-f]{64}$' or p_phone_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rate limit key';
  end if;
  delete from snj_private.request_limits where window_start < now() - interval '1 day';
  insert into snj_private.request_limits as limits(key_hash,window_start,hits)
    values ('ip:' || p_ip_hash,v_window,1)
    on conflict (key_hash,window_start) do update set hits=limits.hits+1 returning hits into v_hits;
  if v_hits > 5 then v_allowed := false; end if;
  insert into snj_private.request_limits as limits(key_hash,window_start,hits)
    values ('phone:' || p_phone_hash,v_window,1)
    on conflict (key_hash,window_start) do update set hits=limits.hits+1 returning hits into v_hits;
  if v_hits > 3 then v_allowed := false; end if;
  return v_allowed;
end;
$$;
revoke all on function public.snj_consume_enquiry_limit(text,text) from public, anon, authenticated;
grant execute on function public.snj_consume_enquiry_limit(text,text) to service_role;

insert into public.snj_products(capacity,name,image_path,display_order) values
  ('250 ml','SNJ 250 ml','assets/SNJ-250ml.png',1),
  ('500 ml','SNJ 500 ml','assets/SNJ-500ml.png',2),
  ('1 L','SNJ 1 L','assets/SNJ-1L.png',3),
  ('2 L','SNJ 2 L','assets/SNJ-2L.png',4),
  ('5 L','SNJ 5 L','assets/SNJ-5L.png',5),
  ('20 L','SNJ 20 L','assets/SNJ-20L.png',6);
insert into public.snj_site_settings(id) values(1);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('snj-media','snj-media',true,52428800,array['image/png','image/jpeg','image/webp','video/mp4','video/webm']),
  ('snj-customer-artwork','snj-customer-artwork',false,5242880,array['image/png','image/jpeg','application/pdf']);
-- Storage objects remain unwritable by visitors. Private artwork is handled only by the Edge Function.
