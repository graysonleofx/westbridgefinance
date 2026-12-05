begin;

with pending_requests_to_release as (
  select
    user_id,
    coalesce(sum(amount) filter (where from_account = 'checking'), 0) as checking_amount,
    coalesce(sum(amount) filter (where from_account = 'savings'), 0) as savings_amount
  from public.transactions
  where status = 'pending'
    and reference not like '%-UNDEBITED'
    and (
      reference like 'PENDING-TRANSFER-%'
      or reference like 'PENDING-WITHDRAWAL-%'
    )
  group by user_id
)
update public.accounts a
set checking_account_balance = a.checking_account_balance + p.checking_amount,
    savings_account_balance = a.savings_account_balance + p.savings_amount,
    balance = a.checking_account_balance + p.checking_amount
      + a.savings_account_balance + p.savings_amount,
    updated_at = now()
from pending_requests_to_release p
where a.id = p.user_id;

update public.transactions
set reference = reference || '-UNDEBITED'
where status = 'pending'
  and reference not like '%-UNDEBITED'
  and (
    reference like 'PENDING-TRANSFER-%'
    or reference like 'PENDING-WITHDRAWAL-%'
  );

create or replace function public.process_transfer(
  p_from_account text,
  p_amount numeric,
  p_account_name text,
  p_account_number text,
  p_routing_number text,
  p_swift_code text,
  p_bank_name text,
  p_note text,
  p_transfer_pin text
)
returns public.transactions
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_account public.accounts;
  v_transaction public.transactions;
  v_transaction_status text;
  v_reference_prefix text;
  v_pending_amount numeric;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_from_account is null or p_from_account not in ('checking', 'savings') then
    raise exception 'Invalid source account';
  end if;
  if p_amount is null or p_amount < 10 or p_amount::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception 'Transfer amount must be at least 10';
  end if;

  select * into v_account
  from public.accounts
  where id = auth.uid()
  for update;
  if not found then
    raise exception 'Account profile not found';
  end if;
  if v_account.status not in ('active', 'pending') then
    raise exception 'Account is not active';
  end if;
  if public._verify_account_pin('transfer', p_transfer_pin) <> 'verified' then
    return null;
  end if;

  select coalesce(sum(amount), 0)
  into v_pending_amount
  from public.transactions
  where user_id = v_account.id
    and from_account = p_from_account
    and status = 'pending'
    and (
      reference like 'PENDING-TRANSFER-%'
      or reference like 'PENDING-WITHDRAWAL-%'
    );

  if (p_from_account = 'checking' and v_account.checking_account_balance - v_pending_amount < p_amount)
     or (p_from_account = 'savings' and v_account.savings_account_balance - v_pending_amount < p_amount) then
    raise exception 'Insufficient funds after pending requests';
  end if;

  v_transaction_status := case when v_account.status = 'pending' then 'pending' else 'completed' end;
  v_reference_prefix := case when v_transaction_status = 'pending' then 'PENDING-TRANSFER-' else 'TRANSFER-' end;

  if v_transaction_status = 'completed' then
    if p_from_account = 'checking' then
      update public.accounts
      set checking_account_balance = checking_account_balance - p_amount,
          balance = checking_account_balance - p_amount + savings_account_balance,
          updated_at = now()
      where id = v_account.id
      returning * into v_account;
    else
      update public.accounts
      set savings_account_balance = savings_account_balance - p_amount,
          balance = checking_account_balance + savings_account_balance - p_amount,
          updated_at = now()
      where id = v_account.id
      returning * into v_account;
    end if;
  end if;

  insert into public.transactions (
    user_id, email, account_name, user_account, account_number, routing_number,
    swift_code, bank_name, amount, note, from_account, type, status, reference, date
  ) values (
    v_account.id, v_account.email, p_account_name, v_account.account_number,
    p_account_number, p_routing_number, p_swift_code, p_bank_name,
    p_amount, nullif(trim(p_note), ''), p_from_account, 'transfer', v_transaction_status,
    v_reference_prefix || gen_random_uuid()::text
      || case when v_transaction_status = 'pending' then '-UNDEBITED' else '' end,
    current_date
  ) returning * into v_transaction;

  return v_transaction;
