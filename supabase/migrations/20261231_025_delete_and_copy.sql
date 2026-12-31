-- Deleting what was started by mistake, and copying a model:
--   * a draft quote can be deleted with its lines and values; an issued one never can;
--   * a customer with no quotes can be deleted (the quotes' foreign key refuses the others);
--   * copy_model makes a new model from another one: its variables, its components and their values. All of it or none.
-- The whole file is one transaction.

begin;

create policy quotes_delete on public.quotes for delete to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('quotes')) and status = 'draft');
create policy customers_delete on public.customers for delete to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('customers')));

create function public.copy_model(p_model uuid, p_name text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_new uuid;
  v_part uuid;
  c public.model_components;
begin
  insert into public.window_models (company_id, system_id, product_type_id, opening_type_id, name, description)
  select m.company_id, m.system_id, m.product_type_id, m.opening_type_id, btrim(p_name), m.description
  from public.window_models m where m.id = p_model
  returning id into v_new;
  if v_new is null then
    raise exception 'model not found' using errcode = 'P0002';
  end if;
  insert into public.model_variables (company_id, model_id, variable_id, value, min_value, max_value)
  select v.company_id, v_new, v.variable_id, v.value, v.min_value, v.max_value
  from public.model_variables v where v.model_id = p_model;
  for c in select * from public.model_components x where x.model_id = p_model order by x.created_at, x.id loop
    -- each a moment after the one before, so the copy lists them in the same order
    insert into public.model_components (company_id, model_id, component_type_id, material_id, notes, code, quantity,
                                         only_option_id, created_at)
    values (c.company_id, v_new, c.component_type_id, c.material_id, c.notes, c.code, c.quantity, c.only_option_id,
            clock_timestamp())
    returning id into v_part;
    insert into public.component_variable_values (company_id, component_id, variable_id, value)
    select v.company_id, v_part, v.variable_id, v.value
    from public.component_variable_values v where v.component_id = c.id;
  end loop;
  return v_new;
end;
$$;
revoke execute on function public.copy_model(uuid, text) from public, anon;
grant execute on function public.copy_model(uuid, text) to authenticated;

commit;
