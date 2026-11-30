-- ============================================================================
-- PumpkinutFood Finance - Skema Database PostgreSQL untuk Supabase
-- Jalankan file ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- Schema private untuk helper RLS agar tidak terekspos ke Data API publik
create schema if not exists private;

-- ============================================================================
-- 1. FUNGSI TRIGGER UPDATED_AT OTOMATIS
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1A. GENERATOR NOMOR DOKUMEN UNIK ATOMIK (SINGLE-STORE, RACE-CONDITION SAFE)
-- ============================================================================
create table if not exists public.document_sequences (
  prefix text not null,
  period_key text not null,
  last_number integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (prefix, period_key)
);

create or replace function public.is_placeholder_document_code(p_val text)
returns boolean
language sql
immutable
as $$
  select p_val is null
    or trim(p_val) = ''
    or upper(trim(p_val)) = 'AUTO'
    or upper(trim(p_val)) like 'AUTO-%'
    or upper(trim(p_val)) like 'TMP-%';
$$;

create or replace function public.next_document_number(
  p_prefix text,
  p_period_key text default 'ALL',
  p_pad integer default 4
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text := upper(nullif(trim(coalesce(p_prefix, '')), ''));
  v_period text := upper(coalesce(nullif(trim(p_period_key), ''), 'ALL'));
  v_pad integer := greatest(coalesce(p_pad, 4), 1);
  v_next integer;
begin
  if v_prefix is null then
    raise exception 'Prefix dokumen wajib diisi.';
  end if;

  insert into public.document_sequences (prefix, period_key, last_number, updated_at)
  values (v_prefix, v_period, 1, now())
  on conflict (prefix, period_key)
  do update set
    last_number = public.document_sequences.last_number + 1,
    updated_at = now()
  returning last_number into v_next;

  if v_period = 'ALL' then
    return v_prefix || '-' || lpad(v_next::text, v_pad, '0');
  end if;

  return v_prefix || '-' || v_period || '-' || lpad(v_next::text, v_pad, '0');
end;
$$;

revoke execute on function public.next_document_number(text, text, integer) from PUBLIC;
grant execute on function public.next_document_number(text, text, integer) to authenticated;

create or replace function public.assign_master_document_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text := upper(coalesce(tg_argv[0], 'DOC'));
  v_code text;
begin
  if tg_table_name = 'suppliers' then
    if public.is_placeholder_document_code(new.id) or public.is_placeholder_document_code(new.code) then
      v_code := public.next_document_number(v_prefix, 'ALL', 4);
      if public.is_placeholder_document_code(new.id) then
        new.id := v_code;
      end if;
      if public.is_placeholder_document_code(new.code) then
        new.code := coalesce(v_code, new.id);
      end if;
    end if;
  elsif tg_table_name in ('menu_items', 'inventory_items') then
    if public.is_placeholder_document_code(new.id) or public.is_placeholder_document_code(new.sku) then
      v_code := public.next_document_number(v_prefix, 'ALL', 4);
      if public.is_placeholder_document_code(new.id) then
        new.id := v_code;
      end if;
      if public.is_placeholder_document_code(new.sku) then
        new.sku := coalesce(v_code, new.id);
      end if;
    end if;
  elsif tg_table_name = 'staff_members' then
    if public.is_placeholder_document_code(new.id) then
      new.id := public.next_document_number(v_prefix, 'ALL', 4);
    end if;
    if public.is_placeholder_document_code(new.user_code)
       or upper(trim(coalesce(new.user_code, ''))) like 'USER-%' then
      new.user_code := new.id;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.assign_transaction_document_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_period text;
  v_code text;
begin
  v_prefix := case
    when lower(coalesce(new.type, 'income')) = 'expense' then 'EXP'
    else 'INV'
  end;
  v_period := to_char((coalesce(new.transaction_date, now()) at time zone 'Asia/Jakarta')::date, 'YYYYMMDD');

  if public.is_placeholder_document_code(new.id)
     or upper(trim(coalesce(new.id, ''))) like 'TRX-%' then
    v_code := public.next_document_number(v_prefix, v_period, 4);
    new.id := v_code;
  else
    v_code := trim(new.id);
  end if;

  new.receipt_number := v_code;
  new.transaction_code := v_code;
  new.invoice_number := v_code;
  return new;
end;
$$;

create or replace function public.assign_adjustment_document_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text;
  v_code text;
begin
  v_period := to_char((coalesce(new.created_at, now()) at time zone 'Asia/Jakarta')::date, 'YYYYMMDD');

  if public.is_placeholder_document_code(new.id)
     or upper(trim(coalesce(new.id, ''))) like 'JRN-%' then
    v_code := public.next_document_number('ADJ', v_period, 4);
    new.id := v_code;
  else
    v_code := trim(new.id);
  end if;

  if public.is_placeholder_document_code(new.reference_no) then
    new.reference_no := new.id;
  end if;

  return new;
end;
$$;

-- ============================================================================
-- 2. PENGATURAN TOKO TUNGGAL (SINGLE-STORE SINGLETON)
-- ============================================================================
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_code text not null default 'CPU-01',
  store_name text not null default 'PumpkinutFood Khas Cepu',
  display_name text not null default 'PumpkinutFood Khas Cepu',
  short_name text not null default 'Khas Cepu',
  address text not null default 'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah',
  city text not null default 'Kabupaten Blora',
  postal_code text not null default '58315',
  phone text,
  email text,
  instagram text,
  category text not null default 'bakery_coffee',
  operational_status text not null default 'open',
  timezone text not null default 'Asia/Jakarta',
  drawers jsonb not null default '["Laci #01", "Laci #02"]'::jsonb,
  tax_enabled boolean not null default true,
  tax_scheme text not null default 'PBJT',
  tax_label text not null default 'PB1',
  tax_rate numeric(5,2) not null default 10.00,
  tax_due_day integer not null default 15 check (tax_due_day between 1 and 28),
  npwpd text,
  tax_price_mode text not null default 'exclusive' check (tax_price_mode in ('exclusive', 'inclusive')),
  service_charge_rate numeric(5,2) not null default 0.00,
  daily_revenue_target bigint not null default 8000000,
  net_margin_target numeric(5,2) not null default 32.00,
  book_closing_day integer not null default 28 check (book_closing_day between 1 and 28),
  low_stock_threshold integer not null default 10,
  shu_config jsonb not null default '{"reservePct":30,"distributionPct":70}'::jsonb,
  profile jsonb not null default '{}'::jsonb,
  operating_hours jsonb not null default '{}'::jsonb,
  pos jsonb not null default '{}'::jsonb,
  receipt jsonb not null default '{}'::jsonb,
  tax_extras jsonb not null default '{}'::jsonb,
  bookkeeping jsonb not null default '{}'::jsonb,
  hardware jsonb not null default '{}'::jsonb,
  notifications jsonb not null default '{}'::jsonb,
  owner jsonb not null default '{}'::jsonb,
  system_prefs jsonb not null default '{}'::jsonb,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. ROLES, PROFILES (AUTH.USERS), STAFF & PERMISSIONS
-- ============================================================================
create table if not exists public.roles (
  id text primary key,
  label_id text not null,
  label_en text not null,
  desc_id text,
  desc_en text,
  scope_id text,
  scope_en text,
  capabilities jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_roles_updated_at on public.roles;
create trigger trg_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

create table if not exists public.staff_members (
  id text primary key,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  user_code text,
  name text not null,
  initials text,
  avatar_tone text not null default 'amber',
  phone text,
  email text,
  role text not null,
  role_id text,
  role_en text,
  permission_role text not null default 'cashier' references public.roles(id),
  position text,
  responsibility_id text,
  responsibility_en text,
  department text not null default 'cashier',
  status text not null default 'active' check (status in ('active', 'inactive')),
  operational_status text not null default 'on_duty',
  status_badge_id text,
  status_badge_en text,
  joined_at date,
  default_shift_id text,
  shift_label_id text,
  shift_label_en text,
  work_days jsonb not null default '[]'::jsonb,
  shift_start_time text,
  shift_end_time text,
  is_flexible_shift boolean not null default false,
  drawer_code text default '-',
  has_history boolean not null default false,
  last_login_at timestamptz,
  metrics jsonb not null default '{}'::jsonb,
  password_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_staff_members_email on public.staff_members(lower(email));
create index if not exists idx_staff_members_status on public.staff_members(status);
create index if not exists idx_staff_members_auth_user_id on public.staff_members(auth_user_id);

drop trigger if exists trg_staff_members_updated_at on public.staff_members;
create trigger trg_staff_members_updated_at
  before update on public.staff_members
  for each row execute function public.set_updated_at();

drop trigger if exists trg_staff_members_assign_number on public.staff_members;
create trigger trg_staff_members_assign_number
  before insert on public.staff_members
  for each row execute function public.assign_master_document_number('STF');

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  staff_id text unique references public.staff_members(id) on delete set null,
  full_name text not null,
  email text unique,
  role_id text not null default 'cashier' references public.roles(id),
  status text not null default 'active' check (status in ('active', 'inactive')),
  custom_permissions jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists status text not null default 'active'
  check (status in ('active', 'inactive'));

-- Relasi 1-ke-1 Single Source of Truth dari staff_members -> profiles (ON DELETE CASCADE)
alter table public.staff_members
  add column if not exists profile_id uuid unique references public.profiles(id) on delete cascade;

create index if not exists idx_staff_members_profile_id on public.staff_members(profile_id);
create index if not exists idx_profiles_role_id on public.profiles(role_id);
create unique index if not exists idx_profiles_email_unique
  on public.profiles(lower(email))
  where email is not null;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_uid uuid;
  v_is_admin boolean := false;
begin
  -- Sinkronkan kolom status dan is_active secara konsisten
  if new.status is distinct from old.status then
    new.is_active := (new.status <> 'inactive');
  elsif new.is_active is distinct from old.is_active then
    new.status := case when new.is_active then 'active' else 'inactive' end;
  else
    new.status := coalesce(new.status, case when coalesce(new.is_active, true) then 'active' else 'inactive' end);
    new.is_active := (new.status <> 'inactive');
  end if;

  v_caller_uid := auth.uid();
  if v_caller_uid is null then
    return new;
  end if;

  select exists (
    select 1
    from public.profiles p
    left join public.roles r on r.id = p.role_id
    where p.id = v_caller_uid
      and p.is_active = true
      and coalesce(p.status, 'active') = 'active'
      and (
        p.role_id = 'owner'
        or (
          case
            when p.custom_permissions ? 'staff_management'
              then coalesce((p.custom_permissions->>'staff_management')::boolean, false)
            else coalesce((r.capabilities->>'staff_management')::boolean, false)
          end
        )
      )
  ) into v_is_admin;

  if not v_is_admin then
    new.role_id := old.role_id;
    new.status := old.status;
    new.is_active := old.is_active;
    new.custom_permissions := old.custom_permissions;
    if not (current_setting('app.syncing_staff_profile', true) = '1' and old.staff_id is null) then
      new.staff_id := old.staff_id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_privileged on public.profiles;
create trigger trg_profiles_protect_privileged
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

create table if not exists public.staff_permissions (
  staff_id text primary key references public.staff_members(id) on delete cascade,
  permission_role text not null default 'cashier' references public.roles(id),
  capabilities jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_staff_permissions_updated_at on public.staff_permissions;
create trigger trg_staff_permissions_updated_at
  before update on public.staff_permissions
  for each row execute function public.set_updated_at();

-- Trigger sinkronisasi otomatis saat user baru dibuat di Supabase Auth (Single-Store)
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff record;
  v_requested_role text;
  v_mapped_role text;
  v_role_id text;
  v_has_owner boolean := false;
  v_full_name text;
begin
  -- Pastikan konfigurasi toko tunggal selalu tersedia
  insert into public.store_settings (id, store_code, store_name, display_name, short_name, address)
  values (
    1,
    'CPU-01',
    'PumpkinutFood Khas Cepu',
    'PumpkinutFood Khas Cepu',
    'Khas Cepu',
    'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah'
  )
  on conflict (id) do nothing;

  -- Pastikan 6 role RBAC dasar selalu tersedia
  insert into public.roles (id, label_id, label_en, desc_id, desc_en, capabilities)
  values
    ('owner', 'Owner', 'Owner', 'Akses penuh operasional toko, staf, shift, insentif, dan laporan finansial.', 'Full access across store operations, staff, shifts, incentives, and financial reports.', '{"view":true,"create":true,"update":true,"archive":true,"approve":true,"export":true,"financial_access":true,"shift_management":true,"staff_management":true}'::jsonb),
    ('manager', 'Manager / Admin', 'Manager / Admin', 'Mengelola operasional toko, hak akses akun, dan laporan.', 'Manages store operations, access control, and reports.', '{"view":true,"create":true,"update":true,"archive":true,"approve":true,"export":true,"financial_access":true,"shift_management":true,"staff_management":true}'::jsonb),
    ('supervisor', 'Supervisor / Finance', 'Supervisor / Finance', 'Memantau ringkasan usaha, riwayat transaksi, laporan keuangan, dan jadwal operasional.', 'Monitors business overview, transactions, financial reports, and operations.', '{"view":true,"create":true,"update":true,"archive":false,"approve":false,"export":true,"financial_access":true,"shift_management":true,"staff_management":false}'::jsonb),
    ('cashier', 'Kasir', 'Cashier', 'Mencatat transaksi kasir, melihat riwayat transaksi, dan melihat katalog menu/stok.', 'Records POS transactions, views history, and inspects menu/stock.', '{"view":true,"create":true,"update":false,"archive":false,"approve":false,"export":false,"financial_access":false,"shift_management":true,"staff_management":false}'::jsonb),
    ('kitchen', 'Kitchen / Production', 'Kitchen / Production', 'Melihat menu, stok bahan dapur, jadwal staf, dan mencatat produksi.', 'Views menu, kitchen stock, staff shifts, and updates production stock.', '{"view":true,"create":false,"update":true,"archive":false,"approve":false,"export":false,"financial_access":false,"shift_management":false,"staff_management":false}'::jsonb),
    ('logistics', 'Inventory / Logistics', 'Inventory / Logistics', 'Mengelola stok gudang, supplier, dan penerimaan barang.', 'Manages inventory stock, suppliers, and goods receipts.', '{"view":true,"create":true,"update":true,"archive":false,"approve":false,"export":false,"financial_access":false,"shift_management":false,"staff_management":false}'::jsonb)
  on conflict (id) do nothing;

  select * into v_staff
  from public.staff_members
  where lower(email) = lower(new.email)
  limit 1;

  select exists (
    select 1 from public.profiles where role_id = 'owner'
  ) into v_has_owner;

  v_requested_role := lower(
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'role_id'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'role'), ''),
      ''
    )
  );
  v_mapped_role := case v_requested_role
    when 'admin' then 'manager'
    when 'kasir' then 'cashier'
    when 'finance' then 'supervisor'
    when 'accounting' then 'supervisor'
    when 'inventory' then 'logistics'
    else v_requested_role
  end;

  if v_staff.permission_role is not null then
    v_role_id := v_staff.permission_role;
  elsif (not v_has_owner) or lower(coalesce(new.email, '')) like 'admin@%' then
    v_role_id := 'owner';
  elsif exists (select 1 from public.roles where id = v_mapped_role) then
    v_role_id := v_mapped_role;
  else
    v_role_id := 'cashier';
  end if;

  if not exists (select 1 from public.roles where id = v_role_id) then
    select id into v_role_id from public.roles order by created_at asc limit 1;
  end if;

  v_full_name := coalesce(
    nullif(trim(v_staff.name), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(
      initcap(
        trim(
          regexp_replace(
            split_part(coalesce(new.email, ''), '@', 1),
            '[._-]+',
            ' ',
            'g'
          )
        )
      ),
      ''
    ),
    'Pengguna'
  );

  insert into public.profiles (id, staff_id, full_name, email, role_id, status, is_active)
  values (
    new.id,
    v_staff.id,
    v_full_name,
    new.email,
    v_role_id,
    case when coalesce(v_staff.status, 'active') = 'inactive' then 'inactive' else 'active' end,
    coalesce(v_staff.status <> 'inactive', true)
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        staff_id = coalesce(public.profiles.staff_id, excluded.staff_id),
        full_name = case
          when nullif(trim(public.profiles.full_name), '') is null then excluded.full_name
          else public.profiles.full_name
        end;

  if v_staff.id is not null and v_staff.auth_user_id is null then
    update public.staff_members
    set auth_user_id = new.id
    where id = v_staff.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Helper & Trigger Sinkronisasi 1-ke-1 antara public.profiles <-> public.staff_members
create or replace function public.sync_profile_row_to_staff_internal(p_profile_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prof record;
  v_staff record;
  v_staff_id text;
  v_next_num int;
  v_op_role text;
  v_role_id_lbl text;
  v_role_en_lbl text;
  v_position text;
  v_dept text;
  v_shift_id text;
  v_shift_id_lbl text;
  v_shift_en_lbl text;
  v_flex boolean;
  v_start_t text;
  v_end_t text;
  v_drawer text;
  v_badge_id text;
  v_badge_en text;
  v_initials text;
  v_clean_name text;
  v_parts text[];
  v_status text;
  v_op_status text;
begin
  select * into v_prof from public.profiles where id = p_profile_id limit 1;
  if v_prof.id is null then
    return null;
  end if;

  v_clean_name := coalesce(nullif(trim(v_prof.full_name), ''), initcap(nullif(split_part(coalesce(v_prof.email, ''), '@', 1), '')), 'Pengguna');
  v_parts := regexp_split_to_array(v_clean_name, '\s+');
  if array_length(v_parts, 1) >= 2 then
    v_initials := upper(substr(v_parts[1], 1, 1) || substr(v_parts[2], 1, 1));
  else
    v_initials := upper(substr(v_clean_name, 1, 2));
  end if;

  v_status := case when v_prof.is_active = false or coalesce(v_prof.status, 'active') = 'inactive' then 'inactive' else 'active' end;

  if v_prof.role_id = 'owner' then
    v_op_role := 'owner';
    v_role_id_lbl := 'Owner';
    v_role_en_lbl := 'Owner';
    v_position := 'Owner Toko';
    v_dept := 'cashier';
    v_shift_id := 'SHIFT-FLEX';
    v_shift_id_lbl := 'Shift Fleksibel';
    v_shift_en_lbl := 'Flexible Shift';
    v_flex := true;
    v_start_t := '08:00';
    v_end_t := '20:00';
    v_drawer := '-';
    v_badge_id := case when v_status = 'inactive' then 'Nonaktif' else 'Owner' end;
    v_badge_en := case when v_status = 'inactive' then 'Inactive' else 'Owner' end;
  elsif v_prof.role_id = 'manager' then
    v_op_role := 'supervisor';
    v_role_id_lbl := 'Manager / Admin';
    v_role_en_lbl := 'Manager / Admin';
    v_position := 'Manager & Admin Toko';
    v_dept := 'cashier';
    v_shift_id := 'SHIFT-FLEX';
    v_shift_id_lbl := 'Shift Fleksibel';
    v_shift_en_lbl := 'Flexible Shift';
    v_flex := true;
    v_start_t := '08:00';
    v_end_t := '18:00';
    v_drawer := '-';
    v_badge_id := case when v_status = 'inactive' then 'Nonaktif' else 'Bertugas' end;
    v_badge_en := case when v_status = 'inactive' then 'Inactive' else 'On Duty' end;
  elsif v_prof.role_id = 'supervisor' then
    v_op_role := 'supervisor';
    v_role_id_lbl := 'Supervisor / Finance';
    v_role_en_lbl := 'Supervisor / Finance';
    v_position := 'Supervisor & Keuangan';
    v_dept := 'cashier';
    v_shift_id := 'SHIFT-MORNING';
    v_shift_id_lbl := 'Pagi (08:00 - 16:00)';
    v_shift_en_lbl := 'Morning (08:00 - 16:00)';
    v_flex := false;
    v_start_t := '08:00';
    v_end_t := '16:00';
    v_drawer := '-';
    v_badge_id := case when v_status = 'inactive' then 'Nonaktif' else 'Bertugas' end;
    v_badge_en := case when v_status = 'inactive' then 'Inactive' else 'On Duty' end;
  elsif v_prof.role_id = 'kitchen' then
    v_op_role := 'kitchen';
    v_role_id_lbl := 'Dapur / Produksi';
    v_role_en_lbl := 'Kitchen Staff';
    v_position := 'Tim Dapur & Produksi';
    v_dept := 'kitchen';
    v_shift_id := 'SHIFT-MORNING';
    v_shift_id_lbl := 'Pagi (07:30 - 15:30)';
    v_shift_en_lbl := 'Morning (07:30 - 15:30)';
    v_flex := false;
    v_start_t := '07:30';
    v_end_t := '15:30';
    v_drawer := '-';
    v_badge_id := case when v_status = 'inactive' then 'Nonaktif' else 'Dapur Siaga' end;
    v_badge_en := case when v_status = 'inactive' then 'Inactive' else 'Kitchen Ready' end;
  elsif v_prof.role_id = 'logistics' then
    v_op_role := 'courier';
    v_role_id_lbl := 'Gudang & Kurir';
    v_role_en_lbl := 'Logistics & Courier';
    v_position := 'Logistik & Kurir Toko';
    v_dept := 'logistics';
    v_shift_id := 'SHIFT-MORNING';
    v_shift_id_lbl := 'Pagi (08:00 - 16:00)';
    v_shift_en_lbl := 'Morning (08:00 - 16:00)';
    v_flex := false;
    v_start_t := '08:00';
    v_end_t := '16:00';
    v_drawer := '-';
    v_badge_id := case when v_status = 'inactive' then 'Nonaktif' else 'Logistik' end;
    v_badge_en := case when v_status = 'inactive' then 'Inactive' else 'Logistics' end;
  else
    v_op_role := 'cashier';
    v_role_id_lbl := 'Kasir';
    v_role_en_lbl := 'Cashier';
    v_position := 'Kasir Toko';
    v_dept := 'cashier';
    v_shift_id := 'SHIFT-MORNING';
    v_shift_id_lbl := 'Pagi (08:00 - 16:00)';
    v_shift_en_lbl := 'Morning (08:00 - 16:00)';
    v_flex := false;
    v_start_t := '08:00';
    v_end_t := '16:00';
    v_drawer := 'Laci #01';
    v_badge_id := case when v_status = 'inactive' then 'Nonaktif' else 'Aktif POS' end;
    v_badge_en := case when v_status = 'inactive' then 'Inactive' else 'Active POS' end;
  end if;

  v_op_status := case when v_status = 'inactive' then 'inactive' else 'on_duty' end;

  select * into v_staff
  from public.staff_members
  where id = v_prof.staff_id
     or profile_id = v_prof.id
     or auth_user_id = v_prof.id
     or (v_prof.email is not null and lower(email) = lower(v_prof.email))
  order by case when id = v_prof.staff_id then 0 when profile_id = v_prof.id then 1 when auth_user_id = v_prof.id then 2 else 3 end
  limit 1;

  if v_staff.id is not null then
    v_staff_id := v_staff.id;
    update public.staff_members
    set profile_id = v_prof.id,
        auth_user_id = v_prof.id,
        name = coalesce(nullif(trim(v_prof.full_name), ''), name),
        initials = coalesce(nullif(trim(v_initials), ''), initials),
        email = coalesce(v_prof.email, email),
        permission_role = coalesce(v_prof.role_id, permission_role),
        role = case when permission_role is distinct from v_prof.role_id then v_op_role else role end,
        role_id = case when permission_role is distinct from v_prof.role_id then v_role_id_lbl else coalesce(nullif(role_id, ''), v_role_id_lbl) end,
        role_en = case when permission_role is distinct from v_prof.role_id then v_role_en_lbl else coalesce(nullif(role_en, ''), v_role_en_lbl) end,
        department = case when permission_role is distinct from v_prof.role_id then v_dept else coalesce(nullif(department, ''), v_dept) end,
        position = coalesce(nullif(trim(position), ''), v_position),
        status = v_status,
        operational_status = case when v_status = 'inactive' then 'inactive' when operational_status = 'inactive' then 'on_duty' else operational_status end,
        status_badge_id = case when v_status = 'inactive' then 'Nonaktif' when status_badge_id = 'Nonaktif' or nullif(trim(status_badge_id), '') is null then v_badge_id else status_badge_id end,
        status_badge_en = case when v_status = 'inactive' then 'Inactive' when status_badge_en = 'Inactive' or nullif(trim(status_badge_en), '') is null then v_badge_en else status_badge_en end,
        last_login_at = coalesce(v_prof.last_login_at, last_login_at)
    where id = v_staff.id;
  else
    v_staff_id := public.next_document_number('STF', 'ALL', 4);

    insert into public.staff_members (
      id,
      profile_id,
      auth_user_id,
      user_code,
      name,
      initials,
      avatar_tone,
      email,
      role,
      role_id,
      role_en,
      permission_role,
      position,
      responsibility_id,
      responsibility_en,
      department,
      status,
      operational_status,
      status_badge_id,
      status_badge_en,
      joined_at,
      default_shift_id,
      shift_label_id,
      shift_label_en,
      work_days,
      shift_start_time,
      shift_end_time,
      is_flexible_shift,
      drawer_code,
      has_history,
      last_login_at,
      metrics
    )
    values (
      v_staff_id,
      v_prof.id,
      v_prof.id,
      v_staff_id,
      v_clean_name,
      v_initials,
      case when v_prof.role_id = 'owner' then 'amber' else 'teal' end,
      v_prof.email,
      v_op_role,
      v_role_id_lbl,
      v_role_en_lbl,
      coalesce(v_prof.role_id, 'cashier'),
      v_position,
      case when v_dept = 'kitchen' then 'Produksi & Kualitas Dapur' when v_dept = 'logistics' then 'Pengiriman & Inventaris' else 'Manajemen & Operasional Toko' end,
      'Management & Store Operations',
      v_dept,
      v_status,
      v_op_status,
      v_badge_id,
      v_badge_en,
      (v_prof.created_at at time zone 'Asia/Jakarta')::date,
      v_shift_id,
      v_shift_id_lbl,
      v_shift_en_lbl,
      '["Sen","Sel","Rab","Kam","Jum","Sab"]'::jsonb,
      v_start_t,
      v_end_t,
      v_flex,
      v_drawer,
      false,
      v_prof.last_login_at,
      case
        when v_dept = 'kitchen' then '{"batchesCompleted":0,"unitsProduced":0,"batchTargetPct":100,"wasteRatePct":0,"qualityScore":98,"attendanceRate":100}'::jsonb
        when v_dept = 'logistics' then '{"deliveriesCompleted":0,"deliveriesTarget":10,"onTimeRatePct":100,"serviceRating":5,"attendanceRate":100}'::jsonb
        else '{"transactionsCount":0,"transactionsTarget":40,"revenueHandled":0,"cashAccuracyPct":100,"serviceTimeMin":1.8,"attendanceRate":100}'::jsonb
      end
    )
    on conflict (id) do update
      set profile_id = excluded.profile_id,
          auth_user_id = excluded.auth_user_id,
          email = coalesce(excluded.email, public.staff_members.email),
          name = coalesce(excluded.name, public.staff_members.name),
          permission_role = coalesce(excluded.permission_role, public.staff_members.permission_role),
          status = excluded.status;
  end if;

  if v_prof.staff_id is distinct from v_staff_id then
    update public.profiles
    set staff_id = v_staff_id
    where id = v_prof.id;
  end if;

  return v_staff_id;
end;
$$;

create or replace function public.sync_profile_to_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('app.syncing_staff_profile', true) = '1' then
    return new;
  end if;

  perform set_config('app.syncing_staff_profile', '1', true);
  perform public.sync_profile_row_to_staff_internal(new.id);
  perform set_config('app.syncing_staff_profile', '0', true);
  return new;
exception when others then
  perform set_config('app.syncing_staff_profile', '0', true);
  raise;
end;
$$;

drop trigger if exists trg_profiles_sync_to_staff on public.profiles;
create trigger trg_profiles_sync_to_staff
  after insert or update of full_name, email, role_id, status, is_active, last_login_at
  on public.profiles
  for each row execute function public.sync_profile_to_staff();

create or replace function public.sync_staff_to_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_profile_id uuid;
  v_caller_uid uuid;
  v_is_admin boolean := false;
begin
  if current_setting('app.syncing_staff_profile', true) = '1' then
    return new;
  end if;

  v_target_profile_id := coalesce(new.profile_id, new.auth_user_id);
  if v_target_profile_id is null and new.email is not null then
    select id into v_target_profile_id
    from public.profiles
    where lower(email) = lower(new.email)
    limit 1;
  end if;

  if v_target_profile_id is null then
    return new;
  end if;

  v_caller_uid := auth.uid();
  if v_caller_uid is null then
    v_is_admin := true;
  else
    select exists (
      select 1
      from public.profiles p
      where p.id = v_caller_uid
        and p.is_active = true
        and coalesce(p.status, 'active') = 'active'
        and p.role_id in ('owner', 'manager')
    ) into v_is_admin;
  end if;

  perform set_config('app.syncing_staff_profile', '1', true);

  update public.profiles
  set staff_id = coalesce(staff_id, new.id),
      full_name = coalesce(nullif(trim(new.name), ''), full_name),
      email = coalesce(new.email, email),
      status = case when v_is_admin then coalesce(new.status, status) else status end,
      is_active = case when v_is_admin then (coalesce(new.status, 'active') <> 'inactive') else is_active end,
      role_id = case when v_is_admin and new.permission_role is not null then new.permission_role else role_id end
  where id = v_target_profile_id;

  if new.profile_id is distinct from v_target_profile_id or new.auth_user_id is distinct from v_target_profile_id then
    update public.staff_members
    set profile_id = v_target_profile_id,
        auth_user_id = v_target_profile_id
    where id = new.id;
  end if;

  perform set_config('app.syncing_staff_profile', '0', true);
  return new;
exception when others then
  perform set_config('app.syncing_staff_profile', '0', true);
  raise;
end;
$$;

drop trigger if exists trg_staff_sync_to_profile on public.staff_members;
create trigger trg_staff_sync_to_profile
  after insert or update of name, email, permission_role, status, operational_status
  on public.staff_members
  for each row execute function public.sync_staff_to_profile();

-- ============================================================================
-- 4. SUPPLIERS, MENU ITEMS, INVENTARIS, RESEP & PURCHASE ORDER
-- ============================================================================
create table if not exists public.suppliers (
  id text primary key,
  code text not null unique,
  name text not null,
  category text not null default 'raw_material',
  specialty_id text,
  specialty_en text,
  contact_person text,
  phone text,
  email text,
  address text,
  city text,
  province text,
  npwp text,
  bank_name text,
  bank_account_number text,
  bank_account_holder text,
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  lead_time_days integer not null default 2,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_suppliers_status on public.suppliers(status);

drop trigger if exists trg_suppliers_updated_at on public.suppliers;
create trigger trg_suppliers_updated_at
  before update on public.suppliers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_suppliers_assign_number on public.suppliers;
create trigger trg_suppliers_assign_number
  before insert on public.suppliers
  for each row execute function public.assign_master_document_number('SUP');

create table if not exists public.menu_items (
  id text primary key,
  sku text not null,
  name text not null,
  type text not null default 'menu',
  category_id text not null,
  description text,
  image_source text not null default 'none',
  image_id text,
  image_path text,
  image_meta jsonb,
  photo_url text,
  selling_price bigint not null default 0 check (selling_price >= 0),
  hpp bigint not null default 0 check (hpp >= 0),
  previous_hpp bigint not null default 0,
  sales_type text not null default 'ready',
  is_active boolean not null default true,
  is_new_this_month boolean not null default false,
  monthly_sold integer not null default 0,
  catalog_order integer not null default 999,
  recipe_id text,
  icon_key text not null default 'pie',
  history jsonb not null default '[]'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_items_active on public.menu_items(is_active);
create index if not exists idx_menu_items_sku on public.menu_items(sku);

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_menu_items_assign_number on public.menu_items;
create trigger trg_menu_items_assign_number
  before insert on public.menu_items
  for each row execute function public.assign_master_document_number('MNU');

create table if not exists public.inventory_items (
  id text primary key,
  sku text not null,
  name text not null,
  type text not null default 'raw_material' check (type in ('raw_material', 'packaging')),
  category_id text not null,
  quantity numeric(14,4) not null default 0 check (quantity >= 0),
  unit text not null,
  min_stock numeric(14,4) not null default 0,
  max_stock numeric(14,4) not null default 0,
  cost_per_unit bigint not null default 0 check (cost_per_unit >= 0),
  pack_mass_grams numeric(12,2),
  supplier_id text references public.suppliers(id) on delete set null,
  supplier_name text,
  received_date date,
  expiry_date text,
  storage_location text,
  notes text,
  is_active boolean not null default true,
  catalog_order integer not null default 999,
  icon_key text not null default 'ingredient',
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_items_type on public.inventory_items(type);
create index if not exists idx_inventory_items_supplier_id on public.inventory_items(supplier_id);

drop trigger if exists trg_inventory_items_updated_at on public.inventory_items;
create trigger trg_inventory_items_updated_at
  before update on public.inventory_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_inventory_items_assign_number on public.inventory_items;
create trigger trg_inventory_items_assign_number
  before insert on public.inventory_items
  for each row execute function public.assign_master_document_number('BHN');

create table if not exists public.inventory_custom_categories (
  id text primary key,
  category_group text not null,
  label_id text not null,
  label_en text not null,
  is_custom boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id text primary key,
  product_id text not null references public.menu_items(id) on delete cascade,
  name text not null,
  yield_quantity numeric(12,4) not null default 1,
  yield_unit text not null default 'Porsi',
  is_active boolean not null default true,
  ingredients jsonb not null default '[]'::jsonb,
  revision_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recipes_product_id on public.recipes(product_id);

drop trigger if exists trg_recipes_updated_at on public.recipes;
create trigger trg_recipes_updated_at
  before update on public.recipes
  for each row execute function public.set_updated_at();

create table if not exists public.stock_movements (
  id text primary key,
  inventory_item_id text not null references public.inventory_items(id) on delete cascade,
  item_name text not null,
  item_sku text,
  type text not null,
  quantity numeric(14,4) not null,
  unit text not null,
  stock_before numeric(14,4) not null,
  stock_after numeric(14,4) not null,
  reason text,
  reference_id text,
  purchase_order_id text,
  po_number text,
  goods_receipt_id text,
  receipt_number text,
  supplier_id text references public.suppliers(id) on delete set null,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_item_date on public.stock_movements(inventory_item_id, created_at desc);

create table if not exists public.purchase_orders (
  id text primary key,
  po_number text not null unique,
  supplier_id text references public.suppliers(id) on delete restrict,
  supplier_name text not null,
  supplier_snapshot jsonb not null default '{}'::jsonb,
  order_date date not null,
  expected_date date,
  status text not null default 'ordered',
  notes text,
  items jsonb not null default '[]'::jsonb,
  total_cost bigint not null default 0,
  receipt_history jsonb not null default '[]'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_purchase_orders_status on public.purchase_orders(status);
create index if not exists idx_purchase_orders_supplier_id on public.purchase_orders(supplier_id);

drop trigger if exists trg_purchase_orders_updated_at on public.purchase_orders;
create trigger trg_purchase_orders_updated_at
  before update on public.purchase_orders
  for each row execute function public.set_updated_at();

create table if not exists public.goods_receipts (
  id text primary key,
  receipt_number text not null unique,
  idempotency_key text,
  purchase_order_id text not null references public.purchase_orders(id) on delete cascade,
  po_number text not null,
  supplier_id text references public.suppliers(id) on delete set null,
  supplier_name text not null,
  supplier_snapshot jsonb not null default '{}'::jsonb,
  received_date date not null,
  received_at timestamptz not null default now(),
  actor text,
  notes text,
  items jsonb not null default '[]'::jsonb,
  total_quantity numeric(14,4) not null default 0,
  total_amount bigint not null default 0,
  is_demo_seed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_goods_receipts_po_id on public.goods_receipts(purchase_order_id);
create index if not exists idx_goods_receipts_supplier_id on public.goods_receipts(supplier_id);

-- ============================================================================
-- 5. TRANSAKSI KASIR, KATEGORI, SHIFT KASIR & OPNAME
-- ============================================================================
create table if not exists public.transaction_categories (
  id text primary key,
  type text not null check (type in ('income', 'expense')),
  label_id text not null,
  label_en text not null,
  badge_id text not null,
  badge_en text not null,
  icon text not null default 'Tag',
  is_custom boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  cashier_id text,
  cashier_name text,
  type text not null check (type in ('income', 'expense')),
  category text not null,
  category_badge_id text,
  category_badge_en text,
  amount bigint not null check (amount >= 0),
  payment_method text not null check (payment_method in ('cash', 'non_cash')),
  payment_account_id text,
  payment_channel_id text,
  payment_reference text,
  payment_status text default 'paid',
  settlement_status text,
  payment_destination_label text,
  payment_label text,
  transaction_date timestamptz not null default now(),
  description text not null,
  receipt_number text,
  transaction_code text,
  invoice_number text,
  customer_name text,
  notes text,
  menu_items jsonb not null default '[]'::jsonb,
  status text not null default 'completed' check (status in ('completed', 'pending', 'cancelled')),
  void_reason text,
  voided_by text,
  voided_at timestamptz,
  audit_trail jsonb not null default '[]'::jsonb,
  inventory_consumed jsonb,
  is_demo_seed boolean not null default false,
  exclude_from_shift_drawer boolean not null default false,
  updated_by text,
  is_taxable boolean not null default true,
  subtotal_amount numeric not null default 0,
  tax_scheme_applied text,
  tax_rate_applied numeric(5,2) not null default 0,
  tax_price_mode text not null default 'exclusive',
  tax_amount numeric not null default 0,
  service_charge_amount numeric not null default 0,
  total_amount numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists transaction_code text,
  add column if not exists invoice_number text,
  add column if not exists is_taxable boolean not null default true,
  add column if not exists subtotal_amount numeric not null default 0,
  add column if not exists tax_scheme_applied text,
  add column if not exists tax_rate_applied numeric(5,2) not null default 0,
  add column if not exists tax_price_mode text not null default 'exclusive',
  add column if not exists tax_amount numeric not null default 0,
  add column if not exists service_charge_amount numeric not null default 0,
  add column if not exists total_amount numeric not null default 0;

create index if not exists idx_transactions_date on public.transactions(transaction_date desc);
create index if not exists idx_transactions_user_id on public.transactions(user_id);
create index if not exists idx_transactions_type_status on public.transactions(type, status);
create index if not exists idx_transactions_receipt_number on public.transactions(receipt_number);
create unique index if not exists idx_transactions_transaction_code_unique
  on public.transactions(transaction_code)
  where transaction_code is not null;
create unique index if not exists idx_transactions_invoice_number_unique
  on public.transactions(invoice_number)
  where invoice_number is not null;

drop trigger if exists trg_transactions_assign_number on public.transactions;
create trigger trg_transactions_assign_number
  before insert on public.transactions
  for each row execute function public.assign_transaction_document_number();

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

create table if not exists public.cash_register_shifts (
  id integer primary key default 1 check (id = 1),
  shift_id text,
  opening_cash_balance bigint,
  include_prior_baseline boolean not null default true,
  shift_close_time text default '21:00',
  cashier_id text,
  cashier_name text,
  drawer_code text default 'Laci #01',
  shift_schedule_label text,
  opened_at timestamptz,
  opening_note text,
  history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cash_register_shifts_updated_at on public.cash_register_shifts;
create trigger trg_cash_register_shifts_updated_at
  before update on public.cash_register_shifts
  for each row execute function public.set_updated_at();

create table if not exists public.cash_opname_records (
  id text primary key,
  cashier_id text,
  cashier_name text,
  system_balance bigint not null,
  counted_amount bigint not null,
  difference bigint not null,
  status text not null check (status in ('matched', 'surplus', 'deficit')),
  notes text,
  recorded_at timestamptz not null default now()
);

create index if not exists idx_cash_opname_date on public.cash_opname_records(recorded_at desc);

-- ============================================================================
-- 6. KEUANGAN, JURNAL PENYESUAIAN & PAJAK
-- ============================================================================
create table if not exists public.financial_adjustments (
  id text primary key,
  account_id text not null,
  account_code text,
  account_name_id text,
  account_name_en text,
  direction text not null check (direction in ('increase', 'decrease')),
  amount bigint not null check (amount > 0),
  reference_no text,
  reason text not null,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_financial_adjustments_created on public.financial_adjustments(created_at desc);

drop trigger if exists trg_financial_adjustments_assign_number on public.financial_adjustments;
create trigger trg_financial_adjustments_assign_number
  before insert on public.financial_adjustments
  for each row execute function public.assign_adjustment_document_number();

create table if not exists public.financial_account_overrides (
  id text primary key,
  account_id text not null,
  status text,
  sub_category_label_id text,
  sub_category_label_en text,
  notes_id text,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_financial_account_overrides_updated_at on public.financial_account_overrides;
create trigger trg_financial_account_overrides_updated_at
  before update on public.financial_account_overrides
  for each row execute function public.set_updated_at();

create table if not exists public.tax_configs (
  id integer primary key default 1 check (id = 1),
  scheme_id text not null,
  tax_name_id text not null,
  tax_name_en text not null,
  short_code text not null,
  rate_pct numeric(6,2) not null,
  tax_base_mode text not null,
  authority_id text,
  authority_en text,
  due_day_of_month integer not null default 15,
  npwpd text,
  tax_mode text default 'exclusive',
  service_charge_pct numeric(6,2) default 0,
  rounding_mode text default 'none',
  updated_by text,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_tax_configs_updated_at on public.tax_configs;
create trigger trg_tax_configs_updated_at
  before update on public.tax_configs
  for each row execute function public.set_updated_at();

create table if not exists public.tax_payments (
  id text primary key,
  period text not null,
  scheme_id text not null,
  tax_type_id text,
  tax_type_en text,
  tax_base_amount bigint not null default 0,
  rate_pct numeric(6,2) not null default 10,
  amount_paid bigint not null check (amount_paid > 0),
  payment_date timestamptz not null default now(),
  payment_method_id text,
  payment_method_en text,
  reference_number text not null,
  reporting_ref text,
  status text not null default 'verified',
  recorded_by text,
  notes_id text,
  notes_en text,
  created_at timestamptz not null default now()
);

create index if not exists idx_tax_payments_period on public.tax_payments(period);

-- ============================================================================
-- 7. SHIFT, PRESENSI & INSENTIF STAF
-- ============================================================================
create table if not exists public.shift_templates (
  id text primary key,
  name_id text not null,
  name_en text not null,
  shift_type text not null,
  start_time text not null,
  end_time text not null,
  break_minutes integer not null default 45,
  required_roles jsonb not null default '[]'::jsonb,
  min_staff integer not null default 1,
  status text not null default 'active',
  has_history boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_shift_templates_updated_at on public.shift_templates;
create trigger trg_shift_templates_updated_at
  before update on public.shift_templates
  for each row execute function public.set_updated_at();

create table if not exists public.shift_assignments (
  id text primary key,
  staff_id text not null references public.staff_members(id) on delete cascade,
  template_id text,
  shift_type text,
  shift_name_id text,
  shift_name_en text,
  start_time text not null,
  end_time text not null,
  break_minutes integer not null default 45,
  work_date date not null,
  status text not null default 'scheduled',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shift_assignments_work_date on public.shift_assignments(work_date);
create index if not exists idx_shift_assignments_staff_date on public.shift_assignments(staff_id, work_date);

drop trigger if exists trg_shift_assignments_updated_at on public.shift_assignments;
create trigger trg_shift_assignments_updated_at
  before update on public.shift_assignments
  for each row execute function public.set_updated_at();

create table if not exists public.attendance_logs (
  id text primary key,
  staff_id text not null references public.staff_members(id) on delete cascade,
  shift_id text,
  work_date date not null,
  check_in_at timestamptz,
  break_start_at timestamptz,
  break_end_at timestamptz,
  check_out_at timestamptz,
  late_minutes integer not null default 0,
  status text not null default 'present',
  notes text,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_attendance_logs_staff_date on public.attendance_logs(staff_id, work_date);
create index if not exists idx_attendance_logs_work_date on public.attendance_logs(work_date);

drop trigger if exists trg_attendance_logs_updated_at on public.attendance_logs;
create trigger trg_attendance_logs_updated_at
  before update on public.attendance_logs
  for each row execute function public.set_updated_at();

create table if not exists public.incentive_schemes (
  id text primary key,
  type text not null,
  name_id text not null,
  name_en text not null,
  target_label_id text,
  target_label_en text,
  period_type text not null default 'monthly',
  default_amount bigint not null default 0,
  eligibility_id text,
  eligibility_en text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_incentive_schemes_updated_at on public.incentive_schemes;
create trigger trg_incentive_schemes_updated_at
  before update on public.incentive_schemes
  for each row execute function public.set_updated_at();

create table if not exists public.incentive_records (
  id text primary key,
  staff_id text not null references public.staff_members(id) on delete cascade,
  incentive_type text not null,
  title_id text not null,
  title_en text not null,
  period text not null,
  week_label_id text,
  week_label_en text,
  metric_summary_id text,
  metric_summary_en text,
  amount bigint not null default 0,
  status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'paid', 'rejected')),
  is_weekly_highlight boolean not null default false,
  weekly_highlight_label_id text,
  weekly_highlight_label_en text,
  approved_by text,
  approved_at timestamptz,
  paid_by text,
  paid_at timestamptz,
  rejected_by text,
  rejected_at timestamptz,
  rejected_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_incentive_records_staff_period on public.incentive_records(staff_id, period);
create index if not exists idx_incentive_records_status on public.incentive_records(status);

drop trigger if exists trg_incentive_records_updated_at on public.incentive_records;
create trigger trg_incentive_records_updated_at
  before update on public.incentive_records
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. ULASAN PELANGGAN, INTEGRASI WEBHOOK & KOMPLAIN
-- ============================================================================
create table if not exists public.reviews (
  id text primary key,
  platform text not null,
  external_review_id text,
  reviewer_name text not null,
  reviewer_initials text,
  reviewer_type text,
  rating numeric(3,1) not null check (rating >= 1 and rating <= 5),
  rating_scale integer not null default 5,
  original_rating numeric(3,1),
  original_scale integer,
  product_id text references public.menu_items(id) on delete set null,
  product_name text,
  transaction_id text references public.transactions(id) on delete set null,
  receipt_number text,
  review_text text not null,
  validation_status text not null default 'verified',
  flagged_for_inspection boolean not null default false,
  is_archived boolean not null default false,
  is_demo_seed boolean not null default false,
  sentiment jsonb not null default '{}'::jsonb,
  response jsonb not null default '{}'::jsonb,
  source_created_at timestamptz,
  audit_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reviews_platform on public.reviews(platform);
create index if not exists idx_reviews_source_date on public.reviews(source_created_at desc);

drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

create table if not exists public.review_integrations (
  id text primary key,
  name text not null,
  platform text not null,
  connection_mode text not null,
  webhook_url text,
  status text not null,
  auth_status text,
  is_active boolean not null default true,
  has_secret_configured boolean not null default false,
  secret_last4 text,
  last_synced_at timestamptz,
  received_count integer not null default 0,
  failed_count integer not null default 0,
  last_latency_ms integer,
  last_error_safe text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_review_integrations_updated_at on public.review_integrations;
create trigger trg_review_integrations_updated_at
  before update on public.review_integrations
  for each row execute function public.set_updated_at();

create table if not exists public.webhook_logs (
  id text primary key,
  integration_id text,
  platform text not null,
  event_type text not null,
  external_review_id text,
  review_id text,
  status text not null,
  is_simulated boolean not null default true,
  http_status integer,
  latency_ms integer,
  message_id text,
  message_en text,
  received_at timestamptz not null default now()
);

create index if not exists idx_webhook_logs_received_at on public.webhook_logs(received_at desc);

create table if not exists public.complaints (
  id text primary key,
  review_id text references public.reviews(id) on delete set null,
  category text not null,
  priority text not null default 'medium',
  assigned_staff_id text references public.staff_members(id) on delete set null,
  assigned_staff_name text,
  status text not null default 'new',
  summary_id text not null,
  summary_en text,
  internal_notes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_complaints_status on public.complaints(status);

drop trigger if exists trg_complaints_updated_at on public.complaints;
create trigger trg_complaints_updated_at
  before update on public.complaints
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 9. PUSAT BANTUAN, TIKET DUKUNGAN, NOTIFIKASI & AUDIT LOG
-- ============================================================================
create table if not exists public.support_tickets (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  category text not null,
  priority text not null default 'normal',
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  subject text not null,
  description text not null,
  reference_label text,
  reporter_name text not null,
  reporter_email text not null,
  source text not null default 'help_center',
  is_demo_seed boolean not null default false,
  diagnostic_summary text,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_status on public.support_tickets(status);
create index if not exists idx_support_tickets_user_id on public.support_tickets(user_id);

drop trigger if exists trg_support_tickets_updated_at on public.support_tickets;
create trigger trg_support_tickets_updated_at
  before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table if not exists public.help_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  bookmarked_guide_ids jsonb not null default '[]'::jsonb,
  feedback_votes jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_help_preferences_updated_at on public.help_preferences;
create trigger trg_help_preferences_updated_at
  before update on public.help_preferences
  for each row execute function public.set_updated_at();

create table if not exists public.daily_checklists (
  id text primary key,
  work_date date not null,
  completed_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_daily_checklists_work_date on public.daily_checklists(work_date);

drop trigger if exists trg_daily_checklists_updated_at on public.daily_checklists;
create trigger trg_daily_checklists_updated_at
  before update on public.daily_checklists
  for each row execute function public.set_updated_at();

create table if not exists public.notifications (
  id text primary key,
  title_id text not null,
  title_en text,
  desc_id text,
  desc_en text,
  time_id text,
  time_en text,
  unread boolean not null default true,
  type text not null default 'info',
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_created on public.notifications(created_at desc);

-- Tabel Notifikasi Toko Real-Time Single-Store
create table if not exists public.store_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  type text not null default 'system',
  reference_id text,
  target_route text,
  target_roles text[],
  dedup_key text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_store_notifications_read_cleanup
  on public.store_notifications(is_read, read_at);
create index if not exists idx_store_notifications_created_desc
  on public.store_notifications(created_at desc);
create unique index if not exists idx_store_notifications_dedup_key_unique
  on public.store_notifications(dedup_key)
  where dedup_key is not null;

-- Aktifkan Supabase Realtime secara idempoten pada public.store_notifications
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'store_notifications'
     ) then
    execute 'alter publication supabase_realtime add table public.store_notifications';
  end if;
end;
$$;

-- Fungsi auto-hapus notifikasi terbaca > 14 hari
create or replace function public.cleanup_old_read_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
begin
  delete from public.store_notifications
  where is_read = true
    and coalesce(read_at, created_at) < now() - interval '14 days';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function public.cleanup_old_read_notifications() from PUBLIC;
grant execute on function public.cleanup_old_read_notifications() to authenticated;

create or replace function public.trg_cleanup_old_read_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.cleanup_old_read_notifications();
  return null;
end;
$$;

drop trigger if exists trg_store_notifications_auto_cleanup on public.store_notifications;
create trigger trg_store_notifications_auto_cleanup
  after insert on public.store_notifications
  for each statement execute function public.trg_cleanup_old_read_notifications();

-- Trigger notifikasi otomatis dari transaksi kasir/pembukuan
create or replace function public.notify_on_transaction_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings record;
  v_new_trx_enabled boolean := true;
  v_bank_enabled boolean := true;
  v_code text;
  v_amount_fmt text;
  v_pay_label text;
  v_customer_or_desc text;
begin
  if coalesce(new.is_demo_seed, false) then
    return new;
  end if;

  select notifications into v_settings
  from public.store_settings
  where id = 1
  limit 1;

  v_new_trx_enabled := coalesce((v_settings.notifications ->> 'newTransaction')::boolean, true);
  v_bank_enabled := coalesce((v_settings.notifications ->> 'bankSettlement')::boolean, true);

  v_code := coalesce(
    nullif(trim(new.invoice_number), ''),
    nullif(trim(new.transaction_code), ''),
    nullif(trim(new.receipt_number), ''),
    new.id
  );
  v_amount_fmt := replace(trim(to_char(coalesce(new.amount, 0), 'FM999,999,999,999')), ',', '.');
  v_pay_label := coalesce(
    nullif(trim(new.payment_label), ''),
    case when new.payment_method = 'non_cash' then 'Non-Tunai / Transfer' else 'Tunai Kasir' end
  );
  v_customer_or_desc := coalesce(nullif(trim(new.customer_name), ''), nullif(trim(new.description), ''), 'Pelanggan');

  if (new.status = 'pending' or lower(coalesce(new.payment_status, 'paid')) in ('pending', 'unpaid', 'awaiting_verification'))
     and (tg_op = 'INSERT' or (old.status is distinct from 'pending' and lower(coalesce(old.payment_status, 'paid')) not in ('pending', 'unpaid', 'awaiting_verification')))
     and v_new_trx_enabled then
    insert into public.store_notifications (
      title,
      message,
      type,
      reference_id,
      target_route,
      target_roles,
      dedup_key
    )
    values (
      'Transaksi ' || v_code || ' Menunggu Verifikasi',
      'Pesanan ' || v_customer_or_desc || ' (Rp ' || v_amount_fmt || ' • ' || v_pay_label || ') belum dikonfirmasi lunas.',
      'verification',
      new.id,
      '/riwayat-transaksi',
      array['owner', 'manager', 'supervisor', 'cashier']::text[],
      'trx-pending-' || new.id
    )
    on conflict (dedup_key) where dedup_key is not null do nothing;

  elsif new.type = 'income'
     and new.status = 'completed'
     and lower(coalesce(new.payment_status, 'paid')) not in ('pending', 'unpaid', 'awaiting_verification')
     and (tg_op = 'INSERT' or old.status is distinct from 'completed' or old.payment_status is distinct from new.payment_status)
     and ((new.payment_method = 'non_cash' and v_bank_enabled) or (new.payment_method <> 'non_cash' and v_new_trx_enabled)) then
    insert into public.store_notifications (
      title,
      message,
      type,
      reference_id,
      target_route,
      target_roles,
      dedup_key
    )
    values (
      'Transaksi Tercatat',
      'Dana pemasukan sebesar Rp ' || v_amount_fmt || ' via ' || v_pay_label || ' (' || v_code || ') telah tercatat.',
      'transaction',
      new.id,
      '/riwayat-transaksi',
      array['owner', 'manager', 'supervisor', 'cashier']::text[],
      'trx-recorded-' || new.id
    )
    on conflict (dedup_key) where dedup_key is not null do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_transactions_store_notification on public.transactions;
create trigger trg_transactions_store_notification
  after insert or update of status, payment_status on public.transactions
  for each row execute function public.notify_on_transaction_event();

-- Trigger notifikasi otomatis saat stok bahan menyentuh/turun di bawah low_stock_threshold
create or replace function public.notify_on_low_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_threshold numeric := 10;
  v_notif_prefs jsonb := '{}'::jsonb;
  v_low_stock_enabled boolean := true;
begin
  if coalesce(new.is_active, true) = false then
    return new;
  end if;

  select coalesce(low_stock_threshold, 10)::numeric, coalesce(notifications, '{}'::jsonb)
  into v_threshold, v_notif_prefs
  from public.store_settings
  where id = 1
  limit 1;

  v_low_stock_enabled := coalesce((v_notif_prefs ->> 'lowStock')::boolean, true);
  if not v_low_stock_enabled then
    return new;
  end if;

  if new.quantity <= v_threshold
     and (tg_op = 'INSERT' or coalesce(old.quantity, v_threshold + 1) > v_threshold) then
    insert into public.store_notifications (
      title,
      message,
      type,
      reference_id,
      target_route,
      target_roles
    )
    values (
      'Peringatan Stok Menipis: ' || new.name,
      'Stok tersisa ' || trim(to_char(new.quantity, 'FM999999990.##')) || ' ' || coalesce(new.unit, 'unit') || ' (batas peringatan <= ' || trim(to_char(v_threshold, 'FM999999990.##')) || '). Segera lakukan restock.',
      'stock',
      new.id,
      '/menu-inventaris',
      array['owner', 'manager', 'supervisor', 'kitchen', 'logistics']::text[]
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_inventory_items_low_stock_notification on public.inventory_items;
create trigger trg_inventory_items_low_stock_notification
  after insert or update of quantity on public.inventory_items
  for each row execute function public.notify_on_low_stock();

-- RPC Pengingat Jatuh Tempo Pajak (H-5 sampai Hari H, dedup per bulan berjalan)
create or replace function public.check_and_create_tax_due_notification()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_settings record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_month_key text := to_char((now() at time zone 'Asia/Jakarta')::date, 'YYYY-MM');
  v_due_day int;
  v_today_day int;
  v_days_left int;
  v_tax_label text;
  v_dedup text;
  v_has_paid boolean := false;
  v_inserted int := 0;
begin
  if (select auth.uid()) is null then
    return false;
  end if;

  select role_id into v_role
  from public.profiles
  where id = (select auth.uid())
    and is_active = true
    and coalesce(status, 'active') = 'active'
  limit 1;

  if v_role not in ('owner', 'manager', 'supervisor') then
    return false;
  end if;

  select tax_enabled, tax_scheme, tax_label, tax_due_day, notifications
  into v_settings
  from public.store_settings
  where id = 1
  limit 1;

  if v_settings is null then
    return false;
  end if;

  if coalesce(v_settings.tax_enabled, true) = false
     or coalesce(v_settings.tax_scheme, 'PBJT') = 'NON_PAJAK'
     or coalesce((v_settings.notifications ->> 'taxDueReminder')::boolean, true) = false then
    return false;
  end if;

  v_due_day := least(28, greatest(1, coalesce(v_settings.tax_due_day, 15)));
  v_today_day := extract(day from v_today)::int;
  v_days_left := v_due_day - v_today_day;

  if v_days_left < 0 or v_days_left > 5 then
    return false;
  end if;

  select exists (
    select 1
    from public.tax_payments tp
    where tp.period = v_month_key
      and tp.status = 'verified'
  ) into v_has_paid;

  if v_has_paid then
    return false;
  end if;

  v_tax_label := coalesce(nullif(trim(v_settings.tax_label), ''), 'PB1');
  v_dedup := 'tax-due-' || v_month_key;

  insert into public.store_notifications (
    title,
    message,
    type,
    reference_id,
    target_route,
    target_roles,
    dedup_key
  )
  values (
    'Pengingat Jatuh Tempo Pajak (' || v_tax_label || ')',
    case
      when v_days_left = 0 then
        'Hari ini jatuh tempo setor/lapor pajak ' || v_tax_label || ' (tanggal ' || v_due_day || ' bulan ini).'
      else
        'Jatuh tempo pajak ' || v_tax_label || ' dalam H-' || v_days_left || ' (tanggal ' || v_due_day || ' bulan ini).'
    end,
    'tax',
    v_month_key,
    '/laporan-keuangan',
    array['owner', 'manager', 'supervisor']::text[],
    v_dedup
  )
  on conflict (dedup_key) where dedup_key is not null do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$$;

revoke execute on function public.check_and_create_tax_due_notification() from PUBLIC;
grant execute on function public.check_and_create_tax_due_notification() to authenticated;

-- Jadwal harian pg_cron pukul 03:00 WIB (20:00 UTC) hanya jika ekstensi pg_cron tersedia
do $$
declare
  v_job_id bigint;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and to_regclass('cron.job') is not null then
    execute $q$ select jobid from cron.job where jobname = 'cleanup_old_read_store_notifications' limit 1 $q$
    into v_job_id;

    if v_job_id is not null then
      execute 'select cron.unschedule($1)' using v_job_id;
    end if;

    execute $q$ select cron.schedule('cleanup_old_read_store_notifications', '0 20 * * *', 'select public.cleanup_old_read_notifications();') $q$;
  end if;
exception when others then
  null;
end;
$$;

create table if not exists public.audit_logs (
  id text primary key,
  module text not null,
  entity_id text,
  category text,
  action text,
  actor text not null,
  target text,
  summary_id text not null,
  summary_en text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_module_created on public.audit_logs(module, created_at desc);
create index if not exists idx_audit_logs_entity_id on public.audit_logs(entity_id);

create table if not exists public.access_audit_logs (
  id text primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  target_label text,
  category text not null default 'permission',
  action text not null,
  summary_id text not null,
  summary_en text,
  created_at timestamptz not null default now()
);

create index if not exists idx_access_audit_logs_created
  on public.access_audit_logs(created_at desc);
create index if not exists idx_access_audit_logs_target
  on public.access_audit_logs(target_user_id);

-- ============================================================================
-- 10. HELPER RLS & ROW LEVEL SECURITY (RLS) POLICIES (SINGLE-STORE)
-- ============================================================================

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role_id
  from public.profiles
  where id = (select auth.uid())
  limit 1;
$$;

create or replace function public.is_admin_or_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_active = true
      and coalesce(status, 'active') = 'active'
      and role_id in ('owner', 'manager')
  );
$$;

revoke execute on function public.get_my_role() from PUBLIC;
grant execute on function public.get_my_role() to authenticated;
revoke execute on function public.is_admin_or_owner() from PUBLIC;
grant execute on function public.is_admin_or_owner() to authenticated;

-- Helper RBAC: memeriksa apakah user aktif memiliki hak kelola anggota & izin (Owner atau staff_management)
create or replace function public.can_manage_staff_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.roles r on r.id = p.role_id
    where p.id = (select auth.uid())
      and p.is_active = true
      and coalesce(p.status, 'active') = 'active'
      and (
        p.role_id = 'owner'
        or (
          case
            when p.custom_permissions ? 'staff_management'
              then coalesce((p.custom_permissions->>'staff_management')::boolean, false)
            else coalesce((r.capabilities->>'staff_management')::boolean, false)
          end
        )
      )
  );
$$;

revoke execute on function public.can_manage_staff_access() from PUBLIC;
grant execute on function public.can_manage_staff_access() to authenticated;

-- Aktifkan Supabase Realtime secara idempoten pada tabel RBAC (profiles, staff_members, roles)
do $$
declare
  rt_tbl text;
  rbac_tables text[] := array['profiles', 'staff_members', 'roles'];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach rt_tbl in array rbac_tables loop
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

-- Helper single-store di schema private: verifikasi user login dan berstatus aktif
create or replace function private.is_active_store_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and not exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and (p.is_active = false or coalesce(p.status, 'active') = 'inactive')
    );
$$;

revoke execute on function private.is_active_store_member() from PUBLIC;
grant execute on function private.is_active_store_member() to authenticated;

-- Aktifkan RLS di seluruh tabel
alter table public.document_sequences enable row level security;
alter table public.store_settings enable row level security;
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;
alter table public.staff_permissions enable row level security;
alter table public.suppliers enable row level security;
alter table public.menu_items enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_custom_categories enable row level security;
alter table public.recipes enable row level security;
alter table public.stock_movements enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.goods_receipts enable row level security;
alter table public.transaction_categories enable row level security;
alter table public.transactions enable row level security;
alter table public.cash_register_shifts enable row level security;
alter table public.cash_opname_records enable row level security;
alter table public.financial_adjustments enable row level security;
alter table public.financial_account_overrides enable row level security;
alter table public.tax_configs enable row level security;
alter table public.tax_payments enable row level security;
alter table public.shift_templates enable row level security;
alter table public.shift_assignments enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.incentive_schemes enable row level security;
alter table public.incentive_records enable row level security;
alter table public.reviews enable row level security;
alter table public.review_integrations enable row level security;
alter table public.webhook_logs enable row level security;
alter table public.complaints enable row level security;
alter table public.support_tickets enable row level security;
alter table public.help_preferences enable row level security;
alter table public.daily_checklists enable row level security;
alter table public.notifications enable row level security;
alter table public.store_notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.access_audit_logs enable row level security;

-- Grant akses schema & tabel ke role authenticated (dan anon khusus insert support_tickets)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
grant insert on public.support_tickets to anon;

-- Policies: profiles (user sendiri hanya baca/ubah data non-hak-akses; Owner atau izin staff_management penuh)
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated
  using (
    (select auth.uid()) = id
    or (select public.can_manage_staff_access())
    or (select public.is_admin_or_owner())
  );

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id or (select public.can_manage_staff_access()));

drop policy if exists "profiles_update_authenticated" on public.profiles;
create policy "profiles_update_authenticated" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id or (select public.can_manage_staff_access()))
  with check ((select auth.uid()) = id or (select public.can_manage_staff_access()));

drop policy if exists "profiles_delete_admin_only" on public.profiles;
create policy "profiles_delete_admin_only" on public.profiles
  for delete to authenticated
  using ((select public.can_manage_staff_access()) and (select auth.uid()) <> id);

-- Policies: access_audit_logs
drop policy if exists "access_audit_logs_select_admin" on public.access_audit_logs;
create policy "access_audit_logs_select_admin" on public.access_audit_logs
  for select to authenticated
  using ((select public.can_manage_staff_access()) or (select public.is_admin_or_owner()));

drop policy if exists "access_audit_logs_insert_auth" on public.access_audit_logs;
create policy "access_audit_logs_insert_auth" on public.access_audit_logs
  for insert to authenticated
  with check (
    (select public.can_manage_staff_access())
    or (select public.is_admin_or_owner())
    or actor_user_id = (select auth.uid())
  );

-- Policies: help_preferences (per user auth.uid())
drop policy if exists "help_prefs_select_own" on public.help_preferences;
create policy "help_prefs_select_own" on public.help_preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "help_prefs_insert_own" on public.help_preferences;
create policy "help_prefs_insert_own" on public.help_preferences
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "help_prefs_update_own" on public.help_preferences;
create policy "help_prefs_update_own" on public.help_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "help_prefs_delete_own" on public.help_preferences;
create policy "help_prefs_delete_own" on public.help_preferences
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies: support_tickets (publik anon hanya boleh INSERT contact_admin terbatas, authenticated single-store)
drop policy if exists "support_tickets_anon_contact_insert" on public.support_tickets;
create policy "support_tickets_anon_contact_insert" on public.support_tickets
  for insert to anon
  with check (
    source = 'contact_admin'
    and status = 'open'
    and length(trim(reporter_name)) >= 2
    and length(trim(reporter_email)) >= 5
    and length(trim(subject)) >= 3
    and length(trim(description)) >= 10
  );

drop policy if exists "support_tickets_select_auth" on public.support_tickets;
create policy "support_tickets_select_auth" on public.support_tickets
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "support_tickets_insert_auth" on public.support_tickets;
create policy "support_tickets_insert_auth" on public.support_tickets
  for insert to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "support_tickets_update_auth" on public.support_tickets;
create policy "support_tickets_update_auth" on public.support_tickets
  for update to authenticated
  using ((select private.is_active_store_member()))
  with check ((select private.is_active_store_member()));

drop policy if exists "support_tickets_delete_auth" on public.support_tickets;
create policy "support_tickets_delete_auth" on public.support_tickets
  for delete to authenticated
  using ((select private.is_active_store_member()));

-- Policies: document_sequences (hanya SELECT oleh user aktif; perubahan otomatis melalui SECURITY DEFINER trigger/RPC)
drop policy if exists "document_sequences_select_auth" on public.document_sequences;
create policy "document_sequences_select_auth" on public.document_sequences
  for select to authenticated
  using ((select private.is_active_store_member()));

-- Policies: store_settings (pengaturan toko tunggal; seluruh user aktif bisa SELECT, hanya Owner/Admin bisa ubah)
drop policy if exists "store_settings_select_auth" on public.store_settings;
create policy "store_settings_select_auth" on public.store_settings
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "store_settings_insert_admin" on public.store_settings;
create policy "store_settings_insert_admin" on public.store_settings
  for insert to authenticated
  with check ((select public.is_admin_or_owner()));

drop policy if exists "store_settings_update_admin" on public.store_settings;
create policy "store_settings_update_admin" on public.store_settings
  for update to authenticated
  using ((select public.is_admin_or_owner()))
  with check ((select public.is_admin_or_owner()));

drop policy if exists "store_settings_delete_admin" on public.store_settings;
create policy "store_settings_delete_admin" on public.store_settings
  for delete to authenticated
  using ((select public.is_admin_or_owner()));

-- Policies: roles (semua authenticated user dapat SELECT untuk Realtime RBAC; kelola matriks hanya Owner / izin staff_management)
drop policy if exists "roles_select_auth" on public.roles;
create policy "roles_select_auth" on public.roles
  for select to authenticated
  using ((select auth.uid()) is not null);

drop policy if exists "roles_insert_auth" on public.roles;
create policy "roles_insert_auth" on public.roles
  for insert to authenticated
  with check ((select public.can_manage_staff_access()));

drop policy if exists "roles_update_auth" on public.roles;
create policy "roles_update_auth" on public.roles
  for update to authenticated
  using ((select public.can_manage_staff_access()))
  with check ((select public.can_manage_staff_access()));

drop policy if exists "roles_delete_auth" on public.roles;
create policy "roles_delete_auth" on public.roles
  for delete to authenticated
  using ((select public.can_manage_staff_access()));

-- Policies: staff_permissions (SELECT seluruh member aktif, ubah khusus Owner atau izin staff_management)
drop policy if exists "staff_permissions_select_auth" on public.staff_permissions;
create policy "staff_permissions_select_auth" on public.staff_permissions
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "staff_permissions_insert_auth" on public.staff_permissions;
create policy "staff_permissions_insert_auth" on public.staff_permissions
  for insert to authenticated
  with check ((select public.can_manage_staff_access()));

drop policy if exists "staff_permissions_update_auth" on public.staff_permissions;
create policy "staff_permissions_update_auth" on public.staff_permissions
  for update to authenticated
  using ((select public.can_manage_staff_access()))
  with check ((select public.can_manage_staff_access()));

drop policy if exists "staff_permissions_delete_auth" on public.staff_permissions;
create policy "staff_permissions_delete_auth" on public.staff_permissions
  for delete to authenticated
  using ((select public.can_manage_staff_access()));

-- Policies: store_notifications (RBAC filter per target_roles, Owner/Admin melihat semua)
drop policy if exists "store_notifications_select_auth" on public.store_notifications;
create policy "store_notifications_select_auth" on public.store_notifications
  for select to authenticated
  using (
    (select private.is_active_store_member())
    and (
      target_roles is null
      or cardinality(target_roles) = 0
      or (select public.is_admin_or_owner())
      or (select public.get_my_role()) = any(target_roles)
    )
  );

drop policy if exists "store_notifications_insert_auth" on public.store_notifications;
create policy "store_notifications_insert_auth" on public.store_notifications
  for insert to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "store_notifications_update_auth" on public.store_notifications;
create policy "store_notifications_update_auth" on public.store_notifications
  for update to authenticated
  using (
    (select private.is_active_store_member())
    and (
      target_roles is null
      or cardinality(target_roles) = 0
      or (select public.is_admin_or_owner())
      or (select public.get_my_role()) = any(target_roles)
    )
  )
  with check (
    (select private.is_active_store_member())
    and (
      target_roles is null
      or cardinality(target_roles) = 0
      or (select public.is_admin_or_owner())
      or (select public.get_my_role()) = any(target_roles)
    )
  );

drop policy if exists "store_notifications_delete_admin" on public.store_notifications;
create policy "store_notifications_delete_admin" on public.store_notifications
  for delete to authenticated
  using ((select public.is_admin_or_owner()));

-- Policies single-store untuk seluruh tabel operasional
do $$
declare
  tbl text;
  store_tables text[] := array[
    'staff_members',
    'suppliers',
    'menu_items',
    'inventory_items',
    'inventory_custom_categories',
    'recipes',
    'stock_movements',
    'purchase_orders',
    'goods_receipts',
    'transaction_categories',
    'transactions',
    'cash_register_shifts',
    'cash_opname_records',
    'financial_adjustments',
    'financial_account_overrides',
    'tax_configs',
    'tax_payments',
    'shift_templates',
    'shift_assignments',
    'attendance_logs',
    'incentive_schemes',
    'incentive_records',
    'reviews',
    'review_integrations',
    'webhook_logs',
    'complaints',
    'daily_checklists',
    'notifications',
    'audit_logs'
  ];
begin
  foreach tbl in array store_tables loop
    execute format('drop policy if exists %I on public.%I', tbl || '_select_auth', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert_auth', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update_auth', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete_auth', tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.is_active_store_member()))',
      tbl || '_select_auth', tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select private.is_active_store_member()))',
      tbl || '_insert_auth', tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select private.is_active_store_member())) with check ((select private.is_active_store_member()))',
      tbl || '_update_auth', tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select private.is_active_store_member()))',
      tbl || '_delete_auth', tbl
    );
  end loop;
end;
$$;

-- ============================================================================
-- 11. MIGRASI SINGLE-STORE & SINKRONISASI IDEMPOTEN USER -> PROFILES -> STAFF
-- ============================================================================
do $$
declare
  v_has_owner boolean := false;
begin
  insert into public.roles (id, label_id, label_en, desc_id, desc_en, capabilities)
  values
    ('owner', 'Owner', 'Owner', 'Akses penuh operasional toko, staf, shift, insentif, dan laporan finansial.', 'Full access across store operations, staff, shifts, incentives, and financial reports.', '{"view":true,"create":true,"update":true,"archive":true,"approve":true,"export":true,"financial_access":true,"shift_management":true,"staff_management":true}'::jsonb),
    ('manager', 'Manager / Admin', 'Manager / Admin', 'Mengelola operasional toko, hak akses akun, dan laporan.', 'Manages store operations, access control, and reports.', '{"view":true,"create":true,"update":true,"archive":true,"approve":true,"export":true,"financial_access":true,"shift_management":true,"staff_management":true}'::jsonb),
    ('supervisor', 'Supervisor / Finance', 'Supervisor / Finance', 'Memantau ringkasan usaha, riwayat transaksi, laporan keuangan, dan jadwal operasional.', 'Monitors business overview, transactions, financial reports, and operations.', '{"view":true,"create":true,"update":true,"archive":false,"approve":false,"export":true,"financial_access":true,"shift_management":true,"staff_management":false}'::jsonb),
    ('cashier', 'Kasir', 'Cashier', 'Mencatat transaksi kasir, melihat riwayat transaksi, dan melihat katalog menu/stok.', 'Records POS transactions, views history, and inspects menu/stock.', '{"view":true,"create":true,"update":false,"archive":false,"approve":false,"export":false,"financial_access":false,"shift_management":true,"staff_management":false}'::jsonb),
    ('kitchen', 'Kitchen / Production', 'Kitchen / Production', 'Melihat menu, stok bahan dapur, jadwal staf, dan mencatat produksi.', 'Views menu, kitchen stock, staff shifts, and updates production stock.', '{"view":true,"create":false,"update":true,"archive":false,"approve":false,"export":false,"financial_access":false,"shift_management":false,"staff_management":false}'::jsonb),
    ('logistics', 'Inventory / Logistics', 'Inventory / Logistics', 'Mengelola stok gudang, supplier, dan penerimaan barang.', 'Manages inventory stock, suppliers, and goods receipts.', '{"view":true,"create":true,"update":true,"archive":false,"approve":false,"export":false,"financial_access":false,"shift_management":false,"staff_management":false}'::jsonb)
  on conflict (id) do nothing;

  -- Pastikan baris konfigurasi tunggal public.store_settings (id = 1) tersedia
  insert into public.store_settings (id)
  values (1)
  on conflict (id) do nothing;

  -- Backfill snapshot nominal historis transaksi lama agar tidak terpengaruh perubahan tarif pajak baru
  update public.transactions
  set subtotal_amount = amount,
      total_amount = amount
  where coalesce(total_amount, 0) = 0
    and amount > 0;

  select exists (select 1 from public.profiles where role_id = 'owner') into v_has_owner;

  insert into public.profiles (id, staff_id, full_name, email, role_id, status, is_active, last_login_at)
  select
    u.id,
    sm.id,
    coalesce(
      nullif(trim(sm.name), ''),
      nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
      nullif(
        initcap(
          trim(
            regexp_replace(
              split_part(coalesce(u.email, ''), '@', 1),
              '[._-]+',
              ' ',
              'g'
            )
          )
        ),
        ''
      ),
      'Pengguna'
    ),
    u.email,
    case
      when sm.permission_role is not null and exists (select 1 from public.roles r where r.id = sm.permission_role)
        then sm.permission_role
      when lower(coalesce(u.email, '')) like 'admin@%'
        then 'owner'
      when (not v_has_owner) and u.id = (select id from auth.users order by created_at asc limit 1)
        then 'owner'
      when exists (
        select 1 from public.roles r
        where r.id = lower(coalesce(u.raw_user_meta_data ->> 'role_id', u.raw_user_meta_data ->> 'role', ''))
      )
        then lower(coalesce(u.raw_user_meta_data ->> 'role_id', u.raw_user_meta_data ->> 'role'))
      else 'cashier'
    end,
    case when coalesce(sm.status, 'active') = 'inactive' then 'inactive' else 'active' end,
    coalesce(sm.status <> 'inactive', true),
    u.last_sign_in_at
  from auth.users u
  left join public.staff_members sm
    on lower(sm.email) = lower(u.email)
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        staff_id = coalesce(public.profiles.staff_id, excluded.staff_id),
        full_name = case
          when nullif(trim(public.profiles.full_name), '') is null then excluded.full_name
          else public.profiles.full_name
        end,
        status = coalesce(public.profiles.status, excluded.status, 'active'),
        is_active = coalesce(public.profiles.is_active, excluded.is_active, true),
        last_login_at = coalesce(public.profiles.last_login_at, excluded.last_login_at),
        role_id = case
          when lower(coalesce(public.profiles.email, '')) like 'admin@%' then 'owner'
          else public.profiles.role_id
        end;

  -- Tautkan staf yang sudah ada dengan profil berdasarkan email agar tidak terjadi duplikat
  with matched_links as (
    select distinct on (p.id)
      sm.id as staff_id,
      p.id as profile_id
    from public.profiles p
    join public.staff_members sm
      on (sm.auth_user_id is not null and sm.auth_user_id = p.id)
      or (sm.email is not null and p.email is not null and lower(sm.email) = lower(p.email))
      or p.staff_id = sm.id
    order by p.id, case when p.staff_id = sm.id then 0 when sm.auth_user_id = p.id then 1 else 2 end, sm.created_at asc
  )
  update public.staff_members sm
  set profile_id = ml.profile_id,
      auth_user_id = ml.profile_id
  from matched_links ml
  where sm.id = ml.staff_id
    and (sm.profile_id is distinct from ml.profile_id or sm.auth_user_id is distinct from ml.profile_id);

  -- Pastikan setiap baris di public.profiles memiliki data staf 1-ke-1 di public.staff_members
  perform set_config('app.syncing_staff_profile', '1', true);
  perform public.sync_profile_row_to_staff_internal(p.id)
  from public.profiles p
  order by p.created_at asc;
  perform set_config('app.syncing_staff_profile', '0', true);
end;
$$;
