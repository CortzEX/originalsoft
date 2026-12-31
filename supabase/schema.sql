-- ============================================================================
-- OriginalSoft — إعداد قاعدة البيانات على Supabase
-- الطريقة: Supabase → SQL Editor → New query → الصق الملف كله → Run
-- ============================================================================

-- 1) جدول المنتجات والخدمات
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'product' check (kind in ('product', 'service')),
  price numeric(10, 2) not null default 0 check (price >= 0),
  description text not null default '',
  image_url text not null default '',
  available boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2) الصلاحيات الأساسية على الجدول
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

-- 3) RLS: الزوار قراءة فقط — الكتابة للمسجلين (أنت) فقط
alter table public.products enable row level security;

drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (true);

drop policy if exists "products_auth_insert" on public.products;
create policy "products_auth_insert" on public.products
  for insert to authenticated with check (true);

drop policy if exists "products_auth_update" on public.products;
create policy "products_auth_update" on public.products
  for update to authenticated using (true) with check (true);

drop policy if exists "products_auth_delete" on public.products;
create policy "products_auth_delete" on public.products
  for delete to authenticated using (true);

-- 4) تخزين صور المنتجات (bucket عام للقراءة + رفع للمسجلين فقط)
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product_images_auth_insert" on storage.objects;
create policy "product_images_auth_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images');

drop policy if exists "product_images_auth_update" on storage.objects;
create policy "product_images_auth_update" on storage.objects
  for update to authenticated using (bucket_id = 'product-images');

drop policy if exists "product_images_auth_delete" on storage.objects;
create policy "product_images_auth_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images');
