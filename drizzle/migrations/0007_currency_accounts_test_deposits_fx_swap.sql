ALTER TYPE public.transaction_type ADD VALUE IF NOT EXISTS 'conversion';

CREATE TABLE public.currency_accounts (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  currency text NOT NULL CHECK (currency IN ('USD', 'GBP', 'NGN', 'GHS')),
  account_number text NOT NULL CHECK (account_number ~ '^[0-9]{8,13}$'),
  account_name text NOT NULL CHECK (char_length(account_name) BETWEEN 1 AND 250),
  bank_name text NOT NULL CHECK (char_length(bank_name) BETWEEN 1 AND 80),
  routing_label text CHECK (routing_label IS NULL OR char_length(routing_label) <= 40),
  routing_code text CHECK (routing_code IS NULL OR char_length(routing_code) <= 20),
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, environment, currency),
  UNIQUE (environment, currency, account_number)
);

GRANT SELECT ON public.currency_accounts TO authenticated;
GRANT ALL ON public.currency_accounts TO service_role;
ALTER TABLE public.currency_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own currency accounts" ON public.currency_accounts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all currency accounts" ON public.currency_accounts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.ensure_test_currency_accounts(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  _name text;
  _ngn text;
  _cur text;
  _len int;
  _number text;
  _label text;
  _code text;
  _made int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.kyc_verifications WHERE user_id = _user_id AND environment = 'test' AND tier >= 2) THEN
    RETURN 0;
  END IF;
  SELECT COALESCE(left(NULLIF(btrim(concat_ws(' ', legal_first_name, legal_middle_name, legal_last_name)), ''), 250), 'Eminent Wallet user')
    INTO _name FROM public.profiles WHERE id = _user_id;
  SELECT account_number INTO _ngn FROM public.virtual_accounts WHERE user_id = _user_id AND environment = 'test';

  FOREACH _cur IN ARRAY ARRAY['USD', 'NGN', 'GBP', 'GHS'] LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.currency_accounts WHERE user_id = _user_id AND environment = 'test' AND currency = _cur);
    _len := CASE _cur WHEN 'GBP' THEN 8 WHEN 'GHS' THEN 13 ELSE 10 END;
    _label := CASE _cur WHEN 'USD' THEN 'Routing number (ACH)' WHEN 'GBP' THEN 'Sort code' ELSE NULL END;
    _code := CASE _cur
      WHEN 'USD' THEN '0999' || lpad((floor(random() * 100000))::int::text, 5, '0')
      WHEN 'GBP' THEN '99-' || lpad((floor(random() * 100))::int::text, 2, '0') || '-' || lpad((floor(random() * 100))::int::text, 2, '0')
      ELSE NULL END;
    IF _cur = 'NGN' AND _ngn IS NOT NULL THEN
      _number := _ngn;
    ELSE
      LOOP
        _number := '99' || lpad((floor(random() * power(10, _len - 2)))::bigint::text, _len - 2, '0');
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.currency_accounts WHERE environment = 'test' AND currency = _cur AND account_number = _number);
      END LOOP;
    END IF;
    INSERT INTO public.currency_accounts (user_id, environment, currency, account_number, account_name, bank_name, routing_label, routing_code, provider)
    VALUES (_user_id, 'test', _cur, _number, _name, 'Eminent Sandbox Bank (test) · ' || _cur, _label, _code, 'sandbox')
    ON CONFLICT DO NOTHING;
    _made := _made + 1;
  END LOOP;
  RETURN _made;
END;
$$;

CREATE OR REPLACE FUNCTION public.simulate_test_deposit(_user_id uuid, _currency text, _amount_minor bigint, _payer text, _idempotency_key uuid)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  _row public.wallet_transactions;
  _acct public.currency_accounts;