end;
$$;

create or replace function public.process_withdrawal(
  p_from_account text,
  p_amount numeric,
  p_account_name text,
  p_account_number text,
  p_routing_number text,
  p_swift_code text,
  p_bank_name text,
  p_note text,
  p_transfer_pin text
)
returns public.transactions
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_account public.accounts;
  v_transaction public.transactions;
  v_transaction_status text;
  v_reference_prefix text;
  v_pending_amount numeric;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_from_account is null or p_from_account not in ('checking', 'savings') then
    raise exception 'Invalid source account';
  end if;
  if p_amount is null or p_amount < 10 or p_amount::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception 'Withdrawal amount must be at least 10';
  end if;

  select * into v_account
  from public.accounts
  where id = auth.uid()
  for update;
  if not found then
    raise exception 'Account profile not found';
  end if;
  if v_account.status not in ('active', 'pending') then
    raise exception 'Account is not active';
  end if;
  if public._verify_account_pin('transfer', p_transfer_pin) <> 'verified' then
    return null;
  end if;

  select coalesce(sum(amount), 0)
  into v_pending_amount
  from public.transactions
  where user_id = v_account.id
    and from_account = p_from_account
    and status = 'pending'
    and (
      reference like 'PENDING-TRANSFER-%'
      or reference like 'PENDING-WITHDRAWAL-%'
    );

  if (p_from_account = 'checking' and v_account.checking_account_balance - v_pending_amount < p_amount)
     or (p_from_account = 'savings' and v_account.savings_account_balance - v_pending_amount < p_amount) then
    raise exception 'Insufficient funds after pending requests';
  end if;

  v_transaction_status := case when v_account.status = 'pending' then 'pending' else 'completed' end;
  v_reference_prefix := case when v_transaction_status = 'pending' then 'PENDING-WITHDRAWAL-' else 'WITHDRAW-' end;

  if v_transaction_status = 'completed' then
    if p_from_account = 'checking' then
      update public.accounts
      set checking_account_balance = checking_account_balance - p_amount,
          balance = checking_account_balance - p_amount + savings_account_balance,
          updated_at = now()
      where id = v_account.id
      returning * into v_account;
    else
      update public.accounts
      set savings_account_balance = savings_account_balance - p_amount,
          balance = checking_account_balance + savings_account_balance - p_amount,
          updated_at = now()
      where id = v_account.id
      returning * into v_account;
    end if;
  end if;

  insert into public.transactions (
    user_id, email, account_name, user_account, account_number, routing_number,
    swift_code, bank_name, amount, note, from_account, type, status, reference, date
  ) values (
    v_account.id, v_account.email, p_account_name, v_account.account_number,
    p_account_number, p_routing_number, p_swift_code, p_bank_name,
    p_amount, nullif(trim(p_note), ''), p_from_account, 'withdrawal', v_transaction_status,
    v_reference_prefix || gen_random_uuid()::text
      || case when v_transaction_status = 'pending' then '-UNDEBITED' else '' end,
    current_date
  ) returning * into v_transaction;

  return v_transaction;
end;
$$;

