-- ============================================================================
-- PumpkinutFood Finance - Skema Database PostgreSQL Single-Store (2 Role)
-- Jalankan file ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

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
  if tg_table_name in ('menu_items', 'inventory_items') then
    if public.is_placeholder_document_code(new.id) then
      v_code := public.next_document_number(v_prefix, 'ALL', 4);
      new.id := v_code;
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
  v_candidate text;
begin
  v_prefix := case
    when lower(coalesce(new.type, 'income')) = 'expense' then 'EXP'
    else 'INV'
  end;
  v_period := to_char((coalesce(new.transaction_date, now()) at time zone 'Asia/Jakarta')::date, 'YYYYMMDD');
  v_candidate := upper(trim(coalesce(nullif(new.invoice_number, ''), nullif(new.transaction_code, ''), new.id, '')));

  if coalesce(new.is_historical_import, false)
     or v_candidate ~ '^TRX[0-9]+$' then
    v_code := v_candidate;
    if public.is_placeholder_document_code(new.id) then
      new.id := v_code;
    end if;
  elsif public.is_placeholder_document_code(new.id)
     or upper(trim(coalesce(new.id, ''))) like 'TRX-%' then
    v_code := public.next_document_number(v_prefix, v_period, 4);
    new.id := v_code;
  else
    v_code := trim(new.id);
  end if;

  new.receipt_number := coalesce(nullif(trim(new.receipt_number), ''), v_code);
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
  category text not null default 'traditional_snacks',
  operational_status text not null default 'open',
  timezone text not null default 'Asia/Jakarta',
  drawers jsonb not null default '["Laci #01", "Laci #02"]'::jsonb,
  daily_revenue_target bigint not null default 8000000,
  net_margin_target numeric(5,2) not null default 32.00,
  book_closing_day integer not null default 28 check (book_closing_day between 1 and 28),
  low_stock_threshold integer not null default 10,
  shu_config jsonb not null default '{"reservePct":30,"distributionPct":70}'::jsonb,
  profile jsonb not null default '{}'::jsonb,
  operating_hours jsonb not null default '{}'::jsonb,
  pos jsonb not null default '{}'::jsonb,
  receipt jsonb not null default '{}'::jsonb,
  bookkeeping jsonb not null default '{}'::jsonb,
  hardware jsonb not null default '{}'::jsonb,
  notifications jsonb not null default '{}'::jsonb,
  owner jsonb not null default '{}'::jsonb,
  system_prefs jsonb not null default '{}'::jsonb,
  discount_enabled boolean not null default true,
  discount_default_type text not null default 'fixed' check (discount_default_type in ('fixed', 'percent')),
  allow_cashier_manual_discount boolean not null default true,
  cashier_max_discount_percent numeric not null default 20 check (cashier_max_discount_percent >= 0 and cashier_max_discount_percent <= 100),
  cashier_max_discount_amount numeric not null default 50000 check (cashier_max_discount_amount >= 0),
  discount_presets jsonb not null default '[{"id":"disc-5pct","label":"Promo 5%","type":"percent","value":5},{"id":"disc-10pct","label":"Diskon 10%","type":"percent","value":10},{"id":"disc-2k","label":"Potongan Rp2.000","type":"fixed","value":2000},{"id":"disc-5k","label":"Potongan Rp5.000","type":"fixed","value":5000}]'::jsonb,
  tax_enabled boolean not null default false,
  tax_rate numeric(5,2) not null default 11.00 check (tax_rate >= 0 and tax_rate <= 100),
  qris_image_url text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.store_settings
  add column if not exists discount_enabled boolean not null default true,
  add column if not exists discount_default_type text not null default 'fixed',
  add column if not exists allow_cashier_manual_discount boolean not null default true,
  add column if not exists cashier_max_discount_percent numeric not null default 20,
  add column if not exists cashier_max_discount_amount numeric not null default 50000,
  add column if not exists discount_presets jsonb not null default '[{"id":"disc-5pct","label":"Promo 5%","type":"percent","value":5},{"id":"disc-10pct","label":"Diskon 10%","type":"percent","value":10},{"id":"disc-2k","label":"Potongan Rp2.000","type":"fixed","value":2000},{"id":"disc-5k","label":"Potongan Rp5.000","type":"fixed","value":5000}]'::jsonb,
  add column if not exists tax_enabled boolean not null default false,
  add column if not exists tax_rate numeric(5,2) not null default 11.00,
  add column if not exists qris_image_url text;

alter table public.store_settings
  drop constraint if exists store_settings_discount_default_type_check,
  add constraint store_settings_discount_default_type_check
    check (discount_default_type in ('fixed', 'percent'));

alter table public.store_settings
  drop constraint if exists store_settings_cashier_max_discount_percent_check,
  add constraint store_settings_cashier_max_discount_percent_check
    check (cashier_max_discount_percent >= 0 and cashier_max_discount_percent <= 100);

alter table public.store_settings
  drop constraint if exists store_settings_cashier_max_discount_amount_check,
  add constraint store_settings_cashier_max_discount_amount_check
    check (cashier_max_discount_amount >= 0);

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. ROLES (2 PERAN: OWNER & KASIR) & PROFILES (AUTH.USERS)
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

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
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

alter table public.profiles
  add column if not exists email_confirmed_at timestamptz;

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
    if pg_trigger_depth() <= 1 then
      new.email_confirmed_at := old.email_confirmed_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_privileged on public.profiles;
create trigger trg_profiles_protect_privileged
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

