-- ============================================================================
-- Migrasi Fitur Manajemen Pelanggan (Customers + POS Selector + Analitik)
-- Jalankan script ini di Supabase SQL Editor. Idempoten & aman dijalankan ulang.
-- ============================================================================

-- 1. Tabel public.customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  phone text,
  email text,
  customer_type text not null default 'Reguler'
    check (customer_type in ('Reguler', 'Member', 'Reseller')),
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pastikan kolom lengkap bila tabel sudah pernah dibuat sebagian
alter table public.customers
  add column if not exists name text,
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists customer_type text not null default 'Reguler',
  add column if not exists address text,
  add column if not exists notes text,
  add column if not exists is_active boolean not null default true,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Partial unique index pada nomor HP non-kosong (normalisasi digit agar anti-duplikat)
create unique index if not exists idx_customers_phone_unique
  on public.customers ((regexp_replace(trim(phone), '[^0-9]', '', 'g')))
  where nullif(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), '') is not null;

create unique index if not exists customers_email_unique_idx
  on public.customers (lower(trim(email)))
  where email is not null and trim(email) <> '';

create index if not exists idx_customers_active_created
  on public.customers (is_active, created_at desc);

create index if not exists idx_customers_name_lower
  on public.customers (lower(name));

-- Pasang trigger updated_at standar proyek (public.set_updated_at)
drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- 2. Relasi pada public.transactions
alter table public.transactions
  add column if not exists customer_id uuid references public.customers(id) on delete set null;

alter table public.transactions
  alter column customer_name set default 'Pelanggan Umum';

update public.transactions
set customer_name = 'Pelanggan Umum'
where type = 'income'
  and customer_id is null
  and (
    nullif(trim(coalesce(customer_name, '')), '') is null
    or trim(customer_name) = 'Walk-in Guest'
  );

create index if not exists idx_transactions_customer_id
  on public.transactions (customer_id);

create index if not exists idx_transactions_customer_status_date
  on public.transactions (customer_id, status, transaction_date desc)
  where customer_id is not null;

-- 3. RLS Policies untuk public.customers (Owner & Kasir kelola pelanggan; hapus hanya Owner)
alter table public.customers enable row level security;

grant select, insert, update, delete on public.customers to authenticated;

drop policy if exists "customers_select_auth" on public.customers;
create policy "customers_select_auth"
  on public.customers
  for select
  to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "customers_insert_auth" on public.customers;
create policy "customers_insert_auth"
  on public.customers
  for insert
  to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "customers_update_auth" on public.customers;
create policy "customers_update_auth"
  on public.customers
  for update
  to authenticated
  using ((select private.is_active_store_member()))
  with check ((select private.is_active_store_member()));

drop policy if exists "customers_delete_admin" on public.customers;
create policy "customers_delete_admin"
  on public.customers
  for delete
  to authenticated
  using ((select public.is_admin_or_owner()));

-- 4. Aktifkan Supabase Realtime pada public.customers & public.transactions
do $$
declare
  rt_tbl text;
  customer_live_tables text[] := array['customers', 'transactions'];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach rt_tbl in array customer_live_tables loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = rt_tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', rt_tbl);
      end if;
    end loop;
  end if;
end;
$$;

-- Segarkan schema cache PostgREST
notify pgrst, 'reload schema';
