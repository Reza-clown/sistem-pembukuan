-- ============================================================================
-- Migration: Redesign Panel Catat Transaksi (POS), Pembayaran QRIS, Pajak PPN,
--            Draft Transaksi (Tanpa Potong Stok), Detail Item & Realtime Sync
-- Jalankan file ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. PENGATURAN TOKO: Pajak Penjualan (PPN) & Gambar QRIS Toko
alter table public.store_settings
  add column if not exists tax_enabled boolean not null default false,
  add column if not exists tax_rate numeric(5,2) not null default 11.00,
  add column if not exists qris_image_url text;

alter table public.store_settings
  drop constraint if exists store_settings_tax_rate_check,
  add constraint store_settings_tax_rate_check
    check (tax_rate >= 0 and tax_rate <= 100);

-- 2. TABEL TRANSAKSI: Kolom POS Baru, Metode QRIS/Tunai/Transfer, Draft & Kembalian
alter table public.transactions
  add column if not exists sales_channel text,
  add column if not exists customer_name text,
  add column if not exists subtotal numeric not null default 0,
  add column if not exists discount_amount numeric not null default 0,
  add column if not exists tax_rate numeric not null default 0,
  add column if not exists tax_amount numeric not null default 0,
  add column if not exists total_amount numeric not null default 0,
  add column if not exists amount_paid numeric not null default 0,
  add column if not exists change_amount numeric not null default 0,
  add column if not exists payment_ref text,
  add column if not exists notes text,
  add column if not exists status text not null default 'completed';

-- Backfill aman untuk data transaksi lama agar tidak ada NULL yang memicu error
update public.transactions
set
  sales_channel = coalesce(nullif(trim(sales_channel), ''), channel),
  subtotal = case
    when coalesce(subtotal, 0) = 0 then coalesce(nullif(subtotal_amount, 0), coalesce(total_amount, amount, 0) + coalesce(discount_amount, 0))
    else subtotal
  end,
  subtotal_amount = case
    when coalesce(subtotal_amount, 0) = 0 then coalesce(nullif(subtotal, 0), coalesce(total_amount, amount, 0) + coalesce(discount_amount, 0))
    else subtotal_amount
  end,
  tax_rate = coalesce(tax_rate, 0),
  tax_amount = coalesce(tax_amount, 0),
  total_amount = case
    when coalesce(total_amount, 0) = 0 then coalesce(amount, 0)
    else total_amount
  end,
  amount_paid = case
    when coalesce(amount_paid, 0) = 0 and coalesce(status, 'completed') <> 'draft' then coalesce(total_amount, amount, 0)
    else coalesce(amount_paid, 0)
  end,
  change_amount = coalesce(change_amount, 0),
  payment_ref = coalesce(nullif(trim(payment_ref), ''), nullif(trim(payment_reference), ''), nullif(trim(reference_code), ''))
where sales_channel is null
   or coalesce(subtotal, 0) = 0
   or coalesce(total_amount, 0) = 0
   or amount_paid is null
   or change_amount is null
   or tax_amount is null;

-- Izinkan payment_method: qris, cash/Tunai, transfer/Transfer, serta ShopeePay/Transfer Shopee (historis)
alter table public.transactions
  drop constraint if exists transactions_payment_method_check;

alter table public.transactions
  add constraint transactions_payment_method_check
    check (
      lower(trim(coalesce(payment_method, ''))) in (
        'qris',
        'cash',
        'tunai',
        'transfer',
        'shopeepay/transfer shopee'
      )
    );

-- Perbarui constraint status agar mendukung: completed, draft, pending, cancelled
do $$
declare
  v_conname text;
begin
  for v_conname in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.transactions'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ~* '\mstatus\M'
      and pg_get_constraintdef(c.oid) not ilike '%payment_status%'
      and pg_get_constraintdef(c.oid) not ilike '%settlement_status%'
  loop
    execute format('alter table public.transactions drop constraint if exists %I', v_conname);
  end loop;
end;
$$;

alter table public.transactions
  add constraint transactions_status_check
    check (status in ('completed', 'draft', 'pending', 'cancelled'));

create index if not exists idx_transactions_status_date
  on public.transactions(status, transaction_date desc);

-- 3. TABEL DETAIL ITEM TRANSAKSI (transaction_items) + KOLOM item_note
create table if not exists public.transaction_items (
  id text primary key,
  transaction_id text not null references public.transactions(id) on delete cascade,
  menu_item_id text references public.menu_items(id) on delete set null,
  product_name text not null,
  qty integer not null default 1 check (qty > 0),
  unit_price numeric not null default 0 check (unit_price >= 0),
  line_subtotal numeric not null default 0 check (line_subtotal >= 0),
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  item_note text,
  created_at timestamptz not null default now()
);

alter table public.transaction_items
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