-- Trigger sinkronisasi otomatis saat user baru dibuat di Supabase Auth (Single-Store, 2 Role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested_role text;
  v_normalized_requested_role text;
  v_created_via text;
  v_role_id text := 'cashier';
  v_has_owner boolean := false;
  v_full_name text;
  v_email text;
  v_now timestamptz := now();
begin
  -- Pastikan konfigurasi toko tunggal & 2 role RBAC selalu tersedia tanpa pernah menggagalkan signup
  begin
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
  exception
    when others then
      raise warning '[handle_new_user] Gagal memastikan store_settings: %', sqlerrm;
  end;

  begin
    insert into public.roles (id, label_id, label_en, desc_id, desc_en, capabilities)
    values
      (
        'owner',
        'Owner',
        'Owner',
        'Akses penuh seluruh operasional toko, laporan keuangan, pengaturan toko, dan hak akses.',
        'Full access across store operations, financial reports, store settings, and access control.',
        '{"view":true,"create":true,"update":true,"archive":true,"export":true,"financial_access":true,"staff_management":true}'::jsonb
      ),
      (
        'cashier',
        'Kasir',
        'Cashier',
        'Mencatat transaksi kasir, melihat riwayat transaksi, dan melihat menu/stok bahan.',
        'Records POS transactions, views history, and inspects menu & inventory.',
        '{"view":true,"create":true,"update":false,"archive":false,"export":false,"financial_access":false,"staff_management":false}'::jsonb
      )
    on conflict (id) do nothing;
  exception
    when others then
      raise warning '[handle_new_user] Gagal memastikan public.roles: %', sqlerrm;
  end;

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
  v_normalized_requested_role := case
    when v_requested_role in ('owner', 'pemilik', 'pemilik toko') then 'owner'
    when v_requested_role like 'kasir%' or v_requested_role like 'cashier%' then 'cashier'
    else 'cashier'
  end;
  v_created_via := lower(coalesce(new.raw_app_meta_data ->> 'created_via', ''));

  -- Keamanan Role: pendaftaran mandiri (/register) tidak boleh menyuntikkan role 'owner'
  -- secara bebas dari client metadata. Hanya akun Owner pertama toko (bootstrap) atau akun
  -- yang dibuat oleh Owner melalui RPC/Edge Function yang dapat diberi role 'owner'.
  if (not v_has_owner)
     or (v_created_via in ('admin_manage_users', 'owner_create_user') and v_normalized_requested_role = 'owner') then
    v_role_id := 'owner';
  else
    v_role_id := 'cashier';
  end if;

  v_email := nullif(lower(trim(coalesce(new.email, ''))), '');

  v_full_name := coalesce(
    nullif(regexp_replace(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '\s+', ' ', 'g'), ''),
    nullif(regexp_replace(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), '\s+', ' ', 'g'), ''),
    nullif(
      initcap(
        trim(
          regexp_replace(
            split_part(coalesce(v_email, ''), '@', 1),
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

  begin
    -- Bersihkan profil yatim (orphan) yang email-nya bentrok namun id-nya sudah tidak ada di auth.users
    if v_email is not null then
      delete from public.profiles p
       where lower(trim(coalesce(p.email, ''))) = v_email
         and p.id <> new.id
         and not exists (
           select 1 from auth.users u where u.id = p.id
         );
    end if;

    insert into public.profiles (
      id,
      full_name,
      email,
      role_id,
      status,
      is_active,
      custom_permissions,
      email_confirmed_at,
      created_at,
      updated_at
    )
    values (
      new.id,
      v_full_name,
      v_email,
      v_role_id,
      'active',
      true,
      '{}'::jsonb,
      new.email_confirmed_at,
      v_now,
      v_now
    )
    on conflict (id) do update
      set email = coalesce(excluded.email, public.profiles.email),
          full_name = case
            when nullif(trim(public.profiles.full_name), '') is null then excluded.full_name
            else public.profiles.full_name
          end,
          status = coalesce(public.profiles.status, 'active'),
          is_active = coalesce(public.profiles.is_active, true),
          email_confirmed_at = coalesce(public.profiles.email_confirmed_at, excluded.email_confirmed_at),
          updated_at = v_now;
  exception
    when unique_violation then
      -- Jika terjadi bentrok unik email dengan user aktif lain, tetap buat profil tanpa memblokir signup
      insert into public.profiles (
        id,
        full_name,
        email,
        role_id,
        status,
        is_active,
        custom_permissions,
        email_confirmed_at,
        created_at,
        updated_at
      )
      values (
        new.id,
        v_full_name,
        null,
        v_role_id,
        'active',
        true,
        '{}'::jsonb,
        new.email_confirmed_at,
        v_now,
        v_now
      )
      on conflict (id) do nothing;
    when others then
      raise warning '[handle_new_user] Gagal menyinkronkan profil untuk user %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_auth_user_email_confirmed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is distinct from old.email_confirmed_at then
    update public.profiles
       set email_confirmed_at = new.email_confirmed_at,
           updated_at = now()
     where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.sync_auth_user_email_confirmed();

create or replace function public.get_access_control_user_statuses()
returns table (
  id uuid,
  email_confirmed_at timestamptz,
  is_verified boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_is_owner boolean := false;
begin
  if v_caller_uid is null then
    raise exception 'Sesi pengguna tidak valid.' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = v_caller_uid
      and p.role_id = 'owner'
      and p.is_active = true
      and coalesce(p.status, 'active') = 'active'
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Hanya akun Owner yang dapat melihat status verifikasi pengguna.' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    u.email_confirmed_at,
    (u.email_confirmed_at is not null) as is_verified
  from auth.users u;
end;
$$;

revoke all on function public.get_access_control_user_statuses() from public;
grant execute on function public.get_access_control_user_statuses() to authenticated;

create or replace function public.owner_activate_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_target_email text;
  v_confirmed_at timestamptz;
  v_full_name text;
  v_now timestamptz := now();
begin
  if v_caller_uid is null then
    raise exception 'Sesi pengguna tidak valid.' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = v_caller_uid
      and p.role_id = 'owner'
      and p.is_active = true
      and coalesce(p.status, 'active') = 'active'
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Hanya akun Owner yang diizinkan mengaktifkan akun pengguna.' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'ID pengguna wajib diisi.' using errcode = '22023';
  end if;

  select
    u.email,
    coalesce(u.email_confirmed_at, v_now),
    coalesce(
      nullif(regexp_replace(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '\s+', ' ', 'g'), ''),
      nullif(initcap(trim(regexp_replace(split_part(lower(trim(coalesce(u.email, ''))), '@', 1), '[._-]+', ' ', 'g'))), ''),
      'Pengguna'
    )
  into v_target_email, v_confirmed_at, v_full_name
  from auth.users u
  where u.id = p_user_id;

  if v_confirmed_at is null then
    raise exception 'Akun pengguna tidak ditemukan.' using errcode = 'P0002';
  end if;

  update auth.users
     set email_confirmed_at = coalesce(email_confirmed_at, v_confirmed_at),
         updated_at = v_now
   where id = p_user_id;

  insert into public.profiles (
    id,
    full_name,
    email,
    role_id,
    status,
    is_active,
    email_confirmed_at,
    updated_at
  )
  values (
    p_user_id,
    v_full_name,
    nullif(lower(trim(coalesce(v_target_email, ''))), ''),
    'cashier',
    'active',
    true,
    v_confirmed_at,
    v_now
  )
  on conflict (id) do update
    set status = 'active',
        is_active = true,
        email_confirmed_at = coalesce(public.profiles.email_confirmed_at, v_confirmed_at),
        updated_at = v_now;

  return jsonb_build_object(
    'ok', true,
    'user_id', p_user_id,
    'email', v_target_email,
    'email_confirmed_at', v_confirmed_at,
    'status', 'active',
    'is_active', true
  );
end;
$$;

revoke all on function public.owner_activate_user(uuid) from public;
grant execute on function public.owner_activate_user(uuid) to authenticated;

create or replace function public.approve_user_by_owner(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  return public.owner_activate_user(p_user_id);
end;
$$;

revoke all on function public.approve_user_by_owner(uuid) from public;
grant execute on function public.approve_user_by_owner(uuid) to authenticated;

create or replace function public.owner_reset_user_password(
  p_user_id uuid,
  p_new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_target_email text;
  v_confirmed_at timestamptz;
  v_full_name text;
  v_now timestamptz := now();
begin
  if v_caller_uid is null then
    raise exception 'Sesi pengguna tidak valid.' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = v_caller_uid
      and p.role_id = 'owner'
      and p.is_active = true
      and coalesce(p.status, 'active') = 'active'
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Hanya akun Owner yang diizinkan mengatur ulang kata sandi pengguna.' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'ID pengguna wajib diisi.' using errcode = '22023';
  end if;

  if char_length(coalesce(p_new_password, '')) < 6 then
    raise exception 'Kata sandi baru minimal 6 karakter.' using errcode = '22023';
  end if;

  select
    u.email,
    coalesce(u.email_confirmed_at, v_now),
    coalesce(
      nullif(regexp_replace(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '\s+', ' ', 'g'), ''),
      nullif(initcap(trim(regexp_replace(split_part(lower(trim(coalesce(u.email, ''))), '@', 1), '[._-]+', ' ', 'g'))), ''),
      'Pengguna'
    )
  into v_target_email, v_confirmed_at, v_full_name
  from auth.users u
  where u.id = p_user_id;

  if v_confirmed_at is null then
    raise exception 'Akun pengguna tidak ditemukan.' using errcode = 'P0002';
  end if;

  update auth.users
     set encrypted_password = crypt(p_new_password, gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, v_confirmed_at),
         updated_at = v_now
   where id = p_user_id;

  insert into public.profiles (
    id,
    full_name,
    email,
    role_id,
    status,
    is_active,
    email_confirmed_at,
    updated_at
  )
  values (
    p_user_id,
    v_full_name,
    nullif(lower(trim(coalesce(v_target_email, ''))), ''),
    'cashier',
    'active',
    true,
    v_confirmed_at,
    v_now
  )
  on conflict (id) do update
    set status = 'active',
        is_active = true,
        email_confirmed_at = coalesce(public.profiles.email_confirmed_at, v_confirmed_at),
        updated_at = v_now;

  return jsonb_build_object(
    'ok', true,
    'user_id', p_user_id,
    'email', v_target_email,
    'email_confirmed_at', v_confirmed_at,
    'updated_at', v_now
  );
end;
$$;

revoke all on function public.owner_reset_user_password(uuid, text) from public;
grant execute on function public.owner_reset_user_password(uuid, text) to authenticated;

create or replace function public.owner_create_user(
  p_email text,
  p_password text,
  p_full_name text,
  p_role_id text default 'cashier',
  p_status text default 'active',
  p_custom_permissions jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_email text;
  v_full_name text;
  v_role_id text;
  v_status text;
  v_is_active boolean;
  v_user_id uuid := gen_random_uuid();
  v_now timestamptz := now();
  v_instance_id uuid := '00000000-0000-0000-0000-000000000000'::uuid;
begin
  if v_caller_uid is null then
    raise exception 'Sesi pengguna tidak valid.' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = v_caller_uid
      and p.role_id = 'owner'
      and p.is_active = true
      and coalesce(p.status, 'active') = 'active'
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'Hanya akun Owner yang diizinkan membuat akun pengguna baru.' using errcode = '42501';
  end if;

  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' or position('@' in v_email) <= 1 then
    raise exception 'Format email tidak valid.' using errcode = '22023';
  end if;

  if char_length(coalesce(p_password, '')) < 6 then
    raise exception 'Kata sandi minimal 6 karakter.' using errcode = '22023';
  end if;

  v_full_name := coalesce(
    nullif(regexp_replace(trim(coalesce(p_full_name, '')), '\s+', ' ', 'g'), ''),
    'Pengguna'
  );
  v_role_id := case when lower(trim(coalesce(p_role_id, 'cashier'))) = 'owner' then 'owner' else 'cashier' end;
  v_status := case when lower(trim(coalesce(p_status, 'active'))) = 'inactive' then 'inactive' else 'active' end;
  v_is_active := (v_status <> 'inactive');

  if exists (
    select 1 from auth.users u where lower(trim(coalesce(u.email, ''))) = v_email
  ) then
    raise exception 'Email ini sudah terdaftar.' using errcode = '23505';
  end if;

  select coalesce(
    (select u.instance_id from auth.users u where u.instance_id is not null limit 1),
    '00000000-0000-0000-0000-000000000000'::uuid
  ) into v_instance_id;

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values (
    v_instance_id,
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    v_now,
    '',
    '',
    '',
    '',
    jsonb_build_object(
      'provider', 'email',
      'providers', jsonb_build_array('email'),
      'created_via', 'owner_create_user'
    ),
    jsonb_build_object(
      'full_name', v_full_name,
      'role_id', v_role_id
    ),
    v_now,
    v_now
  );

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  values (
    gen_random_uuid(),
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    v_user_id::text,
    v_now,
    v_now,
    v_now
  )
  on conflict do nothing;

  insert into public.profiles (
    id,
    full_name,
    email,
    role_id,
    status,
    is_active,
    custom_permissions,
    email_confirmed_at,
    updated_at
  )
  values (
    v_user_id,
    v_full_name,
    v_email,
    v_role_id,
    v_status,
    v_is_active,
    coalesce(p_custom_permissions, '{}'::jsonb),
    v_now,
    v_now
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        role_id = excluded.role_id,
        status = excluded.status,
        is_active = excluded.is_active,
        custom_permissions = excluded.custom_permissions,
        email_confirmed_at = coalesce(public.profiles.email_confirmed_at, v_now),
        updated_at = v_now;

  return jsonb_build_object(
    'ok', true,
    'user_id', v_user_id,
    'email', v_email,
    'full_name', v_full_name,
    'role_id', v_role_id,
    'status', v_status,
    'is_active', v_is_active,
    'email_confirmed_at', v_now
  );
end;
$$;

revoke all on function public.owner_create_user(text, text, text, text, text, jsonb) from public;
grant execute on function public.owner_create_user(text, text, text, text, text, jsonb) to authenticated;

drop function if exists public.handle_new_auth_user();

-- ============================================================================
-- 4. MENU ITEMS, INVENTARIS, RESEP & MUTASI STOK
-- ============================================================================
create table if not exists public.menu_items (
  id text primary key,
  name text not null,
  type text not null default 'menu',
  category text,
  category_id text not null,
  description text,
  selling_price bigint not null default 0 check (selling_price >= 0),
  hpp bigint not null default 0 check (hpp >= 0),
  previous_hpp bigint not null default 0,
  sales_type text not null default 'ready',
  stock integer not null default 0 check (stock >= 0),
  stock_qty integer check (stock_qty is null or stock_qty >= 0),
  min_stock integer not null default 10 check (min_stock >= 0),
  unit text not null default 'pcs',
  track_stock boolean not null default true,
  is_active boolean not null default true,
  is_new_this_month boolean not null default false,
  monthly_sold integer not null default 0,
  catalog_order integer not null default 999,
  image_url text,
  recipe_id text,
  history jsonb not null default '[]'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.menu_items
  drop constraint if exists menu_items_category_check,
  drop constraint if exists menu_items_category_id_check,
  drop column if exists icon,
  drop column if exists catalog_icon,
  drop column if exists icon_key,
  add column if not exists category text,
  add column if not exists buy_price numeric not null default 0,
  add column if not exists hpp bigint not null default 0,
  add column if not exists stock integer not null default 0,
  add column if not exists stock_qty integer,
  add column if not exists min_stock integer not null default 10,
  add column if not exists unit text not null default 'pcs',
  add column if not exists track_stock boolean not null default true,
  add column if not exists image_url text;

-- Sinkronkan data buy_price yang sudah ada dari hpp secara idempoten (tanpa kehilangan data)
update public.menu_items
set buy_price = coalesce(hpp, 0)
where coalesce(buy_price, 0) = 0
  and coalesce(hpp, 0) > 0;

update public.menu_items
set hpp = round(coalesce(buy_price, 0))::bigint
where coalesce(hpp, 0) = 0
  and coalesce(buy_price, 0) > 0;

create or replace function public.sync_menu_item_stock_fields()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.stock := greatest(0, coalesce(new.stock, new.stock_qty, 0));
    new.stock_qty := new.stock;
    new.buy_price := greatest(0, coalesce(nullif(new.buy_price, 0), new.hpp, 0));
    new.hpp := round(new.buy_price)::bigint;
  else
    if new.stock is distinct from old.stock then
      new.stock := greatest(0, coalesce(new.stock, 0));
      new.stock_qty := new.stock;
    elsif new.stock_qty is distinct from old.stock_qty and new.stock_qty is not null then
      new.stock := greatest(0, new.stock_qty);
    else
      new.stock := greatest(0, coalesce(new.stock, new.stock_qty, 0));
      new.stock_qty := new.stock;
    end if;

    if new.buy_price is distinct from old.buy_price then
      new.buy_price := greatest(0, coalesce(new.buy_price, 0));
      new.hpp := round(new.buy_price)::bigint;
    elsif new.hpp is distinct from old.hpp then
      new.hpp := greatest(0, coalesce(new.hpp, 0));
      new.buy_price := new.hpp;
    else
      new.buy_price := greatest(0, coalesce(nullif(new.buy_price, 0), new.hpp, 0));
      new.hpp := round(new.buy_price)::bigint;
    end if;
  end if;

  new.min_stock := greatest(0, coalesce(new.min_stock, 10));
  new.unit := coalesce(nullif(trim(new.unit), ''), 'pcs');
  new.track_stock := coalesce(new.track_stock, true);
  return new;
end;
$$;

drop trigger if exists trg_menu_items_sync_stock on public.menu_items;
create trigger trg_menu_items_sync_stock
  before insert or update on public.menu_items
  for each row execute function public.sync_menu_item_stock_fields();

create index if not exists idx_menu_items_active on public.menu_items(is_active);
create unique index if not exists idx_menu_items_name_unique on public.menu_items(name);
create index if not exists idx_menu_items_name_lower on public.menu_items (lower(trim(name)));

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
  name text not null,
  type text not null default 'raw_material' check (type in ('raw_material', 'packaging')),
  category_id text not null,
  quantity numeric(14,4) not null default 0 check (quantity >= 0),
  unit text not null,
  min_stock numeric(14,4) not null default 0,
  max_stock numeric(14,4) not null default 0,
  cost_per_unit bigint not null default 0 check (cost_per_unit >= 0),
  pack_mass_grams numeric(12,2),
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
  inventory_item_id text references public.inventory_items(id) on delete cascade,
  menu_item_id text references public.menu_items(id) on delete cascade,
  item_type text not null default 'ingredient',
  item_id text,
  item_name text not null,
  type text not null,
  quantity numeric(14,4) not null,
  change_qty numeric(14,4) not null default 0,
  unit text not null,
  stock_before numeric(14,4) not null,
  stock_after numeric(14,4) not null,
  reason text,
  reference_id text,
  created_by text,
  created_at timestamptz not null default now()
);

alter table public.stock_movements
  alter column inventory_item_id drop not null,
  add column if not exists menu_item_id text references public.menu_items(id) on delete cascade,
  add column if not exists item_type text not null default 'ingredient',
  add column if not exists item_id text,
  add column if not exists change_qty numeric(14,4) not null default 0;

create index if not exists idx_stock_movements_item_date on public.stock_movements(inventory_item_id, created_at desc);
create index if not exists idx_stock_movements_menu_date on public.stock_movements(menu_item_id, created_at desc);
create index if not exists idx_stock_movements_created_desc on public.stock_movements(created_at desc);

-- RPC Atomik penyesuaian stok produk jadi (menu_items) & logging stock_movements (aman untuk Owner & Kasir POS)
create or replace function public.adjust_menu_stock(
  p_menu_item_id text,
  p_change_qty integer default 0,
  p_reason text default null,
  p_reference_id text default null,
  p_movement_type text default null,
  p_actor text default null,
  p_is_opname boolean default false,
  p_new_stock integer default null,
  p_sold_delta integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.menu_items%rowtype;
  v_updated public.menu_items%rowtype;
  v_mov public.stock_movements%rowtype;
  v_before integer := 0;
  v_after integer := 0;
  v_delta integer := 0;
  v_mov_type text;
  v_mov_id text;
  v_actor text;
begin
  if auth.uid() is not null and not private.is_active_store_member() then
    raise exception 'Akses ditolak: akun tidak aktif.';
  end if;

  select *
  into v_item
  from public.menu_items
  where id = p_menu_item_id
  for update;

  if not found then
    raise exception 'Produk menu % tidak ditemukan.', coalesce(p_menu_item_id, '-');
  end if;

  v_before := greatest(0, coalesce(v_item.stock, v_item.stock_qty, 0));
  if coalesce(p_is_opname, false) then
    v_after := greatest(0, coalesce(p_new_stock, 0));
  else
    v_after := greatest(0, v_before + coalesce(p_change_qty, 0));
  end if;
  v_delta := v_after - v_before;

  v_actor := coalesce(nullif(trim(p_actor), ''), 'Sistem');
  v_mov_type := coalesce(
    nullif(trim(p_movement_type), ''),
    case
      when coalesce(p_is_opname, false) then 'opname'
      when v_delta >= 0 then 'in'
      else 'out'
    end
  );

  update public.menu_items
  set stock = v_after,
      stock_qty = v_after,
      track_stock = true,
      monthly_sold = greatest(0, coalesce(monthly_sold, 0) + coalesce(p_sold_delta, 0)),
      updated_by = v_actor
  where id = v_item.id
  returning * into v_updated;

  if v_delta <> 0 or coalesce(p_is_opname, false) or coalesce(p_change_qty, 0) <> 0 then
    v_mov_id := 'STK-MNU-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDDHH24MISS') || '-' || substr(md5(random()::text), 1, 5);
    insert into public.stock_movements (
      id,
      inventory_item_id,
      menu_item_id,
      item_type,
      item_id,
      item_name,
      type,
      quantity,
      change_qty,
      unit,
      stock_before,
      stock_after,
      reason,
      reference_id,
      created_by,
      created_at
    )
    values (
      v_mov_id,
      null,
      v_item.id,
      'menu',
      v_item.id,
      v_item.name,
      v_mov_type,
      abs(v_delta),
      v_delta,
      coalesce(nullif(trim(v_item.unit), ''), 'pcs'),
      v_before,
      v_after,
      coalesce(nullif(trim(p_reason), ''), 'Penyesuaian stok produk'),
      nullif(trim(coalesce(p_reference_id, '')), ''),
      v_actor,
      now()
    )
    returning * into v_mov;
  end if;

  return jsonb_build_object(
    'menu_item', to_jsonb(v_updated),
    'movement', case when v_mov.id is not null then to_jsonb(v_mov) else null end,
    'stock_before', v_before,
    'stock_after', v_after,
    'change_qty', v_delta
  );
end;
$$;

revoke execute on function public.adjust_menu_stock(text, integer, text, text, text, text, boolean, integer, integer) from PUBLIC;
grant execute on function public.adjust_menu_stock(text, integer, text, text, text, text, boolean, integer, integer) to authenticated;

-- RPC ringkas SECURITY DEFINER untuk pemotongan stok saat checkout kasir (aman untuk Owner & Kasir tanpa 42501 RLS error)
create or replace function public.deduct_menu_stock(
  p_menu_id text,
  p_qty integer,
  p_ref text default null,
  p_actor text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qty integer := greatest(0, coalesce(p_qty, 0));
  v_reason text := case
    when nullif(trim(coalesce(p_ref, '')), '') is not null then 'Penjualan #' || trim(p_ref)
    else 'Penjualan POS'
  end;
begin
  if v_qty <= 0 then
    return jsonb_build_object('skipped', true);
  end if;

  return public.adjust_menu_stock(
    p_menu_id,
    -v_qty,
    v_reason,
    p_ref,
    'sale_out',
    coalesce(nullif(trim(p_actor), ''), 'Kasir'),
    false,
    null,
    v_qty
  );
end;
$$;

revoke execute on function public.deduct_menu_stock(text, integer, text, text) from PUBLIC;
grant execute on function public.deduct_menu_stock(text, integer, text, text) to authenticated;

-- RPC Atomik penyesuaian stok bahan baku & kemasan (inventory_items)
create or replace function public.adjust_inventory_stock(
  p_inventory_item_id text,
  p_change_qty numeric default 0,
  p_reason text default null,
  p_reference_id text default null,
  p_movement_type text default null,
  p_actor text default null,
  p_is_opname boolean default false,
  p_new_stock numeric default null,
  p_override_cost bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.inventory_items%rowtype;
  v_updated public.inventory_items%rowtype;
  v_mov public.stock_movements%rowtype;
  v_before numeric(14,4) := 0;
  v_after numeric(14,4) := 0;
  v_delta numeric(14,4) := 0;
  v_mov_type text;
  v_mov_id text;
  v_actor text;
begin
  if auth.uid() is not null and not private.is_active_store_member() then
    raise exception 'Akses ditolak: akun tidak aktif.';
  end if;

  select *
  into v_item
  from public.inventory_items
  where id = p_inventory_item_id
  for update;

  if not found then
    raise exception 'Item inventaris % tidak ditemukan.', coalesce(p_inventory_item_id, '-');
  end if;

  v_before := greatest(0, coalesce(v_item.quantity, 0));
  if coalesce(p_is_opname, false) then
    v_after := round(greatest(0, coalesce(p_new_stock, 0)), 4);
  else
    v_after := round(greatest(0, v_before + coalesce(p_change_qty, 0)), 4);
  end if;
  v_delta := round(v_after - v_before, 4);

  v_actor := coalesce(nullif(trim(p_actor), ''), 'Sistem');
  v_mov_type := coalesce(
    nullif(trim(p_movement_type), ''),
    case
      when coalesce(p_is_opname, false) then 'opname'
      when v_delta >= 0 then 'in'
      else 'out'
    end
  );

  update public.inventory_items
  set quantity = v_after,
      cost_per_unit = case
        when p_override_cost is not null and p_override_cost >= 0 then p_override_cost
        else cost_per_unit
      end,
      updated_by = v_actor
  where id = v_item.id
  returning * into v_updated;

  v_mov_id := 'STK-INV-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDDHH24MISS') || '-' || substr(md5(random()::text), 1, 5);
  insert into public.stock_movements (
    id,
    inventory_item_id,
    menu_item_id,
    item_type,
    item_id,
    item_name,
    type,
    quantity,
    change_qty,
    unit,
    stock_before,
    stock_after,
    reason,
    reference_id,
    created_by,
    created_at
  )
  values (
    v_mov_id,
    v_item.id,
    null,
    case when v_item.type = 'packaging' then 'packaging' else 'ingredient' end,
    v_item.id,
    v_item.name,
    v_mov_type,
    abs(v_delta),
    v_delta,
    coalesce(nullif(trim(v_item.unit), ''), 'unit'),
    v_before,
    v_after,
    coalesce(nullif(trim(p_reason), ''), 'Penyesuaian stok inventaris'),
    nullif(trim(coalesce(p_reference_id, '')), ''),
    v_actor,
    now()
  )
  returning * into v_mov;

  return jsonb_build_object(
    'inventory_item', to_jsonb(v_updated),
    'movement', to_jsonb(v_mov),
    'stock_before', v_before,
    'stock_after', v_after,
    'change_qty', v_delta
  );
end;
$$;

revoke execute on function public.adjust_inventory_stock(text, numeric, text, text, text, text, boolean, numeric, bigint) from PUBLIC;
grant execute on function public.adjust_inventory_stock(text, numeric, text, text, text, text, boolean, numeric, bigint) to authenticated;

-- ============================================================================
-- 5. TRANSAKSI KASIR, KATEGORI & LACI KAS HARIAN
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

alter table public.customers
  add column if not exists email text;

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

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_sellers_phone_unique
  on public.sellers ((regexp_replace(trim(phone), '[^0-9]', '', 'g')))
  where nullif(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), '') is not null;

create unique index if not exists sellers_email_unique_idx
  on public.sellers (lower(trim(email)))
  where email is not null and trim(email) <> '';

create index if not exists idx_sellers_active_created
  on public.sellers (is_active, created_at desc);

create index if not exists idx_sellers_name_lower
  on public.sellers (lower(name));

drop trigger if exists trg_sellers_updated_at on public.sellers;
create trigger trg_sellers_updated_at
  before update on public.sellers
  for each row execute function public.set_updated_at();

create table if not exists public.transactions (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  cashier_id text,
  cashier_name text,
  type text not null check (type in ('income', 'expense')),
  category text not null,
  category_badge_id text,
  category_badge_en text,
  menu_item_id text references public.menu_items(id) on delete set null,
  product_name text,
  qty integer check (qty is null or qty >= 0),
  unit_price numeric check (unit_price is null or unit_price >= 0),
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  discount_label text,
  amount numeric not null check (amount >= 0),
  channel text check (channel is null or channel in ('Toko Fisik', 'WhatsApp')),
  sales_channel text,
  payment_method text not null constraint transactions_payment_method_check check (lower(trim(coalesce(payment_method, ''))) in ('qris', 'cash', 'tunai', 'transfer')),
  bank_account text,
  payment_account_id text,
  payment_channel_id text,
  payment_reference text,
  payment_ref text,
  reference_code text,
  payment_status text default 'Lunas',
  settlement_status text,
  payment_destination_label text,
  payment_label text,
  transaction_date timestamptz not null default now(),
  description text not null,
  receipt_number text,
  transaction_code text,
  invoice_number text,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text default 'Pelanggan Umum',
  seller_id uuid references public.sellers(id) on delete set null,
  seller_name text,
  notes text,
  menu_items jsonb not null default '[]'::jsonb,
  status text not null default 'completed' check (status in ('completed', 'draft', 'pending', 'cancelled')),
  void_reason text,
  voided_by text,
  voided_at timestamptz,
  audit_trail jsonb not null default '[]'::jsonb,
  inventory_consumed jsonb,
  is_demo_seed boolean not null default false,
  is_historical_import boolean not null default false,
  updated_by text,
  subtotal numeric not null default 0,
  subtotal_amount numeric not null default 0,
  tax_rate numeric not null default 0,
  tax_amount numeric not null default 0,
  total_amount numeric not null default 0,
  amount_paid numeric not null default 0,
  change_amount numeric not null default 0,
  tahun integer,
  bulan integer,
  periode text,
  nama_hari text,
  is_akhir_pekan boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions
  drop constraint if exists transactions_payment_method_check;

alter table public.transactions
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists menu_item_id text references public.menu_items(id) on delete set null,
  add column if not exists product_name text,
  add column if not exists qty integer,
  add column if not exists unit_price numeric,
  add column if not exists unit_buy_price numeric not null default 0,
  add column if not exists cost_total numeric not null default 0,
  add column if not exists profit numeric not null default 0,
  add column if not exists discount_amount numeric not null default 0,
  add column if not exists discount_label text,
  add column if not exists channel text,
  add column if not exists sales_channel text,
  add column if not exists bank_account text,
  add column if not exists payment_ref text,
  add column if not exists reference_code text,
  add column if not exists transaction_code text,
  add column if not exists invoice_number text,
  add column if not exists customer_id uuid references public.customers(id) on delete set null,
  add column if not exists subtotal numeric not null default 0,
  add column if not exists subtotal_amount numeric not null default 0,
  add column if not exists tax_rate numeric not null default 0,
  add column if not exists tax_amount numeric not null default 0,
  add column if not exists total_amount numeric not null default 0,
  add column if not exists amount_paid numeric not null default 0,
  add column if not exists change_amount numeric not null default 0,
  add column if not exists is_historical_import boolean not null default false,
  add column if not exists tahun integer,
  add column if not exists bulan integer,
  add column if not exists periode text,
  add column if not exists nama_hari text,
  add column if not exists is_akhir_pekan boolean;

update public.transactions
set payment_method = case
  when lower(trim(coalesce(payment_method, ''))) = 'qris' then 'QRIS'
  when lower(trim(coalesce(payment_method, ''))) in ('cash', 'tunai', 'tunai (laci kasir)') then 'Tunai'
  else 'Transfer'
end
where lower(trim(coalesce(payment_method, ''))) not in ('qris', 'cash', 'tunai', 'tunai (laci kasir)', 'transfer', 'transfer bank', 'non_cash', 'debit', 'e-wallet');

alter table public.transactions
  alter column payment_status set default 'Lunas',
  add constraint transactions_payment_method_check
    check (lower(trim(coalesce(payment_method, ''))) in ('qris', 'cash', 'tunai', 'tunai (laci kasir)', 'transfer', 'transfer bank', 'non_cash', 'debit', 'e-wallet'));

alter table public.transactions
  drop constraint if exists transactions_channel_check,
  add constraint transactions_channel_check
    check (channel is null or channel in ('Toko Fisik', 'WhatsApp', 'Online', 'GrabFood', 'GoFood', 'ShopeeFood', 'Kasir POS', 'Lainnya'));

-- Backfill idempoten unit_buy_price, cost_total, dan profit untuk transaksi penjualan historis
with matched_sales as (
  select
    t.id as trx_id,
    greatest(coalesce(t.qty, 1), 1)::numeric as eff_qty,
    coalesce(nullif(t.total_amount, 0), t.amount, 0)::numeric as gross_rev,
    coalesce(t.tax_amount, 0)::numeric as tax_amt,
    coalesce(
      nullif((
        select sum(
          greatest(coalesce((elem->>'quantity')::numeric, (elem->>'qty')::numeric, 1), 1)
          * coalesce(
              nullif((elem->>'buyPrice')::numeric, 0),
              nullif((elem->>'costPrice')::numeric, 0),
              nullif((elem->>'hpp')::numeric, 0),
              nullif(mi2.buy_price, 0),
              mi2.hpp,
              0
            )
        )
        from jsonb_array_elements(coalesce(t.menu_items, '[]'::jsonb)) as elem
        left join public.menu_items mi2
          on mi2.id = coalesce(elem->>'productId', elem->>'product_id')
          or lower(trim(mi2.name)) = lower(trim(coalesce(elem->>'productName', elem->>'product_name', elem->>'name', '')))
      ), 0),
      coalesce(nullif(m.buy_price, 0), m.hpp, 0)::numeric * greatest(coalesce(t.qty, 1), 1)::numeric
    ) as calc_cost_total
  from public.transactions t
  left join lateral (
    select mi.buy_price, mi.hpp
    from public.menu_items mi
    where (t.menu_item_id is not null and mi.id = t.menu_item_id)
       or (
         nullif(trim(coalesce(t.product_name, '')), '') is not null
         and lower(trim(mi.name)) = lower(trim(t.product_name))
       )
       or (
         nullif(trim(coalesce(t.category, '')), '') is not null
         and (
           lower(trim(mi.category)) = lower(trim(t.category))
           or lower(trim(t.category)) = 'penjualan ' || lower(trim(mi.name))
         )
       )
       or (
         nullif(trim(coalesce(t.description, '')), '') is not null
         and lower(t.description) like '%' || lower(trim(mi.name)) || '%'
       )
    order by
      case
        when t.menu_item_id is not null and mi.id = t.menu_item_id then 1
        when nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)) then 2
        when nullif(trim(coalesce(t.category, '')), '') is not null and lower(trim(mi.category)) = lower(trim(t.category)) then 3
        else 4
      end asc,
      length(mi.name) desc
    limit 1
  ) m on true
  where t.type = 'income'
    and coalesce(t.cost_total, 0) = 0
)
update public.transactions t
set
  unit_buy_price = case
    when ms.eff_qty > 0 then round(ms.calc_cost_total / ms.eff_qty)
    else 0
  end,
  cost_total = round(ms.calc_cost_total),
  profit = round(greatest(0, ms.gross_rev - ms.tax_amt) - ms.calc_cost_total)
from matched_sales ms
where t.id = ms.trx_id
  and ms.calc_cost_total > 0;

create index if not exists idx_transactions_date on public.transactions(transaction_date desc);
create index if not exists idx_transactions_date_type on public.transactions(transaction_date, type);
create index if not exists idx_transactions_user_id on public.transactions(user_id);
create index if not exists idx_transactions_type_status on public.transactions(type, status);
create index if not exists idx_transactions_periode on public.transactions(periode);
create index if not exists idx_transactions_tahun_bulan on public.transactions(tahun, bulan);
create index if not exists idx_transactions_menu_item_id on public.transactions(menu_item_id);
create index if not exists idx_transactions_customer_id on public.transactions(customer_id);
create index if not exists idx_transactions_customer_status_date
  on public.transactions (customer_id, status, transaction_date desc)
  where customer_id is not null;
create index if not exists idx_transactions_seller_id on public.transactions(seller_id);
create index if not exists idx_transactions_seller_status_date
  on public.transactions (seller_id, status, transaction_date desc)
  where seller_id is not null;
create index if not exists idx_transactions_receipt_number on public.transactions(receipt_number);
drop index if exists public.idx_transactions_transaction_code_unique;
create unique index idx_transactions_transaction_code_unique
  on public.transactions(transaction_code);
drop index if exists public.idx_transactions_invoice_number_unique;
create unique index idx_transactions_invoice_number_unique
  on public.transactions(invoice_number);

-- Detail item transaksi (POS multi-item) + snapshot harga modal (cost_price / HPP saat transaksi)
create table if not exists public.transaction_items (
  id text primary key,
  transaction_id text not null references public.transactions(id) on delete cascade,
  menu_item_id text references public.menu_items(id) on delete set null,
  product_name text not null,
  qty integer not null default 1 check (qty > 0),
  unit_price numeric not null default 0 check (unit_price >= 0),
  cost_price numeric not null default 0 check (cost_price >= 0),
  line_subtotal numeric not null default 0 check (line_subtotal >= 0),
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  item_note text,
  created_at timestamptz not null default now()
);

alter table public.transaction_items
  add column if not exists cost_price numeric not null default 0,
  add column if not exists item_note text;

create index if not exists idx_transaction_items_tx_id
  on public.transaction_items(transaction_id);
create index if not exists idx_transaction_items_menu_id
  on public.transaction_items(menu_item_id);

alter table public.transaction_items enable row level security;
grant select, insert, update, delete on public.transaction_items to authenticated;

drop policy if exists "transaction_items_select_auth" on public.transaction_items;
create policy "transaction_items_select_auth" on public.transaction_items
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "transaction_items_insert_auth" on public.transaction_items;
create policy "transaction_items_insert_auth" on public.transaction_items
  for insert to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "transaction_items_update_auth" on public.transaction_items;
create policy "transaction_items_update_auth" on public.transaction_items
  for update to authenticated
  using ((select private.is_active_store_member()))
  with check ((select private.is_active_store_member()));

drop policy if exists "transaction_items_delete_auth" on public.transaction_items;
create policy "transaction_items_delete_auth" on public.transaction_items
  for delete to authenticated
  using ((select private.is_active_store_member()));

alter table public.transaction_items replica identity full;

create or replace function public.populate_transaction_calendar_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wib_date date;
  v_dow integer;
begin
  v_wib_date := (coalesce(new.transaction_date, now()) at time zone 'Asia/Jakarta')::date;
  v_dow := extract(isodow from v_wib_date)::integer;

  new.tahun := extract(year from v_wib_date)::integer;
  new.bulan := extract(month from v_wib_date)::integer;
  new.periode := to_char(v_wib_date, 'YYYY-MM');
  new.nama_hari := case v_dow
    when 1 then 'Senin'
    when 2 then 'Selasa'
    when 3 then 'Rabu'
    when 4 then 'Kamis'
    when 5 then 'Jumat'
    when 6 then 'Sabtu'
    else 'Minggu'
  end;
  new.is_akhir_pekan := (v_dow in (6, 7));

  if coalesce(new.total_amount, 0) = 0 and coalesce(new.amount, 0) > 0 then
    new.total_amount := new.amount;
  elsif coalesce(new.amount, 0) = 0 and coalesce(new.total_amount, 0) > 0 then
    new.amount := new.total_amount;
  end if;

  if coalesce(new.subtotal_amount, 0) = 0 and coalesce(new.total_amount, 0) > 0 then
    new.subtotal_amount := new.total_amount + coalesce(new.discount_amount, 0);
  end if;

  if new.reference_code is null and new.payment_reference is not null then
    new.reference_code := new.payment_reference;
  elsif new.payment_reference is null and new.reference_code is not null then
    new.payment_reference := new.reference_code;
  end if;

  return new;
end;
$$;

-- Hapus trigger usang pada public.transactions bila ada sisa skema lama (recipes/ingredients/seller/hpp/outlets)
drop trigger if exists trg_deduct_recipe_stock on public.transactions;
drop trigger if exists trg_transactions_recipe_stock on public.transactions;
drop trigger if exists trg_transactions_deduct_ingredients on public.transactions;
drop trigger if exists trg_transactions_deduct_stock on public.transactions;
drop trigger if exists trg_transactions_seller on public.transactions;
drop trigger if exists trg_transactions_outlet on public.transactions;

drop trigger if exists trg_transactions_assign_number on public.transactions;
create trigger trg_transactions_assign_number
  before insert on public.transactions
  for each row execute function public.assign_transaction_document_number();

drop trigger if exists trg_transactions_populate_calendar on public.transactions;
create trigger trg_transactions_populate_calendar
  before insert or update of transaction_date, amount, total_amount, discount_amount, payment_reference, reference_code
  on public.transactions
  for each row execute function public.populate_transaction_calendar_fields();

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4C. RPC ATOMIK SIMPAN TRANSAKSI PENJUALAN KASIR (Harga Beli -> Modal & Profit + Stok)
-- ============================================================================
create or replace function public.record_pos_sale(
  p_items jsonb,
  p_payment_method text default 'Tunai',
  p_channel text default 'Toko Fisik',
  p_discount_amount numeric default 0,
  p_discount_label text default null,
  p_tax_amount numeric default 0,
  p_tax_rate numeric default 0,
  p_paid_amount numeric default 0,
  p_change_amount numeric default 0,
  p_customer_name text default 'Pelanggan Umum',
  p_customer_id uuid default null,
  p_notes text default null,
  p_cashier_name text default null,
  p_receipt_number text default null,
  p_payment_account_id text default null,
  p_payment_reference text default null,
  p_payment_status text default 'Lunas',
  p_status text default 'completed',
  p_transaction_date timestamptz default now(),
  p_draft_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_menu record;
  v_resolved_items jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_idx integer := 0;
  v_item_count integer := 0;
  v_prod_id text;
  v_prod_name text;
  v_qty integer;
  v_unit text;
  v_unit_price numeric;
  v_unit_buy_price numeric;
  v_line_subtotal numeric;
  v_line_discount numeric;
  v_allocated_discount numeric := 0;
  v_line_net numeric;
  v_line_cost numeric;
  v_line_profit numeric;
  v_item_note text;
  v_subtotal numeric := 0;
  v_discount_total numeric := greatest(0, round(coalesce(p_discount_amount, 0)));
  v_tax_total numeric := greatest(0, round(coalesce(p_tax_amount, 0)));
  v_tax_rate numeric := greatest(0, coalesce(p_tax_rate, 0));
  v_net_sales numeric := 0;
  v_total_amount numeric := 0;
  v_total_cost numeric := 0;
  v_total_profit numeric := 0;
  v_total_qty integer := 0;
  v_avg_unit_buy_price numeric := 0;
  v_paid_amount numeric := 0;
  v_change_amount numeric := 0;
  v_canonical_method text;
  v_bank_account text := null;
  v_payment_label text;
  v_payment_status text;
  v_settlement_status text;
  v_channel text;
  v_status text;
  v_cashier_name text;
  v_customer_name text;
  v_description text := '';
  v_first_menu_id text := null;
  v_first_product_name text := null;
  v_first_unit_price numeric := null;
  v_tx_id text;
  v_saved_row public.transactions%rowtype;
  v_doc_code text;
  v_stock_before integer;
  v_stock_after integer;
  v_mov_id text;
  v_mutations jsonb := '[]'::jsonb;
  v_final_items jsonb := '[]'::jsonb;
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.'
      using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.profiles p
    where p.id = v_uid
      and (p.is_active = false or coalesce(p.status, 'active') = 'inactive')
  ) then
    raise exception 'Akun Anda berstatus nonaktif. Hubungi pemilik toko.'
      using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Pilih minimal 1 produk sebelum menyimpan transaksi.';
  end if;

  -- Normalisasi metode pembayaran, kanal & status transaksi sesuai constraint DB
  v_canonical_method := case
    when lower(trim(coalesce(p_payment_method, ''))) = 'qris' then 'QRIS'
    when lower(trim(coalesce(p_payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)') then 'Tunai'
    else 'Transfer'
  end;

  if v_canonical_method = 'Transfer' then
    v_bank_account := case
      when lower(coalesce(p_payment_account_id, '')) like '%mdr%' then 'Mandiri'
      when lower(coalesce(p_payment_account_id, '')) like '%bca%' then 'BCA'
      else null
    end;
    v_payment_label := coalesce(
      case when v_bank_account is not null then 'Transfer ' || v_bank_account else null end,
      'Transfer Bank'
    );
  elsif v_canonical_method = 'QRIS' then
    v_payment_label := 'QRIS';
  else
    v_payment_label := 'Tunai';
  end if;

  v_channel := case
    when trim(coalesce(p_channel, '')) in ('Toko Fisik', 'WhatsApp', 'Online', 'GrabFood', 'GoFood', 'ShopeeFood', 'Kasir POS', 'Lainnya')
      then trim(p_channel)
    else 'Toko Fisik'
  end;

  v_status := case
    when lower(trim(coalesce(p_status, 'completed'))) = 'pending' then 'pending'
    else 'completed'
  end;
  v_payment_status := case
    when v_canonical_method = 'Tunai' then 'Lunas'
    when lower(trim(coalesce(p_payment_status, ''))) = 'pending' or v_status = 'pending' then 'Pending'
    else 'Lunas'
  end;
  v_settlement_status := case
    when v_canonical_method = 'Tunai' then null
    when v_payment_status = 'Pending' then 'pending'
    else 'settled'
  end;

  select coalesce(
    nullif(trim(p_cashier_name), ''),
    (select nullif(trim(pr.full_name), '') from public.profiles pr where pr.id = v_uid limit 1),
    'Kasir'
  ) into v_cashier_name;

  v_customer_name := case
    when p_customer_id is not null then coalesce(nullif(trim(p_customer_name), ''), 'Pelanggan')
    else coalesce(nullif(trim(p_customer_name), ''), 'Pelanggan Umum')
  end;

  -- Langkah 1: Validasi produk, kunci stok baris menu_items, ambil harga jual & harga beli aktual
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_prod_id := nullif(trim(coalesce(v_item->>'productId', v_item->>'product_id', v_item->>'menuItemId', v_item->>'menu_item_id', '')), '');
    v_prod_name := nullif(trim(coalesce(v_item->>'productName', v_item->>'product_name', v_item->>'name', '')), '');
    v_qty := greatest(1, round(coalesce((v_item->>'quantity')::numeric, (v_item->>'qty')::numeric, 1))::integer);
    v_item_note := nullif(trim(coalesce(v_item->>'itemNote', v_item->>'item_note', '')), '');

    select *
    into v_menu
    from public.menu_items m
    where (v_prod_id is not null and m.id = v_prod_id)
       or (v_prod_id is null and v_prod_name is not null and lower(trim(m.name)) = lower(v_prod_name))
    order by case when v_prod_id is not null and m.id = v_prod_id then 0 else 1 end asc
    limit 1
    for update;

    if v_menu.id is not null then
      if coalesce(v_menu.track_stock, true) = true
         and coalesce(v_menu.stock, v_menu.stock_qty, 0) < v_qty then
        raise exception 'Stok % tidak mencukupi (tersisa % %).',
          v_menu.name,
          greatest(0, coalesce(v_menu.stock, v_menu.stock_qty, 0)),
          coalesce(nullif(trim(v_menu.unit), ''), 'pcs');
      end if;
      v_prod_id := v_menu.id;
      v_prod_name := v_menu.name;
      v_unit := coalesce(nullif(trim(v_menu.unit), ''), 'pcs');
      v_unit_price := case
        when coalesce(v_menu.selling_price, 0) > 0 then v_menu.selling_price::numeric
        else greatest(0, round(coalesce((v_item->>'unitPrice')::numeric, (v_item->>'unit_price')::numeric, 0)))
      end;
      v_unit_buy_price := greatest(
        0,
        round(
          coalesce(
            nullif(v_menu.buy_price, 0),
            nullif(v_menu.hpp, 0),
            (v_item->>'buyPrice')::numeric,
            (v_item->>'buy_price')::numeric,
            (v_item->>'hpp')::numeric,
            0
          )
        )
      );
    else
      v_prod_id := null;
      v_prod_name := coalesce(v_prod_name, 'Produk');
      v_unit := coalesce(nullif(trim(coalesce(v_item->>'unit', '')), ''), 'pcs');
      v_unit_price := greatest(0, round(coalesce((v_item->>'unitPrice')::numeric, (v_item->>'unit_price')::numeric, 0)));
      v_unit_buy_price := greatest(
        0,
        round(coalesce((v_item->>'buyPrice')::numeric, (v_item->>'buy_price')::numeric, (v_item->>'hpp')::numeric, 0))
      );
    end if;

    v_line_subtotal := round(v_unit_price * v_qty);
    v_subtotal := v_subtotal + v_line_subtotal;
    v_total_qty := v_total_qty + v_qty;

    if v_description <> '' then
      v_description := v_description || ', ';
    end if;
    v_description := v_description || format('Penjualan %s %s %s', v_qty, v_unit, v_prod_name);

    if v_item_count = 0 then
      v_first_menu_id := v_prod_id;
      v_first_product_name := v_prod_name;
      v_first_unit_price := v_unit_price;
    end if;
    v_item_count := v_item_count + 1;

    v_resolved_items := v_resolved_items || jsonb_build_array(jsonb_build_object(
      'productId', v_prod_id,
      'productName', v_prod_name,
      'qty', v_qty,
      'quantity', v_qty,
      'unit', v_unit,
      'unitPrice', v_unit_price,
      'unit_buy_price', v_unit_buy_price,
      'buyPrice', v_unit_buy_price,
      'hpp', v_unit_buy_price,
      'lineSubtotal', v_line_subtotal,
      'itemNote', coalesce(v_item_note, ''),
      'trackStock', case when v_menu.id is not null then coalesce(v_menu.track_stock, true) else false end
    ));
  end loop;

  -- Langkah 2: Distribusi diskon proporsional & hitung cost_total serta profit per item + total
  v_discount_total := least(v_subtotal, greatest(0, v_discount_total));
  for v_idx in 0 .. (v_item_count - 1) loop
    v_elem := v_resolved_items -> v_idx;
    v_line_subtotal := coalesce((v_elem->>'lineSubtotal')::numeric, 0);
    v_qty := greatest(1, coalesce((v_elem->>'qty')::integer, 1));
    v_unit_buy_price := greatest(0, coalesce((v_elem->>'unit_buy_price')::numeric, 0));

    if v_discount_total <= 0 or v_subtotal <= 0 then
      v_line_discount := 0;
    elsif v_idx = v_item_count - 1 then
      v_line_discount := greatest(0, v_discount_total - v_allocated_discount);
    else
      v_line_discount := round((v_line_subtotal / v_subtotal) * v_discount_total);
      v_line_discount := least(v_line_discount, v_discount_total - v_allocated_discount);
    end if;
    v_allocated_discount := v_allocated_discount + v_line_discount;

    v_line_cost := round(v_unit_buy_price * v_qty);
    v_line_net := greatest(0, v_line_subtotal - v_line_discount);
    v_line_profit := v_line_net - v_line_cost;

    v_total_cost := v_total_cost + v_line_cost;
    v_final_items := v_final_items || jsonb_build_array(
      v_elem || jsonb_build_object(
        'itemDiscount', v_line_discount,
        'discountAmount', v_line_discount,
        'costTotal', v_line_cost,
        'cost_total', v_line_cost,
        'netSales', v_line_net,
        'net_sales', v_line_net,
        'profit', v_line_profit
      )
    );
  end loop;

  v_net_sales := greatest(0, v_subtotal - v_discount_total);
  v_total_amount := v_net_sales + v_tax_total;
  v_total_profit := v_net_sales - v_total_cost;
  v_avg_unit_buy_price := case when v_total_qty > 0 then round(v_total_cost / v_total_qty) else 0 end;

  if v_canonical_method = 'Tunai' then
    v_paid_amount := greatest(v_total_amount, round(coalesce(nullif(p_paid_amount, 0), v_total_amount)));
    v_change_amount := greatest(0, round(coalesce(nullif(p_change_amount, 0), v_paid_amount - v_total_amount)));
  else
    v_paid_amount := v_total_amount;
    v_change_amount := 0;
  end if;

  if v_item_count > 1 then
    v_first_product_name := format('%s (+%s)', v_first_product_name, v_item_count - 1);
    v_first_unit_price := null;
  end if;

  -- Langkah 3: Simpan ke public.transactions (update draft atau insert transaksi baru atomik)
  if nullif(trim(coalesce(p_draft_id, '')), '') is not null then
    update public.transactions
    set
      user_id = coalesce(user_id, v_uid),
      created_by = coalesce(created_by, v_uid),
      cashier_id = coalesce(cashier_id, v_uid::text),
      cashier_name = v_cashier_name,
      type = 'income',
      category = 'Penjualan Produk',
      category_badge_id = 'Penjualan Produk',
      category_badge_en = 'Product Sales',
      menu_item_id = case when v_item_count = 1 then v_first_menu_id else null end,
      product_name = v_first_product_name,
      qty = v_total_qty,
      unit_price = v_first_unit_price,
      unit_buy_price = v_avg_unit_buy_price,
      cost_total = v_total_cost,
      profit = v_total_profit,
      discount_amount = v_discount_total,
      discount_label = case when v_discount_total > 0 then nullif(trim(coalesce(p_discount_label, '')), '') else null end,
      subtotal = v_subtotal,
      subtotal_amount = v_subtotal,
      tax_rate = v_tax_rate,
      tax_amount = v_tax_total,
      total_amount = v_total_amount,
      amount = v_total_amount,
      amount_paid = v_paid_amount,
      change_amount = v_change_amount,
      channel = v_channel,
      sales_channel = v_channel,
      payment_method = v_canonical_method,
      bank_account = v_bank_account,
      payment_account_id = case when v_canonical_method = 'Transfer' then nullif(trim(coalesce(p_payment_account_id, '')), '') else null end,
      payment_reference = case when v_canonical_method <> 'Tunai' then nullif(trim(coalesce(p_payment_reference, '')), '') else null end,
      payment_ref = case when v_canonical_method <> 'Tunai' then nullif(trim(coalesce(p_payment_reference, '')), '') else null end,
      reference_code = case when v_canonical_method <> 'Tunai' then nullif(trim(coalesce(p_payment_reference, '')), '') else null end,
      payment_status = v_payment_status,
      settlement_status = v_settlement_status,
      payment_label = v_payment_label,
      transaction_date = coalesce(p_transaction_date, v_now),
      description = v_description,
      receipt_number = coalesce(nullif(trim(coalesce(p_receipt_number, '')), ''), receipt_number),
      customer_id = p_customer_id,
      customer_name = v_customer_name,
      notes = nullif(trim(coalesce(p_notes, '')), ''),
      menu_items = v_final_items,
      status = v_status,
      updated_by = v_cashier_name
    where id = trim(p_draft_id)
      and status = 'draft'
    returning * into v_saved_row;
  end if;

  if v_saved_row.id is null then
    insert into public.transactions (
      id,
      user_id,
      created_by,
      cashier_id,
      cashier_name,
      type,
      category,
      category_badge_id,
      category_badge_en,
      menu_item_id,
      product_name,
      qty,
      unit_price,
      unit_buy_price,
      cost_total,
      profit,
      discount_amount,
      discount_label,
      subtotal,
      subtotal_amount,
      tax_rate,
      tax_amount,
      total_amount,
      amount,
      amount_paid,
      change_amount,
      channel,
      sales_channel,
      payment_method,
      bank_account,
      payment_account_id,
      payment_reference,
      payment_ref,
      reference_code,
      payment_status,
      settlement_status,
      payment_label,
      transaction_date,
      description,
      receipt_number,
      customer_id,
      customer_name,
      notes,
      menu_items,
      status,
      is_demo_seed,
      is_historical_import,
      updated_by
    ) values (
      'AUTO',
      v_uid,
      v_uid,
      v_uid::text,
      v_cashier_name,
      'income',
      'Penjualan Produk',
      'Penjualan Produk',
      'Product Sales',
      case when v_item_count = 1 then v_first_menu_id else null end,
      v_first_product_name,
      v_total_qty,
      v_first_unit_price,
      v_avg_unit_buy_price,
      v_total_cost,
      v_total_profit,
      v_discount_total,
      case when v_discount_total > 0 then nullif(trim(coalesce(p_discount_label, '')), '') else null end,
      v_subtotal,
      v_subtotal,
      v_tax_rate,
      v_tax_total,
      v_total_amount,
      v_total_amount,
      v_paid_amount,
      v_change_amount,
      v_channel,
      v_channel,
      v_canonical_method,
      v_bank_account,
      case when v_canonical_method = 'Transfer' then nullif(trim(coalesce(p_payment_account_id, '')), '') else null end,
      case when v_canonical_method <> 'Tunai' then nullif(trim(coalesce(p_payment_reference, '')), '') else null end,
      case when v_canonical_method <> 'Tunai' then nullif(trim(coalesce(p_payment_reference, '')), '') else null end,
      case when v_canonical_method <> 'Tunai' then nullif(trim(coalesce(p_payment_reference, '')), '') else null end,
      v_payment_status,
      v_settlement_status,
      v_payment_label,
      coalesce(p_transaction_date, v_now),
      v_description,
      nullif(trim(coalesce(p_receipt_number, '')), ''),
      p_customer_id,
      v_customer_name,
      nullif(trim(coalesce(p_notes, '')), ''),
      v_final_items,
      v_status,
      false,
      false,
      v_cashier_name
    )
    returning * into v_saved_row;
  end if;

  v_tx_id := v_saved_row.id;
  v_doc_code := coalesce(nullif(trim(v_saved_row.invoice_number), ''), nullif(trim(v_saved_row.receipt_number), ''), v_tx_id);

  -- Langkah 4: Catat rincian item ke public.transaction_items & potong stok + catat mutasi stok atomik
  delete from public.transaction_items where transaction_id = v_tx_id;

  for v_idx in 0 .. (v_item_count - 1) loop
    v_elem := v_final_items -> v_idx;
    v_prod_id := nullif(trim(coalesce(v_elem->>'productId', '')), '');
    v_prod_name := coalesce(nullif(trim(coalesce(v_elem->>'productName', '')), ''), 'Produk');
    v_qty := greatest(1, coalesce((v_elem->>'qty')::integer, 1));
    v_unit := coalesce(nullif(trim(coalesce(v_elem->>'unit', '')), ''), 'pcs');
    v_unit_price := coalesce((v_elem->>'unitPrice')::numeric, 0);
    v_unit_buy_price := coalesce((v_elem->>'unit_buy_price')::numeric, 0);
    v_line_subtotal := coalesce((v_elem->>'lineSubtotal')::numeric, 0);
    v_line_discount := coalesce((v_elem->>'itemDiscount')::numeric, 0);
    v_item_note := nullif(trim(coalesce(v_elem->>'itemNote', '')), '');

    insert into public.transaction_items (
      id,
      transaction_id,
      menu_item_id,
      product_name,
      qty,
      unit_price,
      cost_price,
      line_subtotal,
      discount_amount,
      item_note
    ) values (
      format('%s-ITM-%s', v_tx_id, v_idx + 1),
      v_tx_id,
      v_prod_id,
      v_prod_name,
      v_qty,
      v_unit_price,
      v_unit_buy_price,
      v_line_subtotal,
      v_line_discount,
      v_item_note
    );

    if v_prod_id is not null then
      select greatest(0, coalesce(m.stock, m.stock_qty, 0))
      into v_stock_before
      from public.menu_items m
      where m.id = v_prod_id;

      v_stock_after := greatest(0, coalesce(v_stock_before, 0) - v_qty);

      update public.menu_items
      set
        stock = case when coalesce(track_stock, true) then v_stock_after else stock end,
        stock_qty = case when coalesce(track_stock, true) then v_stock_after else stock_qty end,
        monthly_sold = greatest(0, coalesce(monthly_sold, 0) + v_qty),
        updated_by = v_cashier_name,
        updated_at = v_now
      where id = v_prod_id;

      v_mov_id := format('STK-PRD-%s-%s', extract(epoch from v_now)::bigint, v_idx + 1);
      insert into public.stock_movements (
        id,
        menu_item_id,
        item_type,
        item_id,
        item_name,
        type,
        quantity,
        change_qty,
        unit,
        stock_before,
        stock_after,
        reason,
        reference_id,
        created_by,
        created_at
      ) values (
        v_mov_id,
        v_prod_id,
        'menu',
        v_prod_id,
        v_prod_name,
        'sale_out',
        v_qty,
        -v_qty,
        v_unit,
        coalesce(v_stock_before, 0),
        coalesce(v_stock_after, 0),
        'Penjualan #' || v_doc_code,
        v_tx_id,
        v_cashier_name,
        v_now
      )
      on conflict (id) do nothing;

      v_mutations := v_mutations || jsonb_build_array(jsonb_build_object(
        'productId', v_prod_id,
        'productName', v_prod_name,
        'qtySold', v_qty,
        'stockDeducted', least(coalesce(v_stock_before, 0), v_qty),
        'beforeStock', coalesce(v_stock_before, 0),
        'afterStock', coalesce(v_stock_after, 0)
      ));
    end if;
  end loop;

  if jsonb_array_length(v_mutations) > 0 then
    update public.transactions
    set inventory_consumed = jsonb_build_object(
      'consumed', true,
      'reversed', false,
      'items', '[]'::jsonb,
      'productMutations', v_mutations,
      'consumedAt', v_now
    )
    where id = v_tx_id
    returning * into v_saved_row;
  end if;

  return jsonb_build_object(
    'ok', true,
    'transaction', to_jsonb(v_saved_row),
    'transactions', jsonb_build_array(to_jsonb(v_saved_row)),
    'receipt_number', coalesce(v_saved_row.receipt_number, v_doc_code),
    'invoice_number', coalesce(v_saved_row.invoice_number, v_doc_code),
    'subtotal', round(v_subtotal)::bigint,
    'discount_amount', round(v_discount_total)::bigint,
    'tax_amount', round(v_tax_total)::bigint,
    'total_amount', round(v_total_amount)::bigint,
    'total_cost', round(v_total_cost)::bigint,
    'total_profit', round(v_total_profit)::bigint,
    'items', v_final_items,
    'product_mutations', v_mutations
  );
end;
$$;

revoke execute on function public.record_pos_sale(jsonb, text, text, numeric, text, numeric, numeric, numeric, numeric, text, uuid, text, text, text, text, text, text, text, timestamptz, text) from PUBLIC;
grant execute on function public.record_pos_sale(jsonb, text, text, numeric, text, numeric, numeric, numeric, numeric, text, uuid, text, text, text, text, text, text, text, timestamptz, text) to authenticated;

create or replace view public.monthly_finance_summary
with (security_invoker = true)
as
with base as (
  select
    t.periode,
    t.tahun,
    t.bulan,
    greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))::numeric as rev_amt,
    case
      when coalesce(t.cost_total, 0) > 0 then t.cost_total::numeric
      when coalesce(t.unit_buy_price, 0) > 0 then (t.unit_buy_price * greatest(coalesce(t.qty, 1), 1))::numeric
      else (coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1))::numeric
    end as cost_amt
  from public.transactions t
  left join lateral (
    select mi.buy_price, mi.hpp
    from public.menu_items mi
    where (t.menu_item_id is not null and mi.id = t.menu_item_id)
       or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
    limit 1
  ) m on coalesce(t.cost_total, 0) <= 0
  where t.periode is not null
    and t.type = 'income'
    and t.status not in ('cancelled', 'draft')
    and coalesce(t.is_demo_seed, false) = false
)
select
  periode,
  tahun,
  bulan,
  to_char(to_date(periode || '-01', 'YYYY-MM-DD'), 'Mon YYYY') as bulan_label,
  coalesce(sum(rev_amt), 0)::numeric as total_pemasukan,
  coalesce(sum(cost_amt), 0)::numeric as total_pengeluaran,
  (coalesce(sum(rev_amt), 0) - coalesce(sum(cost_amt), 0))::numeric as laba_rugi,
  coalesce(
    round(
      ((coalesce(sum(rev_amt), 0) - coalesce(sum(cost_amt), 0)) / nullif(sum(rev_amt), 0)) * 100,
      1
    ),
    0
  ) as profit_margin_persen,
  count(*)::integer as jumlah_transaksi_penjualan,
  0::integer as jumlah_transaksi_pengeluaran,
  count(*)::integer as total_transaksi
from base
group by periode, tahun, bulan
order by periode asc;

create or replace function public.get_transactions_overview(p_year integer default null)
returns table (
  total_rows bigint,
  total_income numeric,
  total_expense numeric,
  income_count bigint,
  expense_count bigint,
  qris_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*)::bigint as total_rows,
    coalesce(sum(case when t.type = 'income' and t.status = 'completed' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0)::numeric as total_income,
    coalesce(sum(case when t.type = 'income' and t.status = 'completed' then
      case
        when coalesce(t.cost_total, 0) > 0 then t.cost_total
        when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
        else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
      end
    else 0 end), 0)::numeric as total_expense,
    count(*) filter (where t.type = 'income' and t.status = 'completed')::bigint as income_count,
    0::bigint as expense_count,
    count(*) filter (where t.type = 'income' and t.status = 'completed' and upper(trim(coalesce(t.payment_method, ''))) = 'QRIS')::bigint as qris_count
  from public.transactions t
  left join lateral (
    select mi.buy_price, mi.hpp
    from public.menu_items mi
    where (t.menu_item_id is not null and mi.id = t.menu_item_id)
       or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
    limit 1
  ) m on coalesce(t.cost_total, 0) <= 0
  where coalesce(t.is_demo_seed, false) = false
    and t.type = 'income'
    and (p_year is null or t.tahun = p_year);
$$;

revoke execute on function public.get_transactions_overview(integer) from PUBLIC;
grant execute on function public.get_transactions_overview(integer) to authenticated;

-- ============================================================================
-- 5A. RPC ANALITIK DASHBOARD TERAGREGASI SERVER-SIDE (SINGLE-STORE)
-- ============================================================================
create or replace function public.get_dashboard_analytics(
  p_period text default 'year',
  p_chart_mode text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_period text := lower(trim(coalesce(p_period, 'year')));
  v_mode text := lower(trim(coalesce(p_chart_mode, '')));
  v_wib_now timestamp := now() at time zone 'Asia/Jakarta';
  v_wib_today date := v_wib_now::date;
  v_curr_year integer := extract(year from v_wib_today)::integer;
  v_month_start date := date_trunc('month', v_wib_today)::date;
  v_month_end date := (v_month_start + interval '1 month - 1 day')::date;

  v_kpi_start date := null;
  v_kpi_end date := null;
  v_prev_start date := null;
  v_prev_end date := null;
  v_kpi_start_ts timestamptz := null;
  v_kpi_end_ts timestamptz := null;
  v_prev_start_ts timestamptz := null;
  v_prev_end_ts timestamptz := null;

  v_total_income numeric := 0;
  v_total_expense numeric := 0;
  v_net_profit numeric := 0;
  v_margin_percent numeric := 0;
  v_income_trx_count bigint := 0;
  v_expense_trx_count bigint := 0;
  v_pending_trx_count bigint := 0;
  v_total_trx_count bigint := 0;
  v_total_units_sold bigint := 0;
  v_aov numeric := 0;

  v_active_menu_count bigint := 0;
  v_top_product_id text := null;
  v_top_product jsonb := null;
  v_lowest_product jsonb := null;
  v_product_sales jsonb := '[]'::jsonb;
  v_low_stock_count bigint := 0;
  v_low_stock_items jsonb := '[]'::jsonb;

  v_prev_income numeric := 0;
  v_prev_expense numeric := 0;
  v_prev_profit numeric := 0;
  v_prev_income_count bigint := 0;
  v_prev_total_count bigint := 0;
  v_income_change_pct numeric := null;
  v_trx_change_pct numeric := null;
  v_prev_json jsonb := null;

  v_chart_start date;
  v_chart_end date;
  v_chart_start_ts timestamptz;
  v_chart_end_ts timestamptz;
  v_min_trx_date date;
  v_max_trx_date date;
  v_chart_year integer;
  v_chart_points jsonb := '[]'::jsonb;
  v_chart_total_income numeric := 0;
  v_chart_total_profit numeric := 0;
  v_month_names text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
begin
  if auth.uid() is not null and not private.is_active_store_member() then
    raise exception 'Akses ditolak: akun tidak aktif.';
  end if;

  -- Normalisasi periode KPI utama
  if v_period = 'all' then
    v_kpi_start := null;
    v_kpi_end := null;
  elsif v_period in ('year_2026', '2026') then
    v_kpi_start := date '2026-01-01';
    v_kpi_end := date '2026-12-31';
    v_prev_start := date '2025-01-01';
    v_prev_end := date '2025-12-31';
  elsif v_period in ('year_2025', '2025') then
    v_kpi_start := date '2025-01-01';
    v_kpi_end := date '2025-12-31';
  elsif v_period = 'month' then
    v_kpi_start := v_month_start;
    v_kpi_end := v_month_end;
    v_prev_start := (v_month_start - interval '1 month')::date;
    v_prev_end := (v_month_start - interval '1 day')::date;
  elsif v_period = 'last_month' then
    v_kpi_start := (v_month_start - interval '1 month')::date;
    v_kpi_end := (v_month_start - interval '1 day')::date;
    v_prev_start := (v_month_start - interval '2 months')::date;
    v_prev_end := ((v_month_start - interval '1 month') - interval '1 day')::date;
  elsif v_period = '30d' then
    v_kpi_start := v_wib_today - 29;
    v_kpi_end := v_wib_today;
    v_prev_start := v_wib_today - 59;
    v_prev_end := v_wib_today - 30;
  elsif v_period = '7d' then
    v_kpi_start := v_wib_today - 6;
    v_kpi_end := v_wib_today;
    v_prev_start := v_wib_today - 13;
    v_prev_end := v_wib_today - 7;
  elsif v_period = 'today' then
    v_kpi_start := v_wib_today;
    v_kpi_end := v_wib_today;
    v_prev_start := v_wib_today - 1;
    v_prev_end := v_wib_today - 1;
  else
    v_period := 'year';
    v_kpi_start := make_date(v_curr_year, 1, 1);
    v_kpi_end := make_date(v_curr_year, 12, 31);
    v_prev_start := make_date(v_curr_year - 1, 1, 1);
    v_prev_end := make_date(v_curr_year - 1, 12, 31);
  end if;

  v_kpi_start_ts := case when v_kpi_start is not null then (v_kpi_start::timestamp at time zone 'Asia/Jakarta') else null end;
  v_kpi_end_ts := case when v_kpi_end is not null then ((v_kpi_end + 1)::timestamp at time zone 'Asia/Jakarta') else null end;
  v_prev_start_ts := case when v_prev_start is not null then (v_prev_start::timestamp at time zone 'Asia/Jakarta') else null end;
  v_prev_end_ts := case when v_prev_end is not null then ((v_prev_end + 1)::timestamp at time zone 'Asia/Jakarta') else null end;

  -- Agregasi KPI periode terpilih (Pendapatan = penjualan aktif bersih, Pengeluaran = harga beli produk terjual)
  select
    coalesce(sum(greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))), 0),
    coalesce(sum(
      case
        when coalesce(t.cost_total, 0) > 0 then t.cost_total
        when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
        else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
      end
    ), 0),
    count(*),
    0::bigint,
    0::bigint,
    count(*),
    coalesce(sum(greatest(coalesce(t.qty, 1), 1)), 0)
  into
    v_total_income,
    v_total_expense,
    v_income_trx_count,
    v_expense_trx_count,
    v_pending_trx_count,
    v_total_trx_count,
    v_total_units_sold
  from public.transactions t
  left join lateral (
    select mi.buy_price, mi.hpp
    from public.menu_items mi
    where (t.menu_item_id is not null and mi.id = t.menu_item_id)
       or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
    limit 1
  ) m on coalesce(t.cost_total, 0) <= 0
  where t.status not in ('cancelled', 'draft')
    and t.type = 'income'
    and coalesce(t.is_demo_seed, false) = false
    and (v_kpi_start_ts is null or t.transaction_date >= v_kpi_start_ts)
    and (v_kpi_end_ts is null or t.transaction_date < v_kpi_end_ts);

  v_net_profit := v_total_income - v_total_expense;
  v_margin_percent := case
    when v_total_income > 0 then round((v_net_profit / v_total_income) * 100, 1)
    else 0
  end;
  v_aov := case
    when v_income_trx_count > 0 then round(v_total_income / v_income_trx_count)
    else 0
  end;

  -- Agregasi pembanding periode sebelumnya (jika ada)
  if v_prev_start_ts is not null and v_prev_end_ts is not null then
    select
      coalesce(sum(greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))), 0),
      coalesce(sum(
        case
          when coalesce(t.cost_total, 0) > 0 then t.cost_total
          when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
          else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
        end
      ), 0),
      count(*),
      count(*)
    into
      v_prev_income,
      v_prev_expense,
      v_prev_income_count,
      v_prev_total_count
    from public.transactions t
    left join lateral (
      select mi.buy_price, mi.hpp
      from public.menu_items mi
      where (t.menu_item_id is not null and mi.id = t.menu_item_id)
         or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
      limit 1
    ) m on coalesce(t.cost_total, 0) <= 0
    where t.status not in ('cancelled', 'draft')
      and t.type = 'income'
      and coalesce(t.is_demo_seed, false) = false
      and t.transaction_date >= v_prev_start_ts
      and t.transaction_date < v_prev_end_ts;

    v_prev_profit := v_prev_income - v_prev_expense;
    v_income_change_pct := case
      when v_prev_income > 0 then round(((v_total_income - v_prev_income) / v_prev_income) * 100, 1)
      else null
    end;
    v_trx_change_pct := case
      when v_prev_total_count > 0 then round(((v_total_trx_count - v_prev_total_count)::numeric / v_prev_total_count::numeric) * 100, 1)
      else null
    end;

    v_prev_json := jsonb_build_object(
      'total_income', round(v_prev_income)::bigint,
      'total_expense', round(v_prev_expense)::bigint,
      'net_profit', round(v_prev_profit)::bigint,
      'income_trx_count', v_prev_income_count,
      'total_trx_count', v_prev_total_count,
      'income_change_percent', v_income_change_pct,
      'trx_change_percent', v_trx_change_pct
    );
  end if;

  -- Resolusi mode grafik otomatis jika NULL / kosong
  if v_mode = '' then
    v_mode := case
      when v_period = 'all' then 'all_months'
      when v_period in ('year_2025', '2025') then '12m_2025'
      when v_period in ('year', 'year_2026', '2026') then '12m_' || v_curr_year::text
      when v_period in ('month', 'last_month') then 'daily_month'
      when v_period = '30d' then '30d'
      when v_period in ('7d', 'today') then '7d'
      else '12m_' || v_curr_year::text
    end;
  elsif v_mode = '12m' then
    v_mode := case
      when v_period in ('year_2025', '2025') then '12m_2025'
      else '12m_' || v_curr_year::text
    end;
  end if;

  -- Pembentukan seri titik data grafik berurutan
  if v_mode = 'all_months' then
    select
      min((t.transaction_date at time zone 'Asia/Jakarta')::date),
      max((t.transaction_date at time zone 'Asia/Jakarta')::date)
    into v_min_trx_date, v_max_trx_date
    from public.transactions t
    where t.status = 'completed'
      and coalesce(t.is_demo_seed, false) = false;

    v_chart_start := date_trunc('month', least(coalesce(v_min_trx_date, date '2025-01-01'), date '2025-01-01'))::date;
    v_chart_end := greatest(
      date_trunc('month', coalesce(v_max_trx_date, v_wib_today))::date,
      date_trunc('month', v_wib_today)::date
    );
    v_chart_start_ts := v_chart_start::timestamp at time zone 'Asia/Jakarta';
    v_chart_end_ts := ((v_chart_end + interval '1 month')::date::timestamp at time zone 'Asia/Jakarta');

    with buckets as (
      select
        gs::date as bucket_date,
        to_char(gs::date, 'YYYY-MM') as period_key,
        v_month_names[extract(month from gs)::integer] || ' ' || to_char(gs::date, 'YY') as label
      from generate_series(v_chart_start, v_chart_end, interval '1 month') as gs
    ),
    agg as (
      select
        to_char((t.transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM') as period_key,
        coalesce(sum(greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))), 0) as income,
        coalesce(sum(
          case
            when coalesce(t.cost_total, 0) > 0 then t.cost_total
            when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
            else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
          end
        ), 0) as expense
      from public.transactions t
      left join lateral (
        select mi.buy_price, mi.hpp
        from public.menu_items mi
        where (t.menu_item_id is not null and mi.id = t.menu_item_id)
           or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
        limit 1
      ) m on coalesce(t.cost_total, 0) <= 0
      where t.status not in ('cancelled', 'draft')
        and t.type = 'income'
        and coalesce(t.is_demo_seed, false) = false
        and t.transaction_date >= v_chart_start_ts
        and t.transaction_date < v_chart_end_ts
      group by 1
    ),
    series as (
      select
        b.label,
        b.period_key,
        round(coalesce(a.income, 0))::bigint as income,
        round(coalesce(a.expense, 0))::bigint as expense,
        round(coalesce(a.income, 0) - coalesce(a.expense, 0))::bigint as net_profit
      from buckets b
      left join agg a on a.period_key = b.period_key
      order by b.bucket_date asc
    )
    select
      coalesce(jsonb_agg(jsonb_build_object(
        'label', s.label,
        'period_key', s.period_key,
        'income', s.income,
        'expense', s.expense,
        'net_profit', s.net_profit
      ) order by s.period_key asc), '[]'::jsonb),
      coalesce(sum(s.income), 0),
      coalesce(sum(s.net_profit), 0)
    into v_chart_points, v_chart_total_income, v_chart_total_profit
    from series s;

  elsif v_mode ~ '^12m_\d{4}$' then
    v_chart_year := substring(v_mode from '^12m_(\d{4})$')::integer;
    v_chart_start := make_date(v_chart_year, 1, 1);
    v_chart_end := make_date(v_chart_year, 12, 1);
    v_chart_start_ts := v_chart_start::timestamp at time zone 'Asia/Jakarta';
    v_chart_end_ts := (make_date(v_chart_year + 1, 1, 1)::timestamp at time zone 'Asia/Jakarta');

    with buckets as (
      select
        gs::date as bucket_date,
        to_char(gs::date, 'YYYY-MM') as period_key,
        v_month_names[extract(month from gs)::integer] as label
      from generate_series(v_chart_start, v_chart_end, interval '1 month') as gs
    ),
    agg as (
      select
        to_char((t.transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM') as period_key,
        coalesce(sum(greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))), 0) as income,
        coalesce(sum(
          case
            when coalesce(t.cost_total, 0) > 0 then t.cost_total
            when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
            else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
          end
        ), 0) as expense
      from public.transactions t
      left join lateral (
        select mi.buy_price, mi.hpp
        from public.menu_items mi
        where (t.menu_item_id is not null and mi.id = t.menu_item_id)
           or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
        limit 1
      ) m on coalesce(t.cost_total, 0) <= 0
      where t.status not in ('cancelled', 'draft')
        and t.type = 'income'
        and coalesce(t.is_demo_seed, false) = false
        and t.transaction_date >= v_chart_start_ts
        and t.transaction_date < v_chart_end_ts
      group by 1
    ),
    series as (
      select
        b.label,
        b.period_key,
        round(coalesce(a.income, 0))::bigint as income,
        round(coalesce(a.expense, 0))::bigint as expense,
        round(coalesce(a.income, 0) - coalesce(a.expense, 0))::bigint as net_profit
      from buckets b
      left join agg a on a.period_key = b.period_key
      order by b.bucket_date asc
    )
    select
      coalesce(jsonb_agg(jsonb_build_object(
        'label', s.label,
        'period_key', s.period_key,
        'income', s.income,
        'expense', s.expense,
        'net_profit', s.net_profit
      ) order by s.period_key asc), '[]'::jsonb),
      coalesce(sum(s.income), 0),
      coalesce(sum(s.net_profit), 0)
    into v_chart_points, v_chart_total_income, v_chart_total_profit
    from series s;

  else
    -- Mode harian: daily_month, 30d, atau 7d
    if v_mode = 'daily_month' then
      if v_period = 'last_month' then
        v_chart_start := (v_month_start - interval '1 month')::date;
        v_chart_end := (v_month_start - interval '1 day')::date;
      else
        v_chart_start := v_month_start;
        v_chart_end := v_month_end;
      end if;
    elsif v_mode = '30d' then
      v_chart_start := v_wib_today - 29;
      v_chart_end := v_wib_today;
    else
      v_mode := '7d';
      v_chart_start := v_wib_today - 6;
      v_chart_end := v_wib_today;
    end if;

    v_chart_start_ts := v_chart_start::timestamp at time zone 'Asia/Jakarta';
    v_chart_end_ts := ((v_chart_end + 1)::timestamp at time zone 'Asia/Jakarta');

    with buckets as (
      select
        gs::date as bucket_date,
        to_char(gs::date, 'YYYY-MM-DD') as period_key,
        to_char(gs::date, 'DD') || ' ' || v_month_names[extract(month from gs)::integer] as label
      from generate_series(v_chart_start, v_chart_end, interval '1 day') as gs
    ),
    agg as (
      select
        to_char((t.transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as period_key,
        coalesce(sum(greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))), 0) as income,
        coalesce(sum(
          case
            when coalesce(t.cost_total, 0) > 0 then t.cost_total
            when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
            else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
          end
        ), 0) as expense
      from public.transactions t
      left join lateral (
        select mi.buy_price, mi.hpp
        from public.menu_items mi
        where (t.menu_item_id is not null and mi.id = t.menu_item_id)
           or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
        limit 1
      ) m on coalesce(t.cost_total, 0) <= 0
      where t.status not in ('cancelled', 'draft')
        and t.type = 'income'
        and coalesce(t.is_demo_seed, false) = false
        and t.transaction_date >= v_chart_start_ts
        and t.transaction_date < v_chart_end_ts
      group by 1
    ),
    series as (
      select
        b.label,
        b.period_key,
        round(coalesce(a.income, 0))::bigint as income,
        round(coalesce(a.expense, 0))::bigint as expense,
        round(coalesce(a.income, 0) - coalesce(a.expense, 0))::bigint as net_profit
      from buckets b
      left join agg a on a.period_key = b.period_key
      order by b.bucket_date asc
    )
    select
      coalesce(jsonb_agg(jsonb_build_object(
        'label', s.label,
        'period_key', s.period_key,
        'income', s.income,
        'expense', s.expense,
        'net_profit', s.net_profit
      ) order by s.period_key asc), '[]'::jsonb),
      coalesce(sum(s.income), 0),
      coalesce(sum(s.net_profit), 0)
    into v_chart_points, v_chart_total_income, v_chart_total_profit
    from series s;
  end if;

  -- Agregasi Sorotan Toko (penjualan per produk, stok menipis, aktivitas kasir)
  select count(*)::bigint
  into v_active_menu_count
  from public.menu_items m
  where coalesce(m.is_active, true) = true
    and coalesce(m.sales_type, 'ready') <> 'inactive';

  with scoped_income as (
    select
      t.id,
      t.menu_item_id,
      t.product_name,
      t.category,
      t.description,
      coalesce(nullif(t.qty, 0), 1)::bigint as unit_qty,
      coalesce(nullif(t.total_amount, 0), t.amount, 0)::numeric as line_amount
    from public.transactions t
    where t.status = 'completed'
      and coalesce(t.is_demo_seed, false) = false
      and t.type = 'income'
      and (v_kpi_start_ts is null or t.transaction_date >= v_kpi_start_ts)
      and (v_kpi_end_ts is null or t.transaction_date < v_kpi_end_ts)
  ),
  matched_income as (
    select
      s.id as trx_id,
      s.unit_qty,
      s.line_amount,
      mm.menu_id
    from scoped_income s
    left join lateral (
      select m.id as menu_id
      from public.menu_items m
      where coalesce(m.is_active, true) = true
        and coalesce(m.sales_type, 'ready') <> 'inactive'
        and nullif(trim(coalesce(m.name, '')), '') is not null
        and (
          (s.menu_item_id is not null and s.menu_item_id = m.id)
          or (
            s.menu_item_id is null
            and (
              (
                nullif(trim(coalesce(s.product_name, '')), '') is not null
                and lower(trim(s.product_name)) = lower(trim(m.name))
              )
              or (
                nullif(trim(coalesce(m.category, '')), '') is not null
                and lower(trim(coalesce(s.category, ''))) = lower(trim(m.category))
              )
              or lower(trim(coalesce(s.category, ''))) = 'penjualan ' || lower(trim(m.name))
              or (
                nullif(trim(coalesce(s.product_name, '')), '') is not null
                and lower(trim(s.product_name)) like '%' || lower(trim(m.name)) || '%'
              )
              or (
                nullif(trim(coalesce(s.product_name, '')), '') is null
                and (
                  lower(coalesce(s.description, '')) like '%' || lower(trim(m.name)) || '%'
                  or lower(coalesce(s.category, '')) like '%' || lower(trim(m.name)) || '%'
                )
              )
            )
          )
        )
      order by
        case
          when s.menu_item_id is not null and s.menu_item_id = m.id then 1
          when nullif(trim(coalesce(s.product_name, '')), '') is not null
               and lower(trim(s.product_name)) = lower(trim(m.name)) then 2
          when (
            nullif(trim(coalesce(m.category, '')), '') is not null
            and lower(trim(coalesce(s.category, ''))) = lower(trim(m.category))
          ) or lower(trim(coalesce(s.category, ''))) = 'penjualan ' || lower(trim(m.name)) then 3
          when nullif(trim(coalesce(s.product_name, '')), '') is not null
               and lower(trim(s.product_name)) like '%' || lower(trim(m.name)) || '%' then 4
          else 5
        end asc,
        length(m.name) desc,
        m.catalog_order asc
      limit 1
    ) mm on true
  ),
  per_menu as (
    select
      m.id,
      m.name,
      coalesce(m.selling_price, 0)::bigint as price,
      round(coalesce(nullif(m.buy_price, 0), m.hpp, 0))::bigint as hpp,
      m.catalog_order,
      coalesce(sum(case when mi.trx_id is not null then mi.unit_qty else 0 end), 0)::bigint as total_qty,
      count(mi.trx_id)::bigint as trx_count,
      round(coalesce(sum(case when mi.trx_id is not null then mi.line_amount else 0 end), 0))::bigint as total_revenue
    from public.menu_items m
    left join matched_income mi on mi.menu_id = m.id
    where coalesce(m.is_active, true) = true
      and coalesce(m.sales_type, 'ready') <> 'inactive'
    group by m.id, m.name, m.selling_price, m.buy_price, m.hpp, m.catalog_order
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', pm.id,
      'name', pm.name,
      'price', pm.price,
      'hpp', pm.hpp,
      'total_qty', pm.total_qty,
      'trx_count', pm.trx_count,
      'total_revenue', pm.total_revenue
    ) order by pm.total_qty desc, pm.total_revenue desc, pm.catalog_order asc, pm.name asc), '[]'::jsonb)
  into v_product_sales
  from per_menu pm;

  if v_total_income > 0 and exists (
    select 1
    from jsonb_array_elements(v_product_sales) as elem
    where coalesce((elem->>'total_qty')::bigint, 0) > 0
  ) then
    select
      elem->>'id',
      elem
    into v_top_product_id, v_top_product
    from jsonb_array_elements(v_product_sales) as elem
    order by
      coalesce((elem->>'total_qty')::bigint, 0) desc,
      coalesce((elem->>'total_revenue')::bigint, 0) desc,
      coalesce((elem->>'trx_count')::bigint, 0) desc
    limit 1;

    if v_active_menu_count > 1 then
      select elem
      into v_lowest_product
      from jsonb_array_elements(v_product_sales) as elem
      where elem->>'id' is distinct from v_top_product_id
      order by
        coalesce((elem->>'total_qty')::bigint, 0) asc,
        coalesce((elem->>'total_revenue')::bigint, 0) asc,
        coalesce((elem->>'trx_count')::bigint, 0) asc
      limit 1;
    else
      v_lowest_product := v_top_product;
    end if;
  else
    v_top_product := null;
    v_lowest_product := null;
  end if;

  with stock_rows as (
    select
      i.name,
      coalesce(i.quantity, 0)::numeric as stock,
      coalesce(i.min_stock, 0)::numeric as min_stock,
      coalesce(nullif(trim(i.unit), ''), 'unit') as unit
    from public.inventory_items i
    where coalesce(i.is_active, true) = true
      and (
        coalesce(i.quantity, 0) <= coalesce(i.min_stock, 0)
        or coalesce(i.quantity, 0) <= 0
      )
    union all
    select
      m.name,
      coalesce(m.stock, m.stock_qty, 0)::numeric as stock,
      coalesce(m.min_stock, 10)::numeric as min_stock,
      coalesce(nullif(trim(m.unit), ''), 'pcs') as unit
    from public.menu_items m
    where coalesce(m.is_active, true) = true
      and coalesce(m.sales_type, 'ready') <> 'inactive'
      and (
        coalesce(m.stock, m.stock_qty, 0) <= coalesce(m.min_stock, 10)
        or coalesce(m.stock, m.stock_qty, 0) <= 0
      )
  )
  select
    count(*)::bigint,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', c.name,
        'stock', c.stock,
        'min_stock', c.min_stock,
        'unit', c.unit
      ))
      from (
        select sr.name, sr.stock, sr.min_stock, sr.unit
        from stock_rows sr
        order by (sr.stock <= 0) desc, (sr.stock - sr.min_stock) asc, sr.stock asc, sr.name asc
        limit 3
      ) c
    ), '[]'::jsonb)
  into v_low_stock_count, v_low_stock_items
  from stock_rows;

  return jsonb_build_object(
    'period', v_period,
    'chart_mode', v_mode,
    'kpi', jsonb_build_object(
      'total_income', round(v_total_income)::bigint,
      'total_expense', round(v_total_expense)::bigint,
      'net_profit', round(v_net_profit)::bigint,
      'margin_percent', v_margin_percent,
      'income_trx_count', v_income_trx_count,
      'expense_trx_count', v_expense_trx_count,
      'pending_trx_count', v_pending_trx_count,
      'total_trx_count', v_total_trx_count,
      'aov', v_aov,
      'previous', v_prev_json
    ),
    'chart', v_chart_points,
    'chart_total_income', round(v_chart_total_income)::bigint,
    'chart_total_profit', round(v_chart_total_profit)::bigint,
    'highlights', jsonb_build_object(
      'top_product', v_top_product,
      'lowest_product', v_lowest_product,
      'product_sales', v_product_sales,
      'low_stock', jsonb_build_object(
        'low_stock_count', v_low_stock_count,
        'low_stock_items', v_low_stock_items,
        'active_menu_count', v_active_menu_count
      ),
      'activity', jsonb_build_object(
        'income_trx_count', v_income_trx_count,
        'expense_trx_count', v_expense_trx_count,
        'total_units_sold', v_total_units_sold,
        'pending_count', v_pending_trx_count
      )
    )
  );
