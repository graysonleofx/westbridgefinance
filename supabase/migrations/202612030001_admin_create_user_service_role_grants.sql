begin;

grant usage on schema public to service_role;
grant select, insert on table public.accounts to service_role;

notify pgrst, 'reload schema';

commit;
