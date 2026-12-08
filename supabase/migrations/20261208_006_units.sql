-- The units محمود chose for the price of a material: piece (عدد), running metre, square metre, kilo, pack (عبوة).
-- Any kind may use any of them. The whole bar ('bar') is gone: nothing used it. A profile priced by the kilo still
-- needs its weight per metre; other kinds priced by the kilo are weighed as they are bought.
alter table public.materials drop constraint materials_unit_check;
alter table public.materials add constraint materials_unit_check
  check (unit in ('piece', 'm', 'm2', 'kg', 'pack'));
alter table public.materials drop constraint materials_check2;
alter table public.materials add constraint materials_kg_profile_weight_check
  check (kind <> 'profile' or unit <> 'kg' or weight_kg_per_m is not null);