end;
$$;

revoke execute on function public.get_dashboard_analytics(text, text) from PUBLIC;
grant execute on function public.get_dashboard_analytics(text, text) to authenticated;

-- ============================================================================
-- 5B. RPC RINGKASAN LAPORAN KEUANGAN PENUH SERVER-SIDE (TANPA BATAS PAGINASI)
-- ============================================================================
create or replace function public.get_financial_report_summary(
  p_period text default 'all',
  p_start_date text default null,
  p_end_date text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_period text := lower(trim(coalesce(p_period, 'all')));
  v_wib_now timestamp := now() at time zone 'Asia/Jakarta';
  v_wib_today date := v_wib_now::date;
  v_curr_year integer := extract(year from v_wib_today)::integer;
  v_month_start date := date_trunc('month', v_wib_today)::date;
  v_month_end date := (v_month_start + interval '1 month - 1 day')::date;
  v_q_start date := date_trunc('quarter', v_wib_today)::date;
  v_q_end date := (v_q_start + interval '3 months - 1 day')::date;

  v_start_date date := null;
  v_end_date date := null;
  v_prev_start date := null;
  v_prev_end date := null;
  v_start_ts timestamptz := null;
  v_end_ts timestamptz := null;
  v_prev_start_ts timestamptz := null;
  v_prev_end_ts timestamptz := null;

  v_total_income numeric := 0;
  v_total_expense numeric := 0;
  v_total_cogs numeric := 0;
  v_total_opex numeric := 0;
  v_gross_profit numeric := 0;
  v_net_profit numeric := 0;
  v_gross_margin_pct numeric := 0;
  v_net_margin_pct numeric := 0;
  v_cost_ratio_pct numeric := 0;
  v_income_count bigint := 0;
  v_expense_count bigint := 0;
  v_total_active_count bigint := 0;
  v_voided_count bigint := 0;
  v_voided_amount numeric := 0;
  v_total_discount numeric := 0;
  v_prev_income numeric := 0;
  v_revenue_delta_pct numeric := null;

  v_cash_income numeric := 0;
  v_cash_expense numeric := 0;
  v_cash_trx_count bigint := 0;
  v_transfer_income numeric := 0;
  v_transfer_expense numeric := 0;
  v_transfer_bca numeric := 0;
  v_transfer_mandiri numeric := 0;
  v_non_cash_income numeric := 0;
  v_non_cash_expense numeric := 0;
  v_opening_cash numeric := null;
  v_shift_opened boolean := false;

  v_categories jsonb := '[]'::jsonb;
  v_inventory_valuation jsonb := '{}'::jsonb;
begin
  if auth.uid() is not null and not private.is_active_store_member() then
    raise exception 'Akses ditolak: akun tidak aktif.';
  end if;

  if v_period = 'all' then
    v_start_date := null;
    v_end_date := null;
  elsif v_period = 'custom' and p_start_date ~ '^\d{4}-\d{2}-\d{2}$' and p_end_date ~ '^\d{4}-\d{2}-\d{2}$' then
    v_start_date := p_start_date::date;
    v_end_date := p_end_date::date;
    if v_end_date < v_start_date then
      v_end_date := v_start_date;
    end if;
    v_prev_end := v_start_date - 1;
    v_prev_start := v_prev_end - (v_end_date - v_start_date);
  elsif v_period ~ '^(year_)?\d{4}$' then
    v_curr_year := regexp_replace(v_period, '^year_', '')::integer;
    v_start_date := make_date(v_curr_year, 1, 1);
    v_end_date := make_date(v_curr_year, 12, 31);
    v_prev_start := make_date(v_curr_year - 1, 1, 1);
    v_prev_end := make_date(v_curr_year - 1, 12, 31);
  elsif v_period = 'quarter' then
    v_start_date := v_q_start;
    v_end_date := v_q_end;
    v_prev_start := (v_q_start - interval '3 months')::date;
    v_prev_end := (v_q_start - interval '1 day')::date;
  elsif v_period = 'month' then
    v_start_date := v_month_start;
    v_end_date := v_month_end;
    v_prev_start := (v_month_start - interval '1 month')::date;
    v_prev_end := (v_month_start - interval '1 day')::date;
  elsif v_period = 'last_month' then
    v_start_date := (v_month_start - interval '1 month')::date;
    v_end_date := (v_month_start - interval '1 day')::date;
    v_prev_start := (v_month_start - interval '2 months')::date;
    v_prev_end := ((v_month_start - interval '1 month') - interval '1 day')::date;
  elsif v_period = '30d' then
    v_start_date := v_wib_today - 29;
    v_end_date := v_wib_today;
    v_prev_start := v_wib_today - 59;
    v_prev_end := v_wib_today - 30;
  elsif v_period = '7d' then
    v_start_date := v_wib_today - 6;
    v_end_date := v_wib_today;
    v_prev_start := v_wib_today - 13;
    v_prev_end := v_wib_today - 7;
  elsif v_period = 'today' then
    v_start_date := v_wib_today;
    v_end_date := v_wib_today;
    v_prev_start := v_wib_today - 1;
    v_prev_end := v_wib_today - 1;
  elsif v_period = 'year' then
    v_start_date := make_date(v_curr_year, 1, 1);
    v_end_date := make_date(v_curr_year, 12, 31);
    v_prev_start := make_date(v_curr_year - 1, 1, 1);
    v_prev_end := make_date(v_curr_year - 1, 12, 31);
  end if;

  v_start_ts := case when v_start_date is not null then (v_start_date::timestamp at time zone 'Asia/Jakarta') else null end;
  v_end_ts := case when v_end_date is not null then ((v_end_date + 1)::timestamp at time zone 'Asia/Jakarta') else null end;
  v_prev_start_ts := case when v_prev_start is not null then (v_prev_start::timestamp at time zone 'Asia/Jakarta') else null end;
  v_prev_end_ts := case when v_prev_end is not null then ((v_prev_end + 1)::timestamp at time zone 'Asia/Jakarta') else null end;

  -- Agregasi penuh seluruh transaksi penjualan aktif (bukan cancelled/draft; Pengeluaran = total harga beli produk terjual)
  with scoped_tx as (
    select
      t.status,
      t.type,
      t.payment_method,
      t.bank_account,
      t.payment_account_id,
      t.channel,
      coalesce(t.discount_amount, 0)::numeric as discount_amt,
      greatest(coalesce(t.qty, 1), 1)::bigint as eff_qty,
      greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0))::numeric as gross_amt,
      case
        when t.status not in ('cancelled', 'draft') and t.type = 'income' then
          case
            when coalesce(t.cost_total, 0) > 0 then t.cost_total::numeric
            when coalesce(t.unit_buy_price, 0) > 0 then (t.unit_buy_price * greatest(coalesce(t.qty, 1), 1))::numeric
            else (coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1))::numeric
          end
        else 0::numeric
      end as cost_amt
    from public.transactions t
    left join lateral (
      select mi.buy_price, mi.hpp
      from public.menu_items mi
      where (t.menu_item_id is not null and mi.id = t.menu_item_id)
         or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
      limit 1
    ) m on coalesce(t.cost_total, 0) <= 0
    where coalesce(t.is_demo_seed, false) = false
      and (v_start_ts is null or t.transaction_date >= v_start_ts)
      and (v_end_ts is null or t.transaction_date < v_end_ts)
  )
  select
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' then gross_amt else 0 end), 0),
    coalesce(sum(cost_amt), 0),
    count(*) filter (where status not in ('cancelled', 'draft') and type = 'income'),
    count(*) filter (where status not in ('cancelled', 'draft') and type = 'income' and cost_amt > 0),
    count(*) filter (where status not in ('cancelled', 'draft') and type = 'income'),
    count(*) filter (where status = 'cancelled' and type = 'income'),
    coalesce(sum(case when status = 'cancelled' and type = 'income' then gross_amt else 0 end), 0),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' then discount_amt else 0 end), 0),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' and lower(trim(coalesce(payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)') then gross_amt else 0 end), 0),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' and lower(trim(coalesce(payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)') then cost_amt else 0 end), 0),
    count(*) filter (where status not in ('cancelled', 'draft') and type = 'income' and lower(trim(coalesce(payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)')),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' and lower(trim(coalesce(payment_method, ''))) not in ('tunai', 'cash', 'tunai (laci kasir)') then gross_amt else 0 end), 0),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' and lower(trim(coalesce(payment_method, ''))) not in ('tunai', 'cash', 'tunai (laci kasir)') then cost_amt else 0 end), 0),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' and (lower(coalesce(bank_account, '')) like '%bca%' or lower(coalesce(payment_account_id, '')) like '%bca%') then gross_amt else 0 end), 0),
    coalesce(sum(case when status not in ('cancelled', 'draft') and type = 'income' and (lower(coalesce(bank_account, '')) like '%mandiri%' or lower(coalesce(payment_account_id, '')) like '%mdr%') then gross_amt else 0 end), 0)
  into
    v_total_income,
    v_total_expense,
    v_income_count,
    v_expense_count,
    v_total_active_count,
    v_voided_count,
    v_voided_amount,
    v_total_discount,
    v_cash_income,
    v_cash_expense,
    v_cash_trx_count,
    v_transfer_income,
    v_transfer_expense,
    v_transfer_bca,
    v_transfer_mandiri
  from scoped_tx;

  -- Profit otomatis: Total Pendapatan - Pengeluaran (Harga Beli Produk Terjual)
  v_total_cogs := greatest(0, v_total_expense);
  v_total_opex := greatest(0, v_total_expense);
  v_gross_profit := v_total_income - v_total_expense;
  v_net_profit := v_total_income - v_total_expense;
  v_non_cash_income := v_transfer_income;
  v_non_cash_expense := v_transfer_expense;

  v_gross_margin_pct := case when v_total_income > 0 then round((v_net_profit / v_total_income) * 100, 1) else 0 end;
  v_net_margin_pct := case when v_total_income > 0 then round((v_net_profit / v_total_income) * 100, 1) else 0 end;
  v_cost_ratio_pct := case when v_total_income > 0 then round((v_total_expense / v_total_income) * 100, 1) else 0 end;

  -- Akumulasi Posisi Stok & Nilai Persediaan (Realtime dari public.menu_items)
  select jsonb_build_object(
    'total_stock', coalesce(sum(greatest(0, coalesce(m.stock, m.stock_qty, 0))), 0)::bigint,
    'total_cost_value', round(coalesce(sum(greatest(0, coalesce(m.stock, m.stock_qty, 0)) * coalesce(nullif(m.buy_price, 0), m.hpp, 0)), 0))::bigint,
    'total_selling_value', round(coalesce(sum(greatest(0, coalesce(m.stock, m.stock_qty, 0)) * coalesce(m.selling_price, 0)), 0))::bigint,
    'active_products_count', count(*)::bigint,
    'low_stock_count', count(*) filter (
      where coalesce(m.track_stock, true) = true
        and greatest(0, coalesce(m.stock, m.stock_qty, 0)) > 0
        and greatest(0, coalesce(m.stock, m.stock_qty, 0)) <= coalesce(m.min_stock, 10)
    )::bigint,
    'out_of_stock_count', count(*) filter (
      where coalesce(m.track_stock, true) = true
        and greatest(0, coalesce(m.stock, m.stock_qty, 0)) <= 0
    )::bigint
  )
  into v_inventory_valuation
  from public.menu_items m
  where coalesce(m.is_active, true) = true
    and coalesce(m.sales_type, 'ready') <> 'inactive';

  -- Pembanding periode sebelumnya
  if v_prev_start_ts is not null and v_prev_end_ts is not null then
    select
      coalesce(sum(case when t.type = 'income' then greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0)) else 0 end), 0)
    into v_prev_income
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and t.type = 'income'
      and coalesce(t.is_demo_seed, false) = false
      and t.transaction_date >= v_prev_start_ts
      and t.transaction_date < v_prev_end_ts;

    v_revenue_delta_pct := case
      when v_prev_income > 0 then round(((v_total_income - v_prev_income) / v_prev_income) * 100, 1)
      else null
    end;
  end if;

  -- Saldo awal laci kasir aktif (jika sudah dibuka)
  select
    cs.opening_cash_balance,
    (cs.opening_cash_balance is not null)
  into v_opening_cash, v_shift_opened
  from public.cash_register_shifts cs
  order by cs.updated_at desc
  limit 1;

  -- Pengelompokan 100% dinamis: Penjualan Produk (Pendapatan) & Modal Produk (Harga Beli)
  with sales_agg as (
    select
      coalesce(sum(greatest(coalesce(t.qty, 1), 1)), 0)::bigint as total_qty,
      coalesce(
        array_agg(distinct nullif(trim(t.channel), '')) filter (where nullif(trim(t.channel), '') is not null),
        array[]::text[]
      ) as channels
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and t.type = 'income'
      and coalesce(t.is_demo_seed, false) = false
      and (v_start_ts is null or t.transaction_date >= v_start_ts)
      and (v_end_ts is null or t.transaction_date < v_end_ts)
  )
  select coalesce(
    jsonb_agg(item),
    '[]'::jsonb
  )
  into v_categories
  from (
    select jsonb_build_object(
      'type', 'income',
      'category', 'Penjualan Produk',
      'total_amount', round(v_total_income)::bigint,
      'trx_count', v_income_count,
      'total_qty', sa.total_qty,
      'cash_amount', round(v_cash_income)::bigint,
      'non_cash_amount', round(v_non_cash_income)::bigint,
      'channels', to_jsonb(sa.channels),
      'share_pct', 100,
      'revenue_ratio_pct', 100
    ) as item
    from sales_agg sa
    where v_income_count > 0 or v_total_income > 0

    union all

    select jsonb_build_object(
      'type', 'expense',
      'category', 'Modal Produk (Harga Beli)',
      'total_amount', round(v_total_expense)::bigint,
      'trx_count', v_income_count,
      'total_qty', sa.total_qty,
      'cash_amount', round(v_cash_expense)::bigint,
      'non_cash_amount', round(v_non_cash_expense)::bigint,
      'channels', '[]'::jsonb,
      'share_pct', 100,
      'revenue_ratio_pct', v_cost_ratio_pct
    ) as item
    from sales_agg sa
    where v_total_expense > 0
  ) rows_out;

  return jsonb_build_object(
    'period', v_period,
    'kpi', jsonb_build_object(
      'total_income', round(v_total_income)::bigint,
      'total_expense', round(v_total_expense)::bigint,
      'total_cogs', round(v_total_cogs)::bigint,
      'total_opex', round(v_total_opex)::bigint,
      'gross_profit', round(v_gross_profit)::bigint,
      'gross_margin_pct', v_gross_margin_pct,
      'net_profit', round(v_net_profit)::bigint,
      'net_margin_pct', v_net_margin_pct,
      'cost_ratio_pct', v_cost_ratio_pct,
      'income_count', v_income_count,
      'expense_count', v_expense_count,
      'total_active_count', v_total_active_count,
      'voided_count', v_voided_count,
      'voided_amount', round(v_voided_amount)::bigint,
      'total_discount', round(v_total_discount)::bigint,
      'previous_income', round(v_prev_income)::bigint,
      'revenue_delta_pct', v_revenue_delta_pct
    ),
    'cash_bank', jsonb_build_object(
      'is_shift_opened', coalesce(v_shift_opened, false),
      'opening_cash_balance', v_opening_cash,
      'cash_income_total', round(v_cash_income)::bigint,
      'cash_expense_total', round(v_cash_expense)::bigint,
      'cash_net_total', round(v_cash_income - v_cash_expense)::bigint,
      'cash_trx_count', v_cash_trx_count,
      'transfer_income_total', round(v_transfer_income)::bigint,
      'transfer_expense_total', round(v_transfer_expense)::bigint,
      'transfer_bca_total', round(v_transfer_bca)::bigint,
      'transfer_mandiri_total', round(v_transfer_mandiri)::bigint,
      'non_cash_income_total', round(v_non_cash_income)::bigint,
      'non_cash_expense_total', round(v_non_cash_expense)::bigint,
      'total_transaction_count', v_total_active_count
    ),
    'inventory_valuation', v_inventory_valuation,
    'categories', v_categories
  );
end;
$$;

revoke execute on function public.get_financial_report_summary(text, text, text) from PUBLIC;
grant execute on function public.get_financial_report_summary(text, text, text) to authenticated;

-- ============================================================================
-- 5C. RPC AGREGASI KPI RIWAYAT TRANSAKSI SERVER-SIDE (MENDUKUNG SEMUA FILTER)
-- ============================================================================
create or replace function public.get_transaction_history_kpis(
  p_period text default 'all',
  p_start_date text default null,
  p_end_date text default null,
  p_type text default 'all',
  p_payment text default 'all',
  p_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_period text := lower(trim(coalesce(p_period, 'all')));
  v_type text := lower(trim(coalesce(p_type, 'all')));
  v_payment text := lower(trim(coalesce(p_payment, 'all')));
  v_search text := trim(coalesce(p_search, ''));
  v_wib_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_curr_year integer := extract(year from v_wib_today)::integer;
  v_month_start date := date_trunc('month', v_wib_today)::date;
  v_month_end date := (v_month_start + interval '1 month - 1 day')::date;

  v_start_date date := null;
  v_end_date date := null;
  v_start_ts timestamptz := null;
  v_end_ts timestamptz := null;

  v_total_rows bigint := 0;
  v_active_count bigint := 0;
  v_void_count bigint := 0;
  v_income_count bigint := 0;
  v_expense_count bigint := 0;
  v_income_total numeric := 0;
  v_expense_total numeric := 0;
  v_net_surplus numeric := 0;
  v_avg_income numeric := 0;
  v_expense_ratio_pct numeric := 0;
  v_margin_percent numeric := 0;
begin
  if auth.uid() is not null and not private.is_active_store_member() then
    raise exception 'Akses ditolak: akun tidak aktif.';
  end if;

  if v_period = 'all' then
    v_start_date := null;
    v_end_date := null;
  elsif v_period = 'custom' and p_start_date ~ '^\d{4}-\d{2}-\d{2}$' and p_end_date ~ '^\d{4}-\d{2}-\d{2}$' then
    v_start_date := p_start_date::date;
    v_end_date := p_end_date::date;
    if v_end_date < v_start_date then
      v_end_date := v_start_date;
    end if;
  elsif v_period ~ '^(year_)?\d{4}$' then
    v_curr_year := regexp_replace(v_period, '^year_', '')::integer;
    v_start_date := make_date(v_curr_year, 1, 1);
    v_end_date := make_date(v_curr_year, 12, 31);
  elsif v_period = 'month' then
    v_start_date := v_month_start;
    v_end_date := v_month_end;
  elsif v_period = 'last_month' then
    v_start_date := (v_month_start - interval '1 month')::date;
    v_end_date := (v_month_start - interval '1 day')::date;
  elsif v_period = '30d' then
    v_start_date := v_wib_today - 29;
    v_end_date := v_wib_today;
  elsif v_period = '7d' then
    v_start_date := v_wib_today - 6;
    v_end_date := v_wib_today;
  elsif v_period = 'today' then
    v_start_date := v_wib_today;
    v_end_date := v_wib_today;
  elsif v_period = 'year' then
    v_start_date := make_date(v_curr_year, 1, 1);
    v_end_date := make_date(v_curr_year, 12, 31);
  end if;

  v_start_ts := case when v_start_date is not null then (v_start_date::timestamp at time zone 'Asia/Jakarta') else null end;
  v_end_ts := case when v_end_date is not null then ((v_end_date + 1)::timestamp at time zone 'Asia/Jakarta') else null end;

  select
    count(*)::bigint,
    count(*) filter (where t.status not in ('cancelled', 'draft') and t.type = 'income')::bigint,
    count(*) filter (where t.status = 'cancelled')::bigint,
    count(*) filter (where t.status not in ('cancelled', 'draft') and t.type = 'income')::bigint,
    0::bigint,
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' then greatest(0, coalesce(nullif(t.total_amount, 0), t.amount, 0) - coalesce(t.tax_amount, 0)) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' then
      case
        when coalesce(t.cost_total, 0) > 0 then t.cost_total
        when coalesce(t.unit_buy_price, 0) > 0 then t.unit_buy_price * greatest(coalesce(t.qty, 1), 1)
        else coalesce(nullif(m.buy_price, 0), m.hpp, 0) * greatest(coalesce(t.qty, 1), 1)
      end
    else 0 end), 0)
  into
    v_total_rows,
    v_active_count,
    v_void_count,
    v_income_count,
    v_expense_count,
    v_income_total,
    v_expense_total
  from public.transactions t
  left join lateral (
    select mi.buy_price, mi.hpp
    from public.menu_items mi
    where (t.menu_item_id is not null and mi.id = t.menu_item_id)
       or (t.menu_item_id is null and nullif(trim(coalesce(t.product_name, '')), '') is not null and lower(trim(mi.name)) = lower(trim(t.product_name)))
    limit 1
  ) m on coalesce(t.cost_total, 0) <= 0
  where t.status <> 'draft'
    and t.type = 'income'
    and coalesce(t.is_demo_seed, false) = false
    and (v_start_ts is null or t.transaction_date >= v_start_ts)
    and (v_end_ts is null or t.transaction_date < v_end_ts)
    and (v_type = 'all' or t.type = v_type)
    and (
      v_payment = 'all'
      or (v_payment = 'qris' and lower(trim(coalesce(t.payment_method, ''))) = 'qris')
      or (v_payment = 'cash' and lower(trim(coalesce(t.payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)'))
      or (v_payment = 'transfer' and lower(trim(coalesce(t.payment_method, ''))) not in ('qris', 'tunai', 'cash', 'tunai (laci kasir)'))
    )
    and (
      v_search = ''
      or t.description ilike '%' || v_search || '%'
      or coalesce(t.product_name, '') ilike '%' || v_search || '%'
      or coalesce(t.category, '') ilike '%' || v_search || '%'
      or coalesce(t.customer_name, '') ilike '%' || v_search || '%'
      or coalesce(t.invoice_number, '') ilike '%' || v_search || '%'
      or coalesce(t.receipt_number, '') ilike '%' || v_search || '%'
      or coalesce(t.transaction_code, '') ilike '%' || v_search || '%'
      or coalesce(t.cashier_name, '') ilike '%' || v_search || '%'
    );

  v_net_surplus := v_income_total - v_expense_total;
  v_avg_income := case when v_income_count > 0 then round(v_income_total / v_income_count) else 0 end;
  v_expense_ratio_pct := case when v_income_total > 0 then round((v_expense_total / v_income_total) * 100, 1) else 0 end;
  v_margin_percent := case when v_income_total > 0 then round((v_net_surplus / v_income_total) * 100, 1) else 0 end;

  return jsonb_build_object(
    'total_rows', v_total_rows,
    'active_count', v_active_count,
    'void_count', v_void_count,
    'income_count', v_income_count,
    'expense_count', v_expense_count,
    'income_total', round(v_income_total)::bigint,
    'expense_total', round(v_expense_total)::bigint,
    'cost_total', round(v_expense_total)::bigint,
    'hpp_total', round(v_expense_total)::bigint,
    'net_surplus', round(v_net_surplus)::bigint,
    'product_profit', round(v_net_surplus)::bigint,
    'product_profit_margin_pct', v_margin_percent,
    'avg_income', round(v_avg_income)::bigint,
    'expense_ratio_pct', v_expense_ratio_pct,
    'margin_percent', v_margin_percent
  );
end;
$$;

revoke execute on function public.get_transaction_history_kpis(text, text, text, text, text, text) from PUBLIC;
grant execute on function public.get_transaction_history_kpis(text, text, text, text, text, text) to authenticated;

-- Aktifkan Supabase Realtime secara idempoten pada public.transactions, public.inventory_items & public.menu_items
do $$
declare
  rt_tbl text;
  live_tables text[] := array['customers', 'transactions', 'transaction_items', 'financial_adjustments', 'inventory_items', 'menu_items'];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach rt_tbl in array live_tables loop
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

create table if not exists public.cash_register_shifts (
  id integer primary key default 1 check (id = 1),
  shift_id text,
  opening_cash_balance bigint,
  include_prior_baseline boolean not null default true,
  cashier_id text,
  cashier_name text,
  drawer_code text default 'Laci #01',
  opened_at timestamptz,
  opening_note text,
  history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cash_register_shifts_updated_at on public.cash_register_shifts;
create trigger trg_cash_register_shifts_updated_at
  before update on public.cash_register_shifts
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. KEUANGAN & KOREKSI CATATAN KEUANGAN (AUDIT TRAIL)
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

-- ============================================================================
-- 7. PUSAT BANTUAN, TIKET DUKUNGAN, NOTIFIKASI & AUDIT LOG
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

-- Fungsi auto-hapus notifikasi > 30 hari & menjaga maksimal 50 baris terbaru
create or replace function public.cleanup_old_read_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted_age integer := 0;
  v_deleted_cap integer := 0;
begin
  delete from public.store_notifications
  where created_at < now() - interval '30 days';
  get diagnostics v_deleted_age = row_count;

  delete from public.store_notifications
  where id in (
    select id
    from public.store_notifications
    order by created_at desc, id desc
    offset 50
  );
  get diagnostics v_deleted_cap = row_count;

  return v_deleted_age + v_deleted_cap;
end;
$$;

revoke execute on function public.cleanup_old_read_notifications() from PUBLIC;
grant execute on function public.cleanup_old_read_notifications() to authenticated;

-- RPC bersih notifikasi toko untuk tombol "Bersihkan" di UI (hanya member toko aktif)
create or replace function public.clear_store_notifications(
  p_ids uuid[] default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_role text;
  v_deleted integer := 0;
begin
  if v_caller_uid is null or not (select private.is_active_store_member()) then
    raise exception 'Sesi pengguna tidak valid.' using errcode = '42501';
  end if;

  select p.role_id into v_role
  from public.profiles p
  where p.id = v_caller_uid
  limit 1;

  delete from public.store_notifications n
  where (p_ids is null or n.id = any(p_ids))
    and (
      v_role = 'owner'
      or n.target_roles is null
      or cardinality(n.target_roles) = 0
      or v_role = any(n.target_roles)
    );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function public.clear_store_notifications(uuid[]) from PUBLIC;
grant execute on function public.clear_store_notifications(uuid[]) to authenticated;

-- Bersihkan notifikasi rutin lama ('Transaksi Tercatat') & jalankan retensi awal
delete from public.store_notifications
where title = 'Transaksi Tercatat'
   or dedup_key like 'trx-recorded-%'
   or dedup_key like 'trx-pending-%';

select public.cleanup_old_read_notifications();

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

-- Trigger notifikasi transaksi: HANYA untuk pembatalan (Void) agar bebas spam transaksi rutin
create or replace function public.notify_on_transaction_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_amount_fmt text;
  v_pay_label text;
  v_customer_or_desc text;
  v_reason text;
begin
  if coalesce(new.is_demo_seed, false) or coalesce(new.is_historical_import, false) then
    return new;
  end if;

  if new.status = 'cancelled'
     and (tg_op = 'INSERT' or old.status is distinct from 'cancelled') then
    v_code := coalesce(
      nullif(trim(new.invoice_number), ''),
      nullif(trim(new.transaction_code), ''),
      nullif(trim(new.receipt_number), ''),
      new.id
    );
    v_amount_fmt := replace(trim(to_char(coalesce(new.total_amount, new.amount, 0), 'FM999,999,999,999')), ',', '.');
    v_pay_label := coalesce(
      nullif(trim(replace(coalesce(new.payment_label, ''), ' (Laci Kasir)', '')), ''),
      case
        when lower(trim(coalesce(new.payment_method, ''))) = 'qris' then 'QRIS'
        when new.payment_method = 'Transfer' then 'Transfer Bank'
        else 'Tunai'
      end
    );
    v_customer_or_desc := coalesce(nullif(trim(new.customer_name), ''), nullif(trim(new.description), ''), 'Pelanggan');
    v_reason := nullif(trim(coalesce(new.void_reason, '')), '');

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
      'Transaksi Dibatalkan (Void): ' || v_code,
      'Nota ' || v_customer_or_desc || ' (Rp ' || v_amount_fmt || ' • ' || v_pay_label || ') dibatalkan.' ||
        case when v_reason is not null then ' Alasan: ' || v_reason else '' end,
      'void',
      new.id,
      '/riwayat-transaksi',
      array['owner', 'cashier']::text[],
      'trx-void-' || new.id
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

-- Trigger notifikasi khusus Owner saat ada akun staf baru menunggu aktivasi
create or replace function public.notify_on_pending_staff_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dedup_key text := 'pending-user-' || new.id::text;
  v_is_pending boolean := false;
  v_name text;
  v_email text;
begin
  v_is_pending := (
    coalesce(new.role_id, 'cashier') <> 'owner'
    and (
      new.email_confirmed_at is null
      or lower(trim(coalesce(new.status, ''))) in ('pending', 'menunggu aktif')
    )
  );

  if v_is_pending then
    v_name := coalesce(nullif(trim(new.full_name), ''), 'Staf baru');
    v_email := nullif(trim(coalesce(new.email, '')), '');

    insert into public.store_notifications (
      title,
      message,
      type,
      reference_id,
      target_route,
      target_roles,
      dedup_key,
      is_read,
      read_at
    )
    values (
      'Akun Staf Baru Menunggu Aktif',
      v_name || case when v_email is not null then ' (' || v_email || ')' else '' end || ' menunggu aktivasi dari Owner.',
      'staff_pending',
      new.id::text,
      '/kelola-hak-akses',
      array['owner']::text[],
      v_dedup_key,
      false,
      null
    )
    on conflict (dedup_key) where dedup_key is not null
    do update set
      title = excluded.title,
      message = excluded.message,
      type = 'staff_pending',
      target_route = '/kelola-hak-akses',
      target_roles = array['owner']::text[],
      is_read = false,
      read_at = null,
      created_at = now();
  elsif new.email_confirmed_at is not null
        and coalesce(new.status, 'active') = 'active'
        and coalesce(new.is_active, true) = true then
    update public.store_notifications
       set is_read = true,
           read_at = coalesce(read_at, now())
     where is_read = false
       and dedup_key = v_dedup_key;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_pending_staff_notification on public.profiles;
create trigger trg_profiles_pending_staff_notification
  after insert or update of email_confirmed_at, status, is_active on public.profiles
  for each row execute function public.notify_on_pending_staff_profile();

-- Trigger notifikasi otomatis saat stok produk (menu_items) menipis/habis & auto-selesai saat di-restok
create or replace function public.notify_on_menu_item_low_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_notif_prefs jsonb := '{}'::jsonb;
  v_low_stock_enabled boolean := true;
  v_stock integer := greatest(0, coalesce(new.stock, new.stock_qty, 0));
  v_old_stock integer := greatest(0, coalesce(old.stock, old.stock_qty, 0));
  v_min_stock integer := greatest(0, coalesce(new.min_stock, 0));
  v_unit text := coalesce(nullif(trim(new.unit), ''), 'pcs');
  v_dedup_key text := 'menu-low-stock-' || new.id;
  v_title text;
  v_message text;
  v_existing_unread_id uuid;
begin
  -- Auto-selesai jika stok kembali aman (> min_stock) atau produk nonaktif / tidak dilacak
  if coalesce(new.is_active, true) = false
     or coalesce(new.sales_type, 'ready') = 'inactive'
     or coalesce(new.track_stock, true) = false
     or v_min_stock <= 0
     or v_stock > v_min_stock then
    update public.store_notifications
    set is_read = true,
        read_at = coalesce(read_at, now())
    where is_read = false
      and (
        dedup_key = v_dedup_key
        or (type = 'stock' and reference_id = new.id)
      );
    return new;
  end if;

  select coalesce(notifications, '{}'::jsonb)
  into v_notif_prefs
  from public.store_settings
  where id = 1
  limit 1;

  v_low_stock_enabled := coalesce((v_notif_prefs ->> 'lowStock')::boolean, true);
  if not v_low_stock_enabled then
    return new;
  end if;

  if v_stock <= 0 then
    v_title := 'Stok Habis: ' || new.name;
    v_message := new.name || ' habis (0 ' || v_unit || '). Segera restok.';
  else
    v_title := 'Stok Menipis: ' || new.name;
    v_message := new.name || ' tersisa ' || v_stock::text || ' ' || v_unit || ' (Min ' || v_min_stock::text || ').';
  end if;

  -- Cek notifikasi stok menipis/habis yang belum dibaca untuk produk yang sama
  select id
  into v_existing_unread_id
  from public.store_notifications
  where is_read = false
    and (
      dedup_key = v_dedup_key
      or (type = 'stock' and reference_id = new.id)
    )
  order by created_at desc
  limit 1;

  if v_existing_unread_id is not null then
    update public.store_notifications
    set title = v_title,
        message = v_message,
        dedup_key = v_dedup_key,
        target_route = '/menu-inventaris',
        created_at = now()
    where id = v_existing_unread_id;
  elsif tg_op = 'INSERT' or v_stock < v_old_stock or v_old_stock > v_min_stock then
    insert into public.store_notifications (
      title,
      message,
      type,
      reference_id,
      target_route,
      target_roles,
      dedup_key,
      is_read,
      read_at
    )
    values (
      v_title,
      v_message,
      'stock',
      new.id,
      '/menu-inventaris',
      array['owner', 'cashier']::text[],
      v_dedup_key,
      false,
      null
    )
    on conflict (dedup_key) where dedup_key is not null
    do update set
      title = excluded.title,
      message = excluded.message,
      type = 'stock',
      reference_id = excluded.reference_id,
      target_route = '/menu-inventaris',
      is_read = false,
      read_at = null,
      created_at = now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_menu_items_low_stock_notification on public.menu_items;
create trigger trg_menu_items_low_stock_notification
  after insert or update of stock, stock_qty, min_stock, is_active, track_stock, sales_type on public.menu_items
  for each row execute function public.notify_on_menu_item_low_stock();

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
      array['owner', 'cashier']::text[]
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_inventory_items_low_stock_notification on public.inventory_items;
create trigger trg_inventory_items_low_stock_notification
  after insert or update of quantity on public.inventory_items
  for each row execute function public.notify_on_low_stock();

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
-- 8. HELPER RLS & ROW LEVEL SECURITY (RLS) POLICIES (SINGLE-STORE, 2 ROLE)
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
      and role_id = 'owner'
  );
$$;

revoke execute on function public.get_my_role() from PUBLIC;
grant execute on function public.get_my_role() to authenticated;
revoke execute on function public.is_admin_or_owner() from PUBLIC;
grant execute on function public.is_admin_or_owner() to authenticated;

-- Helper RBAC: memeriksa apakah user aktif memiliki hak kelola akun & izin (Owner atau staff_management)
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

-- Aktifkan Supabase Realtime secara idempoten pada tabel RBAC & pengaturan toko
do $$
declare
  rt_tbl text;
  rbac_tables text[] := array['profiles', 'roles', 'store_settings'];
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

-- Aktifkan RLS di seluruh tabel aktif
alter table public.document_sequences enable row level security;
alter table public.store_settings enable row level security;
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_custom_categories enable row level security;
alter table public.recipes enable row level security;
alter table public.stock_movements enable row level security;
alter table public.transaction_categories enable row level security;
alter table public.customers enable row level security;
alter table public.sellers enable row level security;
alter table public.transactions enable row level security;
alter table public.cash_register_shifts enable row level security;
alter table public.financial_adjustments enable row level security;
alter table public.financial_account_overrides enable row level security;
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
grant select on public.monthly_finance_summary to authenticated;
revoke all on all tables in schema public from anon;
grant insert on public.support_tickets to anon;

-- Policies: profiles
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

-- Policies: help_preferences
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

-- Policies: support_tickets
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

-- Policies: document_sequences
drop policy if exists "document_sequences_select_auth" on public.document_sequences;
create policy "document_sequences_select_auth" on public.document_sequences
  for select to authenticated
  using ((select private.is_active_store_member()));

-- Policies: store_settings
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

-- Policies: roles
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

-- Policies: store_notifications (RBAC filter per target_roles: owner & cashier)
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
    'inventory_custom_categories',
    'recipes',
    'transaction_categories',
    'transactions',
    'transaction_items',
    'cash_register_shifts',
    'financial_adjustments',
    'financial_account_overrides',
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

-- Policies khusus menu_items & inventory_items: semua anggota aktif boleh SELECT, Owner kelola CRUD; Kasir ubah stok via RPC SECURITY DEFINER
do $$
declare
  catalog_tbl text;
  catalog_tables text[] := array['menu_items', 'inventory_items'];
begin
  foreach catalog_tbl in array catalog_tables loop
    execute format('drop policy if exists %I on public.%I', catalog_tbl || '_select_auth', catalog_tbl);
    execute format('drop policy if exists %I on public.%I', catalog_tbl || '_insert_auth', catalog_tbl);
    execute format('drop policy if exists %I on public.%I', catalog_tbl || '_update_auth', catalog_tbl);
    execute format('drop policy if exists %I on public.%I', catalog_tbl || '_delete_auth', catalog_tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.is_active_store_member()))',
      catalog_tbl || '_select_auth', catalog_tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select public.is_admin_or_owner()))',
      catalog_tbl || '_insert_auth', catalog_tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select public.is_admin_or_owner())) with check ((select public.is_admin_or_owner()))',
      catalog_tbl || '_update_auth', catalog_tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select public.is_admin_or_owner()))',
      catalog_tbl || '_delete_auth', catalog_tbl
    );
  end loop;
