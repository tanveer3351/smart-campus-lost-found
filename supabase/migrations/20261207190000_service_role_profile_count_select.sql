begin;

grant select (id, role)
  on table public.profiles
  to service_role;

commit;