-- 4. TRIGGER SINKRONISASI KOLOM TRANSAKSI (KOMPATIBEL LAMA & BARU)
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

  -- Sinkronkan channel <-> sales_channel
  if new.sales_channel is null and new.channel is not null then
    new.sales_channel := new.channel;
  elsif new.channel is null and new.sales_channel is not null then
    new.channel := new.sales_channel;
  end if;

  -- Sinkronkan total_amount <-> amount
  if coalesce(new.total_amount, 0) = 0 and coalesce(new.amount, 0) > 0 then
    new.total_amount := new.amount;
  elsif coalesce(new.amount, 0) = 0 and coalesce(new.total_amount, 0) > 0 then
    new.amount := new.total_amount;
  end if;

  -- Sinkronkan subtotal <-> subtotal_amount
  if coalesce(new.subtotal, 0) = 0 and coalesce(new.subtotal_amount, 0) > 0 then
    new.subtotal := new.subtotal_amount;
  elsif coalesce(new.subtotal_amount, 0) = 0 and coalesce(new.subtotal, 0) > 0 then
    new.subtotal_amount := new.subtotal;
  elsif coalesce(new.subtotal, 0) = 0 and coalesce(new.subtotal_amount, 0) = 0 and coalesce(new.total_amount, 0) > 0 then
    new.subtotal := greatest(0, new.total_amount - coalesce(new.tax_amount, 0) + coalesce(new.discount_amount, 0));
    new.subtotal_amount := new.subtotal;
  end if;

  new.tax_rate := coalesce(new.tax_rate, 0);
  new.tax_amount := coalesce(new.tax_amount, 0);
  new.amount_paid := coalesce(new.amount_paid, 0);
  new.change_amount := coalesce(new.change_amount, 0);

  -- Sinkronkan payment_ref <-> payment_reference <-> reference_code
  if new.payment_ref is null then
    new.payment_ref := coalesce(new.payment_reference, new.reference_code);
  end if;
  if new.reference_code is null then
    new.reference_code := coalesce(new.payment_ref, new.payment_reference);
  end if;
  if new.payment_reference is null then
    new.payment_reference := coalesce(new.payment_ref, new.reference_code);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_transactions_populate_calendar on public.transactions;
create trigger trg_transactions_populate_calendar
  before insert or update on public.transactions
  for each row execute function public.populate_transaction_calendar_fields();

-- 5. INTEGRITAS STOK: Tolak pengurangan stok via adjust_menu_stock jika transaksi berstatus draft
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
  v_ref_status text;
begin
  if auth.uid() is not null and not private.is_active_store_member() then
    raise exception 'Akses ditolak: akun tidak aktif.';
  end if;

  -- Guard keras: transaksi berstatus draft TIDAK BOLEH memotong stok
  if nullif(trim(coalesce(p_reference_id, '')), '') is not null and coalesce(p_movement_type, '') = 'sale_out' then
    select status into v_ref_status
    from public.transactions
    where id = trim(p_reference_id)
    limit 1;

    if v_ref_status = 'draft' then
      select * into v_item from public.menu_items where id = p_menu_item_id;
      v_before := greatest(0, coalesce(v_item.stock, v_item.stock_qty, 0));
      return jsonb_build_object(
        'skipped', true,
        'reason', 'draft_transaction_does_not_deduct_stock',
        'menu_item', case when v_item.id is not null then to_jsonb(v_item) else null end,
        'movement', null,
        'stock_before', v_before,
        'stock_after', v_before,
        'change_qty', 0
      );
    end if;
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

-- 6. PERBARUI TRIGGER NOTIFIKASI, VIEW & RPC AGAR MENGECUALIKAN DRAFT DAN MENDUKUNG QRIS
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
  v_pm_lower text;
begin
  if coalesce(new.is_demo_seed, false)
     or coalesce(new.is_historical_import, false)
     or new.status = 'draft' then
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
  v_amount_fmt := replace(trim(to_char(coalesce(new.total_amount, new.amount, 0), 'FM999,999,999,999')), ',', '.');
  v_pm_lower := lower(trim(coalesce(new.payment_method, '')));
  v_pay_label := coalesce(
    nullif(trim(new.payment_label), ''),
    case
      when v_pm_lower = 'qris' then 'QRIS'
      when v_pm_lower in ('shopeepay/transfer shopee', 'shopee') then 'ShopeePay / Transfer Shopee'
      when v_pm_lower = 'transfer' then 'Transfer Bank'
      else 'Tunai (Laci Kasir)'
    end
  );
  v_customer_or_desc := coalesce(nullif(trim(new.customer_name), ''), nullif(trim(new.description), ''), 'Pelanggan');

  if (new.status = 'pending' or lower(coalesce(new.payment_status, 'Lunas')) in ('pending', 'unpaid', 'awaiting_verification'))
     and (tg_op = 'INSERT' or (old.status is distinct from 'pending' and lower(coalesce(old.payment_status, 'Lunas')) not in ('pending', 'unpaid', 'awaiting_verification')))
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
      array['owner', 'cashier']::text[],
      'trx-pending-' || new.id
    )
    on conflict (dedup_key) where dedup_key is not null do nothing;

  elsif new.type = 'income'
     and new.status = 'completed'
     and lower(coalesce(new.payment_status, 'Lunas')) not in ('pending', 'unpaid', 'awaiting_verification')
     and (tg_op = 'INSERT' or old.status is distinct from 'completed' or old.payment_status is distinct from new.payment_status)
     and ((v_pm_lower not in ('tunai', 'cash') and v_bank_enabled) or (v_pm_lower in ('tunai', 'cash') and v_new_trx_enabled)) then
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
      array['owner', 'cashier']::text[],
      'trx-recorded-' || new.id
    )
    on conflict (dedup_key) where dedup_key is not null do nothing;
  end if;

  return new;
