-- Two factories and the people the security tests need.
insert into public.companies (id, name, is_active) values
  ('00000000-0000-4000-8000-00000000c0a1', 'Factory A', true),
  ('00000000-0000-4000-8000-00000000c0b1', 'Factory B', true);
insert into private.allowed_emails (email, company_id, role) values
  ('admin.a@test.local', '00000000-0000-4000-8000-00000000c0a1', 'admin'),
  ('owner.a@test.local', '00000000-0000-4000-8000-00000000c0a1', 'owner'),
  ('user.a@test.local', '00000000-0000-4000-8000-00000000c0a1', 'user'),
  ('admin.b@test.local', '00000000-0000-4000-8000-00000000c0b1', 'admin');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin.a@test.local', '{"full_name":"Admin A"}'),
  ('00000000-0000-4000-8000-0000000000a2', 'owner.a@test.local', '{"full_name":"Owner A"}'),
  ('00000000-0000-4000-8000-0000000000a3', 'user.a@test.local', '{"full_name":"User A"}'),
  ('00000000-0000-4000-8000-0000000000b1', 'admin.b@test.local', '{"full_name":"Admin B"}');
-- User A may look at customers only
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'customers', 'view');