end;
$$;

-- Policies khusus stock_movements: semua anggota aktif boleh SELECT & INSERT log mutasi, Owner boleh UPDATE/DELETE
drop policy if exists "stock_movements_select_auth" on public.stock_movements;
create policy "stock_movements_select_auth" on public.stock_movements
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "stock_movements_insert_auth" on public.stock_movements;
create policy "stock_movements_insert_auth" on public.stock_movements
  for insert to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "stock_movements_update_auth" on public.stock_movements;
create policy "stock_movements_update_auth" on public.stock_movements
  for update to authenticated
  using ((select public.is_admin_or_owner()))
  with check ((select public.is_admin_or_owner()));

drop policy if exists "stock_movements_delete_auth" on public.stock_movements;
create policy "stock_movements_delete_auth" on public.stock_movements
  for delete to authenticated
  using ((select public.is_admin_or_owner()));

-- Policies khusus customers: Owner & Kasir kelola daftar/tambah/edit pelanggan; hapus dibatasi ke Owner
drop policy if exists "customers_select_auth" on public.customers;
create policy "customers_select_auth" on public.customers
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "customers_insert_auth" on public.customers;
create policy "customers_insert_auth" on public.customers
  for insert to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "customers_update_auth" on public.customers;
create policy "customers_update_auth" on public.customers
  for update to authenticated
  using ((select private.is_active_store_member()))
  with check ((select private.is_active_store_member()));

