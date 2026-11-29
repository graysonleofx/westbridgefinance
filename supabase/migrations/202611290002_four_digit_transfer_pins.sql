begin;

-- Force existing users to create a four-digit transfer PIN; login PINs remain unchanged.
update public.account_security_pins
set transfer_pin_hash = null,
    transfer_failed_attempts = 0,
    transfer_locked_until = null,
    updated_at = now()
where transfer_pin_hash is not null;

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
  if p_transfer_pin is not null and p_transfer_pin !~ '^[0-9]{4}$' then
    raise exception 'Transfer PIN must contain exactly 4 digits';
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

  if (
    (p_pin_kind = 'login' and p_pin ~ '^[0-9]{6}$')
    or (p_pin_kind = 'transfer' and p_pin ~ '^[0-9]{4}$')
  ) and extensions.crypt(p_pin, v_pin_hash) = v_pin_hash then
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

notify pgrst, 'reload schema';

commit;
