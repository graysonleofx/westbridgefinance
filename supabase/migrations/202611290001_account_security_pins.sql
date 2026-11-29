begin;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.account_security_pins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  login_pin_hash text,
  transfer_pin_hash text,
  login_failed_attempts smallint not null default 0,
  login_locked_until timestamptz,
  transfer_failed_attempts smallint not null default 0,
  transfer_locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_security_pins_login_attempts_range check (login_failed_attempts between 0 and 5),
  constraint account_security_pins_transfer_attempts_range check (transfer_failed_attempts between 0 and 5)
);

alter table public.account_security_pins enable row level security;
revoke all on table public.account_security_pins from public, anon, authenticated;

create or replace function public.get_account_pin_status()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_pins public.account_security_pins;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_pins
  from public.account_security_pins
  where user_id = auth.uid();

  return jsonb_build_object(
    'login_pin_set', coalesce(v_pins.login_pin_hash is not null, false),
    'transfer_pin_set', coalesce(v_pins.transfer_pin_hash is not null, false)
  );
end;
$$;

create or replace function public.set_missing_account_pins(
  p_login_pin text default null,
  p_transfer_pin text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_pins public.account_security_pins;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_login_pin is null and p_transfer_pin is null then
    raise exception 'At least one PIN is required';
  end if;
  if p_login_pin is not null and p_login_pin !~ '^[0-9]{6}$' then
    raise exception 'Login PIN must contain exactly 6 digits';
  end if;
  if p_transfer_pin is not null and p_transfer_pin !~ '^[0-9]{6}$' then
    raise exception 'Transfer PIN must contain exactly 6 digits';
  end if;
  if p_login_pin is not null and p_transfer_pin is not null and p_login_pin = p_transfer_pin then
    raise exception 'Login and transfer PINs must be different';
  end if;

  insert into public.account_security_pins (user_id)
  values (auth.uid())
  on conflict (user_id) do nothing;

  select * into v_pins
  from public.account_security_pins
  where user_id = auth.uid()
  for update;

  if p_login_pin is not null and v_pins.login_pin_hash is not null then
    raise exception 'Login PIN is already configured';
  end if;
  if p_transfer_pin is not null and v_pins.transfer_pin_hash is not null then
    raise exception 'Transfer PIN is already configured';
  end if;
  if p_login_pin is not null
     and v_pins.transfer_pin_hash is not null
     and extensions.crypt(p_login_pin, v_pins.transfer_pin_hash) = v_pins.transfer_pin_hash then
    raise exception 'Login and transfer PINs must be different';
  end if;
  if p_transfer_pin is not null
     and v_pins.login_pin_hash is not null
     and extensions.crypt(p_transfer_pin, v_pins.login_pin_hash) = v_pins.login_pin_hash then
    raise exception 'Login and transfer PINs must be different';
  end if;

  update public.account_security_pins
  set login_pin_hash = case
        when p_login_pin is null then login_pin_hash
        else extensions.crypt(p_login_pin, extensions.gen_salt('bf', 12))
      end,
      transfer_pin_hash = case
        when p_transfer_pin is null then transfer_pin_hash
        else extensions.crypt(p_transfer_pin, extensions.gen_salt('bf', 12))
      end,
      updated_at = now()
  where user_id = auth.uid();
end;
$$;

create or replace function public._verify_account_pin(p_pin_kind text, p_pin text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_pins public.account_security_pins;
  v_pin_hash text;
  v_failed_attempts smallint;
  v_locked_until timestamptz;
  v_new_attempts smallint;
begin
  if auth.uid() is null then
    return 'not_configured';
  end if;
  if p_pin_kind not in ('login', 'transfer') then
    raise exception 'Invalid PIN type';
  end if;

  select * into v_pins
  from public.account_security_pins
  where user_id = auth.uid()
  for update;

  if not found then
    return 'not_configured';
  end if;

  if p_pin_kind = 'login' then
    v_pin_hash := v_pins.login_pin_hash;
    v_failed_attempts := v_pins.login_failed_attempts;
    v_locked_until := v_pins.login_locked_until;
  else
    v_pin_hash := v_pins.transfer_pin_hash;
    v_failed_attempts := v_pins.transfer_failed_attempts;
    v_locked_until := v_pins.transfer_locked_until;
  end if;

  if v_pin_hash is null then
    return 'not_configured';
  end if;
  if v_locked_until is not null and v_locked_until > now() then
    return 'locked';
  end if;
  if v_locked_until is not null then
    v_failed_attempts := 0;
  end if;

  if p_pin ~ '^[0-9]{6}$' and extensions.crypt(p_pin, v_pin_hash) = v_pin_hash then
    if p_pin_kind = 'login' then
      update public.account_security_pins
      set login_failed_attempts = 0, login_locked_until = null, updated_at = now()
      where user_id = auth.uid();
    else
      update public.account_security_pins
      set transfer_failed_attempts = 0, transfer_locked_until = null, updated_at = now()
      where user_id = auth.uid();
    end if;
    return 'verified';
  end if;

  v_new_attempts := least(coalesce(v_failed_attempts, 0) + 1, 5);
  if p_pin_kind = 'login' then
    update public.account_security_pins
    set login_failed_attempts = v_new_attempts,
        login_locked_until = case when v_new_attempts >= 5 then now() + interval '15 minutes' else null end,
        updated_at = now()
    where user_id = auth.uid();
  else
    update public.account_security_pins
    set transfer_failed_attempts = v_new_attempts,
        transfer_locked_until = case when v_new_attempts >= 5 then now() + interval '15 minutes' else null end,
        updated_at = now()
    where user_id = auth.uid();
  end if;

  return case when v_new_attempts >= 5 then 'locked' else 'invalid' end;
end;
$$;

create or replace function public.verify_login_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_result text;
begin
  v_result := public._verify_account_pin('login', p_pin);
  return jsonb_build_object(
    'verified', v_result = 'verified',
    'locked', v_result = 'locked',
    'not_configured', v_result = 'not_configured'
  );
end;
$$;

revoke all on function public.get_account_pin_status() from public, anon;
revoke all on function public.set_missing_account_pins(text, text) from public, anon;
revoke all on function public._verify_account_pin(text, text) from public, anon, authenticated;
revoke all on function public.verify_login_pin(text) from public, anon;
grant execute on function public.get_account_pin_status() to authenticated;
grant execute on function public.set_missing_account_pins(text, text) to authenticated;
grant execute on function public.verify_login_pin(text) to authenticated;

drop function if exists public.process_transfer(text, numeric, text, text, text, text, text, text);
create function public.process_transfer(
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
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_from_account is null or p_from_account not in ('checking', 'savings') then
    raise exception 'Invalid source account';
  end if;
  if p_amount is null or p_amount < 10 then
    raise exception 'Transfer amount must be at least 10';
  end if;

  select * into v_account
  from public.accounts
  where id = auth.uid()
  for update;
  if not found then
    raise exception 'Account profile not found';
  end if;
  if v_account.status <> 'active' then
    raise exception 'Account is not active';
  end if;
  if public._verify_account_pin('transfer', p_transfer_pin) <> 'verified' then
    return null;
  end if;
  if (p_from_account = 'checking' and v_account.checking_account_balance < p_amount)
     or (p_from_account = 'savings' and v_account.savings_account_balance < p_amount) then
    raise exception 'Insufficient funds';
  end if;

  if p_from_account = 'checking' then
    update public.accounts
    set checking_account_balance = checking_account_balance - p_amount
    where id = v_account.id;
  else
    update public.accounts
    set savings_account_balance = savings_account_balance - p_amount
    where id = v_account.id;
  end if;

  insert into public.transactions (
    user_id, email, account_name, user_account, account_number, routing_number,
    swift_code, bank_name, amount, note, from_account, type, status, reference, date
  ) values (
    v_account.id, v_account.email, p_account_name, v_account.account_number,
    p_account_number, p_routing_number, p_swift_code, p_bank_name,
    p_amount, nullif(trim(p_note), ''), p_from_account, 'transfer', 'completed',
    'TRANSFER-' || gen_random_uuid()::text, current_date
  ) returning * into v_transaction;

  return v_transaction;
end;
$$;

drop function if exists public.process_withdrawal(text, numeric, text, text, text, text, text, text);
create function public.process_withdrawal(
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
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_from_account is null or p_from_account not in ('checking', 'savings') then
    raise exception 'Invalid source account';
  end if;
  if p_amount is null or p_amount < 10 then
    raise exception 'Withdrawal amount must be at least 10';
  end if;

  select * into v_account
  from public.accounts
  where id = auth.uid()
  for update;
  if not found then
    raise exception 'Account profile not found';
  end if;
  if v_account.status <> 'active' then
    raise exception 'Account is not active';
  end if;
  if public._verify_account_pin('transfer', p_transfer_pin) <> 'verified' then
    return null;
  end if;
  if (p_from_account = 'checking' and v_account.checking_account_balance < p_amount)
     or (p_from_account = 'savings' and v_account.savings_account_balance < p_amount) then
    raise exception 'Insufficient funds';
  end if;

  if p_from_account = 'checking' then
    update public.accounts
    set checking_account_balance = checking_account_balance - p_amount
    where id = v_account.id;
  else
    update public.accounts
    set savings_account_balance = savings_account_balance - p_amount
    where id = v_account.id;
  end if;

  insert into public.transactions (
    user_id, email, account_name, user_account, account_number, routing_number,
    swift_code, bank_name, amount, note, from_account, type, status, reference, date
  ) values (
    v_account.id, v_account.email, p_account_name, v_account.account_number,
    p_account_number, p_routing_number, p_swift_code, p_bank_name,
    p_amount, nullif(trim(p_note), ''), p_from_account, 'withdrawal', 'completed',
    'WITHDRAW-' || gen_random_uuid()::text, current_date
  ) returning * into v_transaction;

  return v_transaction;
end;
$$;

revoke all on function public.process_transfer(text, numeric, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.process_withdrawal(text, numeric, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.process_transfer(text, numeric, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.process_withdrawal(text, numeric, text, text, text, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';

commit;