drop policy if exists "customers_delete_admin" on public.customers;
create policy "customers_delete_admin" on public.customers
  for delete to authenticated
  using ((select public.is_admin_or_owner()));

-- Policies khusus sellers: Owner & Kasir kelola daftar/tambah/edit seller; hapus dibatasi ke Owner
drop policy if exists "sellers_select_auth" on public.sellers;
create policy "sellers_select_auth" on public.sellers
  for select to authenticated
  using ((select private.is_active_store_member()));

drop policy if exists "sellers_insert_auth" on public.sellers;
create policy "sellers_insert_auth" on public.sellers
  for insert to authenticated
  with check ((select private.is_active_store_member()));

drop policy if exists "sellers_update_auth" on public.sellers;
create policy "sellers_update_auth" on public.sellers
  for update to authenticated
  using ((select private.is_active_store_member()))
  with check ((select private.is_active_store_member()));

drop policy if exists "sellers_delete_admin" on public.sellers;
create policy "sellers_delete_admin" on public.sellers
  for delete to authenticated
  using ((select public.is_admin_or_owner()));

-- ============================================================================
-- 9. INISIALISASI 2 ROLE RBAC, STORE_SETTINGS TUNGGAL & SINKRONISASI PROFIL
-- ============================================================================
do $$
declare
  v_has_owner boolean := false;
