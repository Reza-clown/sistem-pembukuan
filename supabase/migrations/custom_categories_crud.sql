-- Seed initial editable categories into inventory_custom_categories
-- Using ON CONFLICT DO NOTHING so user/owner edits and deletions are preserved.
insert into public.inventory_custom_categories (id, category_group, label_id, label_en, is_custom)
values
  ('Penjualan Brownies', 'menu', 'Penjualan Brownies', 'Brownies Sales', true),
  ('Penjualan Eggroll', 'menu', 'Penjualan Eggroll', 'Eggroll Sales', true),
  ('Penjualan Kecimpring', 'menu', 'Penjualan Kecimpring', 'Kecimpring Sales', true),
  ('Penjualan Opak', 'menu', 'Penjualan Opak', 'Opak Sales', true),
  ('Penjualan Stik', 'menu', 'Penjualan Stik', 'Stik Sales', true),
  ('bahan_baku_inti', 'raw_material', 'Bahan Baku Inti', 'Core Ingredients', true),
  ('dairy_butter', 'raw_material', 'Dairy & Mentega', 'Dairy & Butter', true),
  ('tepung_gula', 'raw_material', 'Tepung & Pemanis', 'Flour & Sweeteners', true),
  ('kopi_rempah', 'raw_material', 'Kopi & Rempah', 'Coffee & Spices', true),
  ('kemasan_box', 'packaging', 'Kemasan & Box', 'Boxes & Hampers', true),
  ('packaging_cup', 'packaging', 'Packaging', 'Packaging & Cups', true)
on conflict (id) do nothing;

-- Ensure default transaction categories exist if table is empty, without overwriting user edits
insert into public.transaction_categories (id, type, label_id, label_en, badge_id, badge_en, icon, is_custom)
values
  ('Penjualan Produk', 'income', 'Penjualan Produk', 'Product Sales', 'Penjualan Produk', 'Product Sales', 'ShoppingBag', true),
  ('Bahan Baku', 'expense', 'Bahan Baku', 'Raw Materials', 'Bahan Baku', 'Raw Materials', 'ShoppingCart', true),
  ('Kemasan', 'expense', 'Kemasan', 'Packaging', 'Kemasan', 'Packaging', 'Package', true),
  ('Upah Karyawan', 'expense', 'Upah Karyawan', 'Employee Wages', 'Upah Karyawan', 'Employee Wages', 'Users', true),
  ('Listrik & Gas', 'expense', 'Listrik & Gas', 'Electricity & Gas', 'Listrik & Gas', 'Electricity & Gas', 'Zap', true),
  ('Ongkir & Biaya Platform', 'expense', 'Ongkir & Biaya Platform', 'Shipping & Platform Fees', 'Ongkir & Platform', 'Shipping & Platform', 'Truck', true),
  ('Lain-lain', 'expense', 'Lain-lain', 'Miscellaneous', 'Lain-lain', 'Miscellaneous', 'FileText', true)
on conflict (id) do nothing;