BEGIN
  SELECT * INTO _row FROM public.wallet_transactions WHERE user_id = _user_id AND idempotency_key = _idempotency_key;
  IF FOUND THEN RETURN _row; END IF;
  IF _amount_minor IS NULL OR _amount_minor <= 0 OR _amount_minor > 1000000000000 THEN
    RAISE EXCEPTION 'invalid_amount';
  END IF;
  SELECT * INTO _acct FROM public.currency_accounts WHERE user_id = _user_id AND environment = 'test' AND currency = _currency;
  IF NOT FOUND THEN RAISE EXCEPTION 'no_account'; END IF;

  INSERT INTO public.wallet_balances (user_id, environment, currency, available_minor, total_received_minor)
  VALUES (_user_id, 'test', _currency, _amount_minor, _amount_minor)
  ON CONFLICT (user_id, environment, currency) DO UPDATE
    SET available_minor = public.wallet_balances.available_minor + EXCLUDED.available_minor,
        total_received_minor = public.wallet_balances.total_received_minor + EXCLUDED.total_received_minor;

  INSERT INTO public.wallet_transactions (
    user_id, environment, type, status, currency, amount_minor, fee_minor, total_minor, dest_currency, fx_rate,
    dest_amount_minor, method, counterparty, provider_status, provider_reference, idempotency_key
  ) VALUES (
    _user_id, 'test', 'deposit', 'completed', _currency, _amount_minor, 0, _amount_minor, _currency, 1,
    _amount_minor, 'bank_transfer',
    jsonb_build_object('type', 'funding', 'method', 'bank_transfer', 'simulated', true,
      'name', left(COALESCE(NULLIF(btrim(_payer), ''), 'Sandbox payer'), 80), 'accountNumber', _acct.account_number),
    'accepted', 'SBX-' || upper(substr(md5(random()::text), 1, 12)), _idempotency_key
  ) RETURNING * INTO _row;
  RETURN _row;
END;
$$;

CREATE OR REPLACE FUNCTION public.convert_wallet_funds(
  _user_id uuid, _from text, _to text, _amount_minor bigint, _fee_minor bigint, _fx_rate numeric,
  _dest_amount_minor bigint, _idempotency_key uuid
)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  _row public.wallet_transactions;
  _available bigint;
  _total bigint := _amount_minor + _fee_minor;
BEGIN
  SELECT * INTO _row FROM public.wallet_transactions WHERE user_id = _user_id AND idempotency_key = _idempotency_key;
  IF FOUND THEN RETURN _row; END IF;
  IF _from = _to OR _amount_minor <= 0 OR _dest_amount_minor <= 0 OR _fee_minor < 0 THEN
    RAISE EXCEPTION 'invalid_conversion';
  END IF;

  SELECT available_minor INTO _available FROM public.wallet_balances
    WHERE user_id = _user_id AND environment = 'test' AND currency = _from FOR UPDATE;
  IF COALESCE(_available, 0) < _total THEN RAISE EXCEPTION 'insufficient_funds'; END IF;

  UPDATE public.wallet_balances SET available_minor = available_minor - _total
    WHERE user_id = _user_id AND environment = 'test' AND currency = _from;
  INSERT INTO public.wallet_balances (user_id, environment, currency, available_minor)
  VALUES (_user_id, 'test', _to, _dest_amount_minor)
  ON CONFLICT (user_id, environment, currency) DO UPDATE
    SET available_minor = public.wallet_balances.available_minor + EXCLUDED.available_minor;

  INSERT INTO public.wallet_transactions (
    user_id, environment, type, status, currency, amount_minor, fee_minor, total_minor, dest_currency, fx_rate,
    dest_amount_minor, method, counterparty, provider_status, idempotency_key
  ) VALUES (
    _user_id, 'test', 'conversion', 'completed', _from, _amount_minor, _fee_minor, _total, _to, _fx_rate,
    _dest_amount_minor, 'fx_swap', jsonb_build_object('type', 'conversion', 'from', _from, 'to', _to), 'accepted', _idempotency_key
  ) RETURNING * INTO _row;
  RETURN _row;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ensure_test_currency_accounts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_test_currency_accounts(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.simulate_test_deposit(uuid, text, bigint, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.simulate_test_deposit(uuid, text, bigint, text, uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.convert_wallet_funds(uuid, text, text, bigint, bigint, numeric, bigint, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.convert_wallet_funds(uuid, text, text, bigint, bigint, numeric, bigint, uuid) TO service_role;