-- SOF denotes a handwritten order awaiting its official order number.
-- UUID remains the identity for every order, including repeated SOF entries.
begin;
alter table public.orders drop constraint orders_order_number_key;
create unique index orders_official_order_number_key
  on public.orders (order_number)
  where upper(btrim(order_number)) <> 'SOF';
commit;
