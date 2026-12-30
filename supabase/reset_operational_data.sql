-- Manual reset for PumpkinutFood operational data.
-- Run this explicitly in Supabase SQL Editor.
-- Preserved: roles, profiles/auth users, store settings, master categories,
-- and audit logs.

begin;

-- Transaction details must be removed before parent transactions.
delete from public.transaction_items;

-- Operational transactions and financial records.
delete from public.transactions;
delete from public.cash_register_shifts;
delete from public.financial_adjustments;
delete from public.financial_account_overrides;

-- Product, inventory, recipe, and stock records.
delete from public.stock_movements;
delete from public.recipes;
delete from public.menu_items;
delete from public.inventory_items;

-- Customer/seller records.
delete from public.customers;
delete from public.sellers;

-- Operational notifications and checklists.
delete from public.notifications;
delete from public.store_notifications;
delete from public.daily_checklists;

commit;

