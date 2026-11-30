begin;

alter table public.accounts enable row level security;
grant select on table public.accounts to authenticated;

drop policy if exists "Alturas Finance accounts select own or admin" on public.accounts;
create policy "Alturas Finance accounts select own or admin"
on public.accounts for select to authenticated
using (id = auth.uid() or public.is_admin());

notify pgrst, 'reload schema';

commit;