revoke all on function public.process_transfer(text, numeric, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.process_withdrawal(text, numeric, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.process_transfer(text, numeric, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.process_withdrawal(text, numeric, text, text, text, text, text, text, text) to authenticated;

create or replace function public.admin_update_transaction(
  p_transaction_id uuid,
  p_account_id uuid,
  p_type text,
  p_amount numeric,
  p_note text,
  p_status text,
  p_from_account text,
  p_date date
)
returns public.transactions
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_account public.accounts;
  v_transaction public.transactions;
  v_updated_transaction public.transactions;
  v_is_pending_request boolean;
  v_other_pending_amount numeric;
  v_account_balance numeric;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can update transactions';
  end if;
  if p_type is null or p_type not in ('deposit', 'withdrawal', 'transfer') then
    raise exception 'Invalid transaction type';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception 'Transaction amount must be greater than zero';
  end if;
  if p_status is null or p_status not in ('pending', 'completed', 'failed', 'approved', 'rejected') then
    raise exception 'Invalid transaction status';
  end if;
  if p_from_account is not null and p_from_account not in ('checking', 'savings') then
    raise exception 'Invalid source account';
  end if;
  if p_date is null then
    raise exception 'Transaction date is required';
  end if;

  select * into v_transaction
  from public.transactions
  where id = p_transaction_id
  for update;
  if not found then
    raise exception 'Transaction not found';
  end if;

  v_is_pending_request := coalesce(
    v_transaction.reference like 'PENDING-TRANSFER-%'
      or v_transaction.reference like 'PENDING-WITHDRAWAL-%',
    false
  );

  if v_is_pending_request then
    if v_transaction.status <> 'pending' then
      raise exception 'This request has already been reviewed';
    end if;
    if p_status not in ('pending', 'completed', 'failed') then
      raise exception 'Pending requests can only remain pending, be completed, or fail';
    end if;
    if p_account_id is distinct from v_transaction.user_id
       or p_type <> v_transaction.type
       or p_amount <> v_transaction.amount
       or p_from_account is distinct from v_transaction.from_account then
      raise exception 'Pending request account, type, amount, and source account cannot be changed';
    end if;
  end if;

  select * into v_account
  from public.accounts
  where id = p_account_id
  for update;
  if not found then
    raise exception 'Account not found';
  end if;

  if v_is_pending_request and p_status = 'completed' then
    select coalesce(sum(amount), 0)
    into v_other_pending_amount
    from public.transactions
    where user_id = v_transaction.user_id
      and from_account = v_transaction.from_account
      and status = 'pending'
      and id <> v_transaction.id
      and (
        reference like 'PENDING-TRANSFER-%'
        or reference like 'PENDING-WITHDRAWAL-%'
      );

    if v_transaction.from_account = 'checking' then
      v_account_balance := v_account.checking_account_balance;
    elsif v_transaction.from_account = 'savings' then
      v_account_balance := v_account.savings_account_balance;
    else
      raise exception 'Pending request has an invalid source account';
    end if;

    if v_account_balance - v_other_pending_amount < v_transaction.amount then
      raise exception 'Insufficient funds to approve this pending request';
    end if;

    if v_transaction.from_account = 'checking' then
      update public.accounts
      set checking_account_balance = checking_account_balance - v_transaction.amount,
          balance = checking_account_balance - v_transaction.amount + savings_account_balance,
          updated_at = now()
      where id = v_account.id;
    else
      update public.accounts
      set savings_account_balance = savings_account_balance - v_transaction.amount,
          balance = checking_account_balance + savings_account_balance - v_transaction.amount,
          updated_at = now()
      where id = v_account.id;
    end if;
  end if;

  update public.transactions
  set user_id = v_account.id,
      email = v_account.email,
      account_name = v_account.full_name,
      user_account = v_account.account_number,
      account_number = v_account.account_number,
      type = p_type,
      amount = p_amount,
      note = coalesce(nullif(trim(p_note), ''), 'Admin transaction'),
      status = p_status,
      from_account = p_from_account,
      date = p_date,
      created_at = p_date::timestamp at time zone 'UTC'
  where id = p_transaction_id
  returning * into v_updated_transaction;

  return v_updated_transaction;
end;
$$;

revoke all on function public.admin_update_transaction(uuid, uuid, text, numeric, text, text, text, date) from public, anon;
grant execute on function public.admin_update_transaction(uuid, uuid, text, numeric, text, text, text, date) to authenticated;

create or replace function public.admin_delete_transaction(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_transaction public.transactions;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can delete transactions';
  end if;

  select * into v_transaction
  from public.transactions
  where id = p_transaction_id
  for update;
  if not found then
    raise exception 'Transaction not found';
  end if;

  delete from public.transactions where id = p_transaction_id;
end;
$$;

revoke all on function public.admin_delete_transaction(uuid) from public, anon;
grant execute on function public.admin_delete_transaction(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
