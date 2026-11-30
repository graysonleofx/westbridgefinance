begin;

create or replace function public.sync_account_totals()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.checking_account_balance := coalesce(new.checking_account_balance, 0);
  new.savings_account_balance := coalesce(new.savings_account_balance, 0);
  new.balance := new.checking_account_balance + new.savings_account_balance;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.sync_account_totals() from public, anon, authenticated;

drop trigger if exists accounts_sync_totals on public.accounts;
create trigger accounts_sync_totals
before insert or update on public.accounts
for each row execute function public.sync_account_totals();

update public.accounts
set balance = coalesce(checking_account_balance, 0) + coalesce(savings_account_balance, 0)
where balance is distinct from
  coalesce(checking_account_balance, 0) + coalesce(savings_account_balance, 0);

commit;
