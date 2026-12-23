#!/usr/bin/env bash
# Many people saving at the same moment: every new item and every new quote must get its own number, with no gap, no
# repeat and no failed save. Needs real parallel connections, so it can't be one of the rolled-back files in
# supabase/tests; run-sql-tests.sh calls it last, on the throwaway database it built.
set -euo pipefail
: "${PGURL:?set PGURL to a throwaway database}"
people=20
each=5
as_admin="select set_config('request.jwt.claims', '{\"sub\":\"00000000-0000-4000-8000-0000000000a1\"}', false); set role authenticated;"
psql "$PGURL" -v ON_ERROR_STOP=1 -q -c "$as_admin insert into public.customers (name) values ('Rush');" >/dev/null
pids=()
for _ in $(seq $people); do
  {
    echo "$as_admin"
    for _ in $(seq $each); do
      echo "begin;
        insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
          select 'rush', c.id, u.id, u.id from public.item_categories c, public.units u where c.code_prefix = 'P' and u.name = 'متر';
        insert into public.quotes (customer_id, window_name) select id, 'rush' from public.customers where name = 'Rush';
        select pg_sleep(0.01);
        commit;"
    done
  } | psql "$PGURL" -v ON_ERROR_STOP=1 -q >/dev/null &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
total=$((people * each))
got=$(psql "$PGURL" -At -c "select
  (select count(distinct code) = $total and max(code) = 'P$(printf %03d $total)' and count(*) = $total from public.materials where name = 'rush')
  and (select count(distinct number) = $total and max(number) = $total and count(*) = $total from public.quotes where window_name = 'rush')")
[ "$got" == t ] && echo "saves_at_the_same_moment ok" || { echo "saves_at_the_same_moment FAIL"; exit 1; }