begin
  insert into public.roles (id, label_id, label_en, desc_id, desc_en, capabilities)
  values
    (
      'owner',
      'Owner',
      'Owner',
      'Akses penuh seluruh operasional toko, laporan keuangan, pengaturan toko, dan hak akses.',
      'Full access across store operations, financial reports, store settings, and access control.',
      '{"view":true,"create":true,"update":true,"archive":true,"export":true,"financial_access":true,"staff_management":true}'::jsonb
    ),
    (
      'cashier',
      'Kasir',
      'Cashier',
      'Mencatat transaksi kasir, melihat riwayat transaksi, dan melihat menu/stok bahan.',
      'Records POS transactions, views history, and inspects menu & inventory.',
      '{"view":true,"create":true,"update":false,"archive":false,"export":false,"financial_access":false,"staff_management":false}'::jsonb
    )
  on conflict (id) do update
    set label_id = excluded.label_id,
        label_en = excluded.label_en,
        desc_id = excluded.desc_id,
        desc_en = excluded.desc_en,
        capabilities = excluded.capabilities;

  insert into public.store_settings (id)
  values (1)
  on conflict (id) do nothing;

  -- Upsert idempoten 5 produk utama asli PumpkinutFood (hanya isi HPP/stok bila masih 0)
  insert into public.menu_items (
    id, name, type, category, category_id, selling_price, hpp, stock, stock_qty, min_stock, unit, track_stock, sales_type, is_active, catalog_order
  )
  values
    ('AUTO', 'Brownies', 'menu', 'Penjualan Brownies', 'Penjualan Brownies', 18500, 11100, 30, 30, 10, 'pcs', true, 'ready', true, 1),
    ('AUTO', 'Eggroll', 'menu', 'Penjualan Eggroll', 'Penjualan Eggroll', 18000, 10800, 45, 45, 15, 'pcs', true, 'ready', true, 2),
    ('AUTO', 'Kecimpring', 'menu', 'Penjualan Kecimpring', 'Penjualan Kecimpring', 16500, 9900, 25, 25, 10, 'pcs', true, 'ready', true, 3),
    ('AUTO', 'Opak', 'menu', 'Penjualan Opak', 'Penjualan Opak', 13500, 8100, 20, 20, 10, 'pcs', true, 'ready', true, 4),
    ('AUTO', 'Stik', 'menu', 'Penjualan Stik', 'Penjualan Stik', 13500, 8100, 25, 25, 10, 'pcs', true, 'ready', true, 5)
  on conflict (name) do update
    set type = 'menu',
        category = excluded.category,
        category_id = excluded.category_id,
        selling_price = excluded.selling_price,
        hpp = case when coalesce(public.menu_items.hpp, 0) = 0 then excluded.hpp else public.menu_items.hpp end,
        stock = case when coalesce(public.menu_items.stock, public.menu_items.stock_qty, 0) = 0 then excluded.stock else coalesce(public.menu_items.stock, public.menu_items.stock_qty, 0) end,
        stock_qty = case when coalesce(public.menu_items.stock, public.menu_items.stock_qty, 0) = 0 then excluded.stock else coalesce(public.menu_items.stock, public.menu_items.stock_qty, 0) end,
        min_stock = case when coalesce(public.menu_items.min_stock, 0) = 0 then excluded.min_stock else public.menu_items.min_stock end,
        unit = coalesce(nullif(trim(public.menu_items.unit), ''), excluded.unit),
        track_stock = true,
        is_active = true,
        catalog_order = excluded.catalog_order;

  update public.stock_movements
  set item_type = coalesce(nullif(trim(item_type), ''), case when menu_item_id is not null then 'menu' else 'ingredient' end),
      item_id = coalesce(nullif(trim(item_id), ''), menu_item_id, inventory_item_id),
      change_qty = case when change_qty = 0 and stock_after <> stock_before then (stock_after - stock_before) else change_qty end
  where item_id is null or item_type is null or (change_qty = 0 and stock_after <> stock_before);

  -- Sinkronkan kategori transaksi resmi (1 Kategori Penjualan + 6 Pengeluaran)
  delete from public.transaction_categories
  where type = 'income' and id <> 'Penjualan Produk';

  insert into public.transaction_categories (id, type, label_id, label_en, badge_id, badge_en, icon, is_custom)
  values
    ('Penjualan Produk', 'income', 'Penjualan Produk', 'Product Sales', 'Penjualan Produk', 'Product Sales', 'ShoppingBag', false),
    ('Bahan Baku', 'expense', 'Bahan Baku', 'Raw Materials', 'Bahan Baku', 'Raw Materials', 'ShoppingCart', false),
    ('Kemasan', 'expense', 'Kemasan', 'Packaging', 'Kemasan', 'Packaging', 'Package', false),
    ('Upah Karyawan', 'expense', 'Upah Karyawan', 'Employee Wages', 'Upah Karyawan', 'Employee Wages', 'Users', false),
    ('Listrik & Gas', 'expense', 'Listrik & Gas', 'Electricity & Gas', 'Listrik & Gas', 'Electricity & Gas', 'Zap', false),
    ('Ongkir & Biaya Platform', 'expense', 'Ongkir & Biaya Platform', 'Shipping & Platform Fees', 'Ongkir & Platform', 'Shipping & Platform', 'Truck', false),
    ('Lain-lain', 'expense', 'Lain-lain', 'Miscellaneous', 'Lain-lain', 'Miscellaneous', 'FileText', false)
  on conflict (id) do update
    set type = excluded.type,
        label_id = excluded.label_id,
        label_en = excluded.label_en,
        badge_id = excluded.badge_id,
        badge_en = excluded.badge_en,
        icon = excluded.icon,
        is_custom = false;

  update public.transactions
  set subtotal_amount = case when coalesce(subtotal_amount, 0) = 0 then coalesce(total_amount, amount, 0) else subtotal_amount end,
      total_amount = case when coalesce(total_amount, 0) = 0 then coalesce(amount, 0) else total_amount end,
      tahun = extract(year from (transaction_date at time zone 'Asia/Jakarta')::date)::integer,
      bulan = extract(month from (transaction_date at time zone 'Asia/Jakarta')::date)::integer,
      periode = to_char((transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM'),
      nama_hari = case extract(isodow from (transaction_date at time zone 'Asia/Jakarta')::date)::integer
        when 1 then 'Senin'
        when 2 then 'Selasa'
        when 3 then 'Rabu'
        when 4 then 'Kamis'
        when 5 then 'Jumat'
        when 6 then 'Sabtu'
        else 'Minggu'
      end,
      is_akhir_pekan = (extract(isodow from (transaction_date at time zone 'Asia/Jakarta')::date)::integer in (6, 7))
  where periode is null or coalesce(total_amount, 0) = 0;

  select exists (select 1 from public.profiles where role_id = 'owner') into v_has_owner;

  insert into public.profiles (id, full_name, email, role_id, status, is_active, last_login_at, email_confirmed_at)
  select
    u.id,
    coalesce(
      nullif(regexp_replace(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '\s+', ' ', 'g'), ''),
      nullif(regexp_replace(trim(coalesce(u.raw_user_meta_data ->> 'name', '')), '\s+', ' ', 'g'), ''),
      nullif(
        initcap(
          trim(
            regexp_replace(
              split_part(lower(trim(coalesce(u.email, ''))), '@', 1),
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
    nullif(lower(trim(coalesce(u.email, ''))), ''),
    case
      when (not v_has_owner) and u.id = (select id from auth.users order by created_at asc limit 1) then 'owner'
      when lower(coalesce(u.raw_app_meta_data ->> 'created_via', '')) = 'admin_manage_users'
           and lower(coalesce(u.raw_user_meta_data ->> 'role_id', u.raw_user_meta_data ->> 'role', '')) = 'owner' then 'owner'
      else 'cashier'
    end,
    'active',
    true,
    u.last_sign_in_at,
    u.email_confirmed_at
  from auth.users u
  where not exists (
    select 1
    from public.profiles p
    where p.id = u.id
       or (
         nullif(lower(trim(coalesce(u.email, ''))), '') is not null
         and lower(trim(coalesce(p.email, ''))) = lower(trim(coalesce(u.email, '')))
       )
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        full_name = case
          when nullif(trim(public.profiles.full_name), '') is null then excluded.full_name
          else public.profiles.full_name
        end,
        status = coalesce(public.profiles.status, excluded.status, 'active'),
        is_active = coalesce(public.profiles.is_active, excluded.is_active, true),
        last_login_at = coalesce(public.profiles.last_login_at, excluded.last_login_at),
        email_confirmed_at = coalesce(public.profiles.email_confirmed_at, excluded.email_confirmed_at);

  update public.profiles p
     set email_confirmed_at = u.email_confirmed_at
    from auth.users u
   where p.id = u.id
     and u.email_confirmed_at is not null
     and p.email_confirmed_at is distinct from u.email_confirmed_at;
end;
$$;

-- Storage bucket publik untuk foto produk menu (maks 2 MB, JPG/PNG/WebP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'product-images');

drop policy if exists "product_images_owner_insert" on storage.objects;
create policy "product_images_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (select public.is_admin_or_owner())
  );

drop policy if exists "product_images_owner_update" on storage.objects;
create policy "product_images_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select public.is_admin_or_owner())
  )
  with check (
    bucket_id = 'product-images'
    and (select public.is_admin_or_owner())
  );

drop policy if exists "product_images_owner_delete" on storage.objects;
create policy "product_images_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select public.is_admin_or_owner())
  );

-- Segarkan schema cache PostgREST setelah migrasi kolom
notify pgrst, 'reload schema';