end;
$$;

create or replace view public.monthly_finance_summary
with (security_invoker = true)
as
select
  periode,
  tahun,
  bulan,
  to_char(to_date(periode || '-01', 'YYYY-MM-DD'), 'Mon YYYY') as bulan_label,
  coalesce(sum(case when type = 'income' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)::numeric as total_pemasukan,
  coalesce(sum(case when type = 'expense' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)::numeric as total_pengeluaran,
  (
    coalesce(sum(case when type = 'income' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)
    - coalesce(sum(case when type = 'expense' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)
  )::numeric as laba_rugi,
  coalesce(
    round(
      (
        (
          coalesce(sum(case when type = 'income' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)
          - coalesce(sum(case when type = 'expense' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)
        )::numeric
        / nullif(sum(case when type = 'income' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)::numeric
      ) * 100,
      2
    ),
    0
  ) as profit_margin_persen,
  count(*) filter (where type = 'income' and status not in ('cancelled', 'draft'))::integer as jumlah_transaksi_penjualan,
  count(*) filter (where type = 'expense' and status not in ('cancelled', 'draft'))::integer as jumlah_transaksi_pengeluaran,
  count(*) filter (where status not in ('cancelled', 'draft'))::integer as total_transaksi
from public.transactions
where periode is not null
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
    count(*) filter (where status <> 'draft')::bigint as total_rows,
    coalesce(sum(case when type = 'income' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)::numeric as total_income,
    coalesce(sum(case when type = 'expense' and status not in ('cancelled', 'draft') then coalesce(total_amount, amount, 0) else 0 end), 0)::numeric as total_expense,
    count(*) filter (where type = 'income' and status not in ('cancelled', 'draft'))::bigint as income_count,
    count(*) filter (where type = 'expense' and status not in ('cancelled', 'draft'))::bigint as expense_count,
    count(*) filter (where status not in ('cancelled', 'draft') and upper(trim(coalesce(payment_method, ''))) = 'QRIS')::bigint as qris_count
  from public.transactions
  where p_year is null or tahun = p_year;
$$;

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
    count(*) filter (where t.status <> 'cancelled')::bigint,
    count(*) filter (where t.status = 'cancelled')::bigint,
    count(*) filter (where t.status <> 'cancelled' and t.type = 'income')::bigint,
    count(*) filter (where t.status <> 'cancelled' and t.type = 'expense')::bigint,
    coalesce(sum(case when t.status <> 'cancelled' and t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status <> 'cancelled' and t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0)
  into
    v_total_rows,
    v_active_count,
    v_void_count,
    v_income_count,
    v_expense_count,
    v_income_total,
    v_expense_total
  from public.transactions t
  where coalesce(t.is_demo_seed, false) = false
    and t.status <> 'draft'
    and (v_start_ts is null or t.transaction_date >= v_start_ts)
    and (v_end_ts is null or t.transaction_date < v_end_ts)
    and (v_type = 'all' or t.type = v_type)
    and (
      v_payment = 'all'
      or (v_payment = 'cash' and lower(trim(coalesce(t.payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)'))
      or (v_payment = 'qris' and lower(trim(coalesce(t.payment_method, ''))) = 'qris')
      or (v_payment = 'shopee' and lower(trim(coalesce(t.payment_method, ''))) in ('shopeepay/transfer shopee', 'shopee'))
      or (v_payment = 'transfer' and lower(trim(coalesce(t.payment_method, ''))) not in ('tunai', 'cash', 'tunai (laci kasir)', 'qris', 'shopeepay/transfer shopee', 'shopee'))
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
    'net_surplus', round(v_net_surplus)::bigint,
    'avg_income', round(v_avg_income)::bigint,
    'expense_ratio_pct', v_expense_ratio_pct,
    'margin_percent', v_margin_percent
  );
end;
$$;

-- 7. PERBARUI get_dashboard_analytics AGAR MENGECUALIKAN DRAFT & MEMBACA MULTI-ITEM menu_items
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

  select
    coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    count(*) filter (where t.type = 'income'),
    count(*) filter (where t.type = 'expense'),
    count(*) filter (where t.type = 'income' and t.status = 'pending'),
    count(*),
    coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.qty, 0), 1) else 0 end), 0)
  into
    v_total_income,
    v_total_expense,
    v_income_trx_count,
    v_expense_trx_count,
    v_pending_trx_count,
    v_total_trx_count,
    v_total_units_sold
  from public.transactions t
  where t.status not in ('cancelled', 'draft')
    and coalesce(t.is_demo_seed, false) = false
    and (v_kpi_start_ts is null or t.transaction_date >= v_kpi_start_ts)
    and (v_kpi_end_ts is null or t.transaction_date < v_kpi_end_ts);

  v_net_profit := v_total_income - v_total_expense;
  v_margin_percent := case when v_total_income > 0 then round((v_net_profit / v_total_income) * 100, 2) else 0 end;
  v_aov := case when v_income_trx_count > 0 then round(v_total_income / v_income_trx_count) else 0 end;

  if v_prev_start_ts is not null and v_prev_end_ts is not null then
    select
      coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
      coalesce(sum(case when t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
      count(*) filter (where t.type = 'income'),
      count(*)
    into v_prev_income, v_prev_expense, v_prev_income_count, v_prev_total_count
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and coalesce(t.is_demo_seed, false) = false
      and t.transaction_date >= v_prev_start_ts
      and t.transaction_date < v_prev_end_ts;

    v_prev_profit := v_prev_income - v_prev_expense;
    v_income_change_pct := case when v_prev_income > 0 then round(((v_total_income - v_prev_income) / v_prev_income) * 100, 1) else null end;
    v_trx_change_pct := case when v_prev_total_count > 0 then round(((v_total_trx_count - v_prev_total_count)::numeric / v_prev_total_count::numeric) * 100, 1) else null end;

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

  if v_mode = '' then
    v_mode := case
      when v_period = 'all' then 'all_months'
      when v_period in ('year_2025', '2025') then '12m_2025'
      when v_period in ('year', 'year_2026', '2026') then '12m_2026'
      when v_period in ('month', 'last_month') then 'daily_month'
      when v_period = '30d' then '30d'
      when v_period in ('7d', 'today') then '7d'
      else '12m_2026'
    end;
  elsif v_mode = '12m' then
    v_mode := case when v_period in ('year_2025', '2025') then '12m_2025' else '12m_2026' end;
  end if;

  if v_mode = 'all_months' then
    select
      min((t.transaction_date at time zone 'Asia/Jakarta')::date),
      max((t.transaction_date at time zone 'Asia/Jakarta')::date)
    into v_min_trx_date, v_max_trx_date
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and coalesce(t.is_demo_seed, false) = false;

    v_chart_start := date_trunc('month', least(coalesce(v_min_trx_date, date '2025-01-01'), date '2025-01-01'))::date;
    v_chart_end := greatest(date_trunc('month', coalesce(v_max_trx_date, v_wib_today))::date, date_trunc('month', v_wib_today)::date);
    v_chart_start_ts := v_chart_start::timestamp at time zone 'Asia/Jakarta';
    v_chart_end_ts := ((v_chart_end + interval '1 month')::date::timestamp at time zone 'Asia/Jakarta');

    with buckets as (
      select gs::date as bucket_date, to_char(gs::date, 'YYYY-MM') as period_key,
             v_month_names[extract(month from gs)::integer] || ' ' || to_char(gs::date, 'YY') as label
      from generate_series(v_chart_start, v_chart_end, interval '1 month') as gs
    ),
    agg as (
      select to_char((t.transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM') as period_key,
             coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0) as income,
             coalesce(sum(case when t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0) as expense
      from public.transactions t
      where t.status not in ('cancelled', 'draft')
        and coalesce(t.is_demo_seed, false) = false
        and t.transaction_date >= v_chart_start_ts
        and t.transaction_date < v_chart_end_ts
      group by 1
    ),
    series as (
      select b.label, b.period_key,
             round(coalesce(a.income, 0))::bigint as income,
             round(coalesce(a.expense, 0))::bigint as expense,
             round(coalesce(a.income, 0) - coalesce(a.expense, 0))::bigint as net_profit
      from buckets b left join agg a on a.period_key = b.period_key
      order by b.bucket_date asc
    )
    select coalesce(jsonb_agg(jsonb_build_object('label', s.label, 'period_key', s.period_key, 'income', s.income, 'expense', s.expense, 'net_profit', s.net_profit) order by s.period_key asc), '[]'::jsonb),
           coalesce(sum(s.income), 0), coalesce(sum(s.net_profit), 0)
    into v_chart_points, v_chart_total_income, v_chart_total_profit
    from series s;

  elsif v_mode in ('12m_2025', '12m_2026') then
    v_chart_year := case when v_mode = '12m_2025' then 2025 else 2026 end;
    v_chart_start := make_date(v_chart_year, 1, 1);
    v_chart_end := make_date(v_chart_year, 12, 1);
    v_chart_start_ts := v_chart_start::timestamp at time zone 'Asia/Jakarta';
    v_chart_end_ts := (make_date(v_chart_year + 1, 1, 1)::timestamp at time zone 'Asia/Jakarta');

    with buckets as (
      select gs::date as bucket_date, to_char(gs::date, 'YYYY-MM') as period_key,
             v_month_names[extract(month from gs)::integer] as label
      from generate_series(v_chart_start, v_chart_end, interval '1 month') as gs
    ),
    agg as (
      select to_char((t.transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM') as period_key,
             coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0) as income,
             coalesce(sum(case when t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0) as expense
      from public.transactions t
      where t.status not in ('cancelled', 'draft')
        and coalesce(t.is_demo_seed, false) = false
        and t.transaction_date >= v_chart_start_ts
        and t.transaction_date < v_chart_end_ts
      group by 1
    ),
    series as (
      select b.label, b.period_key,
             round(coalesce(a.income, 0))::bigint as income,
             round(coalesce(a.expense, 0))::bigint as expense,
             round(coalesce(a.income, 0) - coalesce(a.expense, 0))::bigint as net_profit
      from buckets b left join agg a on a.period_key = b.period_key
      order by b.bucket_date asc
    )
    select coalesce(jsonb_agg(jsonb_build_object('label', s.label, 'period_key', s.period_key, 'income', s.income, 'expense', s.expense, 'net_profit', s.net_profit) order by s.period_key asc), '[]'::jsonb),
           coalesce(sum(s.income), 0), coalesce(sum(s.net_profit), 0)
    into v_chart_points, v_chart_total_income, v_chart_total_profit
    from series s;

  else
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
      select gs::date as bucket_date, to_char(gs::date, 'YYYY-MM-DD') as period_key,
             to_char(gs::date, 'DD') || ' ' || v_month_names[extract(month from gs)::integer] as label
      from generate_series(v_chart_start, v_chart_end, interval '1 day') as gs
    ),
    agg as (
      select to_char((t.transaction_date at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as period_key,
             coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0) as income,
             coalesce(sum(case when t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0) as expense
      from public.transactions t
      where t.status not in ('cancelled', 'draft')
        and coalesce(t.is_demo_seed, false) = false
        and t.transaction_date >= v_chart_start_ts
        and t.transaction_date < v_chart_end_ts
      group by 1
    ),
    series as (
      select b.label, b.period_key,
             round(coalesce(a.income, 0))::bigint as income,
             round(coalesce(a.expense, 0))::bigint as expense,
             round(coalesce(a.income, 0) - coalesce(a.expense, 0))::bigint as net_profit
      from buckets b left join agg a on a.period_key = b.period_key
      order by b.bucket_date asc
    )
    select coalesce(jsonb_agg(jsonb_build_object('label', s.label, 'period_key', s.period_key, 'income', s.income, 'expense', s.expense, 'net_profit', s.net_profit) order by s.period_key asc), '[]'::jsonb),
           coalesce(sum(s.income), 0), coalesce(sum(s.net_profit), 0)
    into v_chart_points, v_chart_total_income, v_chart_total_profit
    from series s;
  end if;

  select count(*)::bigint
  into v_active_menu_count
  from public.menu_items m
  where coalesce(m.is_active, true) = true
    and coalesce(m.sales_type, 'ready') <> 'inactive';

  with base_income as (
    select
      t.id,
      t.menu_item_id,
      t.product_name,
      t.category,
      t.description,
      t.qty,
      coalesce(nullif(t.total_amount, 0), t.amount, 0)::numeric as tx_amount,
      t.menu_items
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and coalesce(t.is_demo_seed, false) = false
      and t.type = 'income'
      and (v_kpi_start_ts is null or t.transaction_date >= v_kpi_start_ts)
      and (v_kpi_end_ts is null or t.transaction_date < v_kpi_end_ts)
  ),
  scoped_income as (
    select
      b.id,
      coalesce(nullif(trim(elem->>'productId'), ''), b.menu_item_id) as menu_item_id,
      coalesce(nullif(trim(elem->>'productName'), ''), b.product_name) as product_name,
      b.category,
      b.description,
      greatest(1, coalesce((elem->>'quantity')::bigint, (elem->>'qty')::bigint, 1)) as unit_qty,
      greatest(0, coalesce((elem->>'lineSubtotal')::numeric, ((elem->>'unitPrice')::numeric * greatest(1, coalesce((elem->>'quantity')::numeric, 1))), 0) - coalesce((elem->>'discountAmount')::numeric, 0)) as line_amount
    from base_income b
    cross join lateral jsonb_array_elements(b.menu_items) as elem
    where jsonb_typeof(b.menu_items) = 'array'
      and jsonb_array_length(b.menu_items) > 0
    union all
    select
      b.id,
      b.menu_item_id,
      b.product_name,
      b.category,
      b.description,
      coalesce(nullif(b.qty, 0), 1)::bigint as unit_qty,
      b.tx_amount as line_amount
    from base_income b
    where jsonb_typeof(b.menu_items) <> 'array'
       or jsonb_array_length(coalesce(b.menu_items, '[]'::jsonb)) = 0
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
              (nullif(trim(coalesce(s.product_name, '')), '') is not null and lower(trim(s.product_name)) = lower(trim(m.name)))
              or (nullif(trim(coalesce(m.category, '')), '') is not null and lower(trim(coalesce(s.category, ''))) = lower(trim(m.category)))
              or lower(trim(coalesce(s.category, ''))) = 'penjualan ' || lower(trim(m.name))
              or (nullif(trim(coalesce(s.product_name, '')), '') is not null and lower(trim(s.product_name)) like '%' || lower(trim(m.name)) || '%')
              or (nullif(trim(coalesce(s.product_name, '')), '') is null and (lower(coalesce(s.description, '')) like '%' || lower(trim(m.name)) || '%' or lower(coalesce(s.category, '')) like '%' || lower(trim(m.name)) || '%'))
            )
          )
        )
      order by
        case
          when s.menu_item_id is not null and s.menu_item_id = m.id then 1
          when nullif(trim(coalesce(s.product_name, '')), '') is not null and lower(trim(s.product_name)) = lower(trim(m.name)) then 2
          when (nullif(trim(coalesce(m.category, '')), '') is not null and lower(trim(coalesce(s.category, ''))) = lower(trim(m.category))) or lower(trim(coalesce(s.category, ''))) = 'penjualan ' || lower(trim(m.name)) then 3
          when nullif(trim(coalesce(s.product_name, '')), '') is not null and lower(trim(s.product_name)) like '%' || lower(trim(m.name)) || '%' then 4
          else 5
        end asc,
        length(m.name) desc,
        m.catalog_order asc
      limit 1
    ) mm on true
  ),
  per_menu as (
    select
      m.id, m.name, coalesce(m.selling_price, 0)::bigint as price, coalesce(m.hpp, 0)::bigint as hpp, m.catalog_order,
      coalesce(sum(case when mi.trx_id is not null then mi.unit_qty else 0 end), 0)::bigint as total_qty,
      count(distinct mi.trx_id)::bigint as trx_count,
      round(coalesce(sum(case when mi.trx_id is not null then mi.line_amount else 0 end), 0))::bigint as total_revenue
    from public.menu_items m
    left join matched_income mi on mi.menu_id = m.id
    where coalesce(m.is_active, true) = true
      and coalesce(m.sales_type, 'ready') <> 'inactive'
    group by m.id, m.name, m.selling_price, m.hpp, m.catalog_order
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pm.id, 'name', pm.name, 'price', pm.price, 'hpp', pm.hpp,
    'total_qty', pm.total_qty, 'trx_count', pm.trx_count, 'total_revenue', pm.total_revenue
  ) order by pm.total_qty desc, pm.total_revenue desc, pm.catalog_order asc, pm.name asc), '[]'::jsonb)
  into v_product_sales
  from per_menu pm;

  if v_total_income > 0 and exists (
    select 1 from jsonb_array_elements(v_product_sales) as elem where coalesce((elem->>'total_qty')::bigint, 0) > 0
  ) then
    select elem->>'id', elem
    into v_top_product_id, v_top_product
    from jsonb_array_elements(v_product_sales) as elem
    order by coalesce((elem->>'total_qty')::bigint, 0) desc, coalesce((elem->>'total_revenue')::bigint, 0) desc, coalesce((elem->>'trx_count')::bigint, 0) desc
    limit 1;

    if v_active_menu_count > 1 then
      select elem into v_lowest_product
      from jsonb_array_elements(v_product_sales) as elem
      where elem->>'id' is distinct from v_top_product_id
      order by coalesce((elem->>'total_qty')::bigint, 0) asc, coalesce((elem->>'total_revenue')::bigint, 0) asc, coalesce((elem->>'trx_count')::bigint, 0) asc
      limit 1;
    else
      v_lowest_product := v_top_product;
    end if;
  else
    v_top_product := null;
    v_lowest_product := null;
  end if;

  with stock_rows as (
    select i.name, coalesce(i.quantity, 0)::numeric as stock, coalesce(i.min_stock, 0)::numeric as min_stock, coalesce(nullif(trim(i.unit), ''), 'unit') as unit
    from public.inventory_items i
    where coalesce(i.is_active, true) = true and (coalesce(i.quantity, 0) <= coalesce(i.min_stock, 0) or coalesce(i.quantity, 0) <= 0)
    union all
    select m.name, coalesce(m.stock, m.stock_qty, 0)::numeric as stock, coalesce(m.min_stock, 10)::numeric as min_stock, coalesce(nullif(trim(m.unit), ''), 'pcs') as unit
    from public.menu_items m
    where coalesce(m.is_active, true) = true and coalesce(m.sales_type, 'ready') <> 'inactive' and (coalesce(m.stock, m.stock_qty, 0) <= coalesce(m.min_stock, 10) or coalesce(m.stock, m.stock_qty, 0) <= 0)
  )
  select count(*)::bigint,
         coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'stock', c.stock, 'min_stock', c.min_stock, 'unit', c.unit))
                   from (select sr.name, sr.stock, sr.min_stock, sr.unit from stock_rows sr order by (sr.stock <= 0) desc, (sr.stock - sr.min_stock) asc, sr.stock asc, sr.name asc limit 3) c), '[]'::jsonb)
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
  v_qris_income numeric := 0;
  v_shopee_income numeric := 0;
  v_non_cash_income numeric := 0;
  v_non_cash_expense numeric := 0;
  v_opening_cash numeric := null;
  v_shift_opened boolean := false;

  v_categories jsonb := '[]'::jsonb;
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
    if v_end_date < v_start_date then v_end_date := v_start_date; end if;
    v_prev_end := v_start_date - 1;
    v_prev_start := v_prev_end - (v_end_date - v_start_date);
  elsif v_period ~ '^(year_)?\d{4}$' then
    v_curr_year := regexp_replace(v_period, '^year_', '')::integer;
    v_start_date := make_date(v_curr_year, 1, 1);
    v_end_date := make_date(v_curr_year, 12, 31);
    v_prev_start := make_date(v_curr_year - 1, 1, 1);
    v_prev_end := make_date(v_curr_year - 1, 12, 31);
  elsif v_period = 'quarter' then
    v_start_date := v_q_start; v_end_date := v_q_end;
    v_prev_start := (v_q_start - interval '3 months')::date;
    v_prev_end := (v_q_start - interval '1 day')::date;
  elsif v_period = 'month' then
    v_start_date := v_month_start; v_end_date := v_month_end;
    v_prev_start := (v_month_start - interval '1 month')::date;
    v_prev_end := (v_month_start - interval '1 day')::date;
  elsif v_period = 'last_month' then
    v_start_date := (v_month_start - interval '1 month')::date;
    v_end_date := (v_month_start - interval '1 day')::date;
    v_prev_start := (v_month_start - interval '2 months')::date;
    v_prev_end := ((v_month_start - interval '1 month') - interval '1 day')::date;
  elsif v_period = '30d' then
    v_start_date := v_wib_today - 29; v_end_date := v_wib_today;
    v_prev_start := v_wib_today - 59; v_prev_end := v_wib_today - 30;
  elsif v_period = '7d' then
    v_start_date := v_wib_today - 6; v_end_date := v_wib_today;
    v_prev_start := v_wib_today - 13; v_prev_end := v_wib_today - 7;
  elsif v_period = 'today' then
    v_start_date := v_wib_today; v_end_date := v_wib_today;
    v_prev_start := v_wib_today - 1; v_prev_end := v_wib_today - 1;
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

  select
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'expense' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case
      when t.status not in ('cancelled', 'draft') and t.type = 'expense'
        and lower(trim(coalesce(t.category, ''))) in ('bahan baku', 'kemasan', 'raw_materials', 'packaging')
      then coalesce(nullif(t.total_amount, 0), t.amount, 0)
      else 0
    end), 0),
    count(*) filter (where t.status not in ('cancelled', 'draft') and t.type = 'income'),
    count(*) filter (where t.status not in ('cancelled', 'draft') and t.type = 'expense'),
    count(*) filter (where t.status not in ('cancelled', 'draft')),
    count(*) filter (where t.status = 'cancelled'),
    coalesce(sum(case when t.status = 'cancelled' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' then coalesce(t.discount_amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' and lower(trim(coalesce(t.payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'expense' and lower(trim(coalesce(t.payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    count(*) filter (where t.status not in ('cancelled', 'draft') and lower(trim(coalesce(t.payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)')),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' and lower(trim(coalesce(t.payment_method, ''))) not in ('tunai', 'cash', 'tunai (laci kasir)', 'qris', 'shopeepay/transfer shopee', 'shopee') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'expense' and lower(trim(coalesce(t.payment_method, ''))) not in ('tunai', 'cash', 'tunai (laci kasir)') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' and (lower(coalesce(t.bank_account, '')) like '%bca%' or lower(coalesce(t.payment_account_id, '')) like '%bca%') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' and (lower(coalesce(t.bank_account, '')) like '%mandiri%' or lower(coalesce(t.payment_account_id, '')) like '%mdr%') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' and lower(trim(coalesce(t.payment_method, ''))) = 'qris' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0),
    coalesce(sum(case when t.status not in ('cancelled', 'draft') and t.type = 'income' and lower(trim(coalesce(t.payment_method, ''))) in ('shopeepay/transfer shopee', 'shopee') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0)
  into
    v_total_income, v_total_expense, v_total_cogs,
    v_income_count, v_expense_count, v_total_active_count,
    v_voided_count, v_voided_amount, v_total_discount,
    v_cash_income, v_cash_expense, v_cash_trx_count,
    v_transfer_income, v_transfer_expense,
    v_transfer_bca, v_transfer_mandiri, v_qris_income, v_shopee_income
  from public.transactions t
  where coalesce(t.is_demo_seed, false) = false
    and t.status <> 'draft'
    and (v_start_ts is null or t.transaction_date >= v_start_ts)
    and (v_end_ts is null or t.transaction_date < v_end_ts);

  v_total_opex := greatest(0, v_total_expense - v_total_cogs);
  v_gross_profit := v_total_income - v_total_cogs;
  v_net_profit := v_total_income - v_total_expense;
  v_non_cash_income := v_transfer_income + v_qris_income + v_shopee_income;
  v_non_cash_expense := v_transfer_expense;

  v_gross_margin_pct := case when v_total_income > 0 then round((v_gross_profit / v_total_income) * 100, 1) else 0 end;
  v_net_margin_pct := case when v_total_income > 0 then round((v_net_profit / v_total_income) * 100, 2) else 0 end;
  v_cost_ratio_pct := case when v_total_income > 0 then round((v_total_expense / v_total_income) * 100, 1) else 0 end;

  if v_prev_start_ts is not null and v_prev_end_ts is not null then
    select coalesce(sum(case when t.type = 'income' then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0)
    into v_prev_income
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and coalesce(t.is_demo_seed, false) = false
      and t.transaction_date >= v_prev_start_ts
      and t.transaction_date < v_prev_end_ts;

    v_revenue_delta_pct := case when v_prev_income > 0 then round(((v_total_income - v_prev_income) / v_prev_income) * 100, 1) else null end;
  end if;

  select cs.opening_cash_balance, (cs.opening_cash_balance is not null)
  into v_opening_cash, v_shift_opened
  from public.cash_register_shifts cs
  order by cs.updated_at desc
  limit 1;

  with grouped as (
    select
      t.type,
      coalesce(nullif(trim(t.category), ''), case when t.type = 'income' then 'Pemasukan Lainnya' else 'Lain-lain' end) as category_name,
      round(coalesce(sum(coalesce(nullif(t.total_amount, 0), t.amount, 0)), 0))::bigint as total_amount,
      count(*)::bigint as trx_count,
      coalesce(sum(coalesce(nullif(t.qty, 0), 1)), 0)::bigint as total_qty,
      round(coalesce(sum(case when lower(trim(coalesce(t.payment_method, ''))) in ('tunai', 'cash', 'tunai (laci kasir)') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0))::bigint as cash_amount,
      round(coalesce(sum(case when lower(trim(coalesce(t.payment_method, ''))) not in ('tunai', 'cash', 'tunai (laci kasir)') then coalesce(nullif(t.total_amount, 0), t.amount, 0) else 0 end), 0))::bigint as non_cash_amount,
      coalesce(array_agg(distinct nullif(trim(coalesce(t.sales_channel, t.channel)), '')) filter (where nullif(trim(coalesce(t.sales_channel, t.channel)), '') is not null), array[]::text[]) as channels
    from public.transactions t
    where t.status not in ('cancelled', 'draft')
      and coalesce(t.is_demo_seed, false) = false
      and (v_start_ts is null or t.transaction_date >= v_start_ts)
      and (v_end_ts is null or t.transaction_date < v_end_ts)
    group by 1, 2
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'type', g.type,
        'category', g.category_name,
        'total_amount', g.total_amount,
        'trx_count', g.trx_count,
        'total_qty', g.total_qty,
        'cash_amount', g.cash_amount,
        'non_cash_amount', g.non_cash_amount,
        'channels', to_jsonb(g.channels),
        'share_pct', case when g.type = 'income' and v_total_income > 0 then round((g.total_amount::numeric / v_total_income) * 100, 1) when g.type = 'expense' and v_total_expense > 0 then round((g.total_amount::numeric / v_total_expense) * 100, 1) else 0 end,
        'revenue_ratio_pct', case when v_total_income > 0 then round((g.total_amount::numeric / v_total_income) * 100, 1) else 0 end
      )
      order by g.total_amount desc, g.trx_count desc, g.category_name asc
    ),
    '[]'::jsonb
  )
  into v_categories
  from grouped g;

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
      'qris_income_total', round(v_qris_income)::bigint,
      'shopee_income_total', round(v_shopee_income)::bigint,
      'non_cash_income_total', round(v_non_cash_income)::bigint,
      'non_cash_expense_total', round(v_non_cash_expense)::bigint,
      'total_transaction_count', v_total_active_count
    ),
    'categories', v_categories
  );
end;
$$;

-- 8. AKTIFKAN SUPABASE REALTIME UNTUK PRODUK, TRANSAKSI, DETAIL ITEM & PENGATURAN TOKO
alter table public.transactions replica identity full;
alter table public.menu_items replica identity full;
alter table public.transaction_items replica identity full;

do $$
declare
  rt_tbl text;
  live_tables text[] := array['transactions', 'transaction_items', 'menu_items', 'inventory_items', 'store_settings'];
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

notify pgrst, 'reload schema';
