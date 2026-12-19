-- Company details and standing terms printed on every quote (phone, address, tax number, terms and notes).
-- They are read when a quote is printed, so a later change shows on a reprint of an old quote: the printed page
-- always shows the quote's own prices and tax lines, never these.
-- The whole file is one transaction.

begin;

alter table public.company_settings
  add column company_phone text,
  add column company_address text,
  add column tax_number text,
  add column quote_terms text;

commit;
