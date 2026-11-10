CREATE TYPE public.transaction_type AS ENUM ('deposit', 'send', 'withdrawal');
CREATE TYPE public.transaction_status AS ENUM ('draft', 'processing', 'completed', 'failed', 'cancelled');

CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  type public.transaction_type NOT NULL,
  status public.transaction_status NOT NULL DEFAULT 'draft',
  -- Wallet currency the transaction is charged to (send/withdrawal) or credited to (deposit).
  currency text NOT NULL CHECK (currency IN ('USD', 'GBP', 'NGN', 'KES', 'GHS')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  fee_minor bigint NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
  -- Amount leaving the source: the wallet for send/withdrawal, the payer's account for deposit.
  total_minor bigint NOT NULL CHECK (total_minor > 0),
  dest_currency text NOT NULL CHECK (dest_currency IN ('USD', 'GBP', 'NGN', 'KES', 'GHS')),
  fx_rate numeric(20, 10) NOT NULL DEFAULT 1 CHECK (fx_rate > 0),
  -- Amount arriving at the destination: recipient, bank account, or wallet (deposit).
  dest_amount_minor bigint NOT NULL CHECK (dest_amount_minor > 0),
  method text NOT NULL CHECK (char_length(method) <= 32),
  counterparty jsonb NOT NULL DEFAULT '{}'::jsonb,
  note text CHECK (note IS NULL OR char_length(note) <= 140),
  provider_status text CHECK (provider_status IS NULL OR provider_status IN ('not_connected', 'submitted', 'accepted', 'timeout', 'rejected')),
  provider_reference text CHECK (provider_reference IS NULL OR char_length(provider_reference) <= 64),
  idempotency_key uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX wallet_transactions_user_env_created_idx
  ON public.wallet_transactions (user_id, environment, created_at DESC);

-- Read-only for users; only server code creates or updates transactions.
GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own transactions" ON public.wallet_transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all transactions" ON public.wallet_transactions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER wallet_transactions_touch_updated_at
  BEFORE UPDATE ON public.wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Creates a transaction atomically. Outgoing transactions that enter 'processing' place a hold:
-- the total moves from available to pending, so it cannot be spent twice. Nothing settles here.
CREATE OR REPLACE FUNCTION public.create_wallet_transaction(
  _user_id uuid,
  _environment text,
  _type public.transaction_type,
  _status public.transaction_status,
  _currency text,
  _amount_minor bigint,
  _fee_minor bigint,
  _total_minor bigint,
  _dest_currency text,
  _fx_rate numeric,
  _dest_amount_minor bigint,
  _method text,
  _counterparty jsonb,
  _note text,
  _provider_status text,
  _idempotency_key uuid
)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  _row public.wallet_transactions;
  _available bigint;
BEGIN
  IF _status NOT IN ('draft', 'processing') THEN
    RAISE EXCEPTION 'invalid_initial_status';
  END IF;

  SELECT * INTO _row FROM public.wallet_transactions
    WHERE user_id = _user_id AND idempotency_key = _idempotency_key;
  IF FOUND THEN
    RETURN _row;
  END IF;

  IF _type IN ('send', 'withdrawal') THEN
    SELECT available_minor INTO _available FROM public.wallet_balances
      WHERE user_id = _user_id AND environment = _environment AND currency = _currency
      FOR UPDATE;
    IF COALESCE(_available, 0) < _total_minor THEN
      RAISE EXCEPTION 'insufficient_funds';
    END IF;

    IF _status = 'processing' THEN
      UPDATE public.wallet_balances
        SET available_minor = available_minor - _total_minor,
            pending_minor = pending_minor + _total_minor
        WHERE user_id = _user_id AND environment = _environment AND currency = _currency;
    END IF;
  END IF;

  INSERT INTO public.wallet_transactions (
    user_id, environment, type, status, currency, amount_minor, fee_minor, total_minor,
    dest_currency, fx_rate, dest_amount_minor, method, counterparty, note, provider_status, idempotency_key
  ) VALUES (
    _user_id, _environment, _type, _status, _currency, _amount_minor, _fee_minor, _total_minor,
    _dest_currency, _fx_rate, _dest_amount_minor, _method, COALESCE(_counterparty, '{}'::jsonb), _note,
    _provider_status, _idempotency_key
  )
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_wallet_transaction(uuid, text, public.transaction_type, public.transaction_status, text, bigint, bigint, bigint, text, numeric, bigint, text, jsonb, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_wallet_transaction(uuid, text, public.transaction_type, public.transaction_status, text, bigint, bigint, bigint, text, numeric, bigint, text, jsonb, text, text, uuid) TO service_role;

-- New accounts get simulated Test-mode funds so test flows can be exercised. Live balances start empty.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _type public.account_type := 'personal';
  _phone text := NULLIF(left(trim(NEW.raw_user_meta_data ->> 'phone'), 20), '');
BEGIN
  IF (NEW.raw_user_meta_data ->> 'account_type') IN ('personal', 'student', 'salary_earner', 'business', 'company') THEN
    _type := (NEW.raw_user_meta_data ->> 'account_type')::public.account_type;
  END IF;

  INSERT INTO public.profiles (id, account_type, phone) VALUES (NEW.id, _type, _phone);
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.wallet_balances (user_id, environment, currency, available_minor) VALUES
    (NEW.id, 'test', 'USD', 1000000),
    (NEW.id, 'test', 'GBP', 500000),
    (NEW.id, 'test', 'NGN', 500000000),
    (NEW.id, 'test', 'KES', 50000000),
    (NEW.id, 'test', 'GHS', 5000000)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

INSERT INTO public.wallet_balances (user_id, environment, currency, available_minor)
SELECT p.id, 'test', v.currency, v.amount
FROM public.profiles p
CROSS JOIN (VALUES ('USD', 1000000::bigint), ('GBP', 500000), ('NGN', 500000000), ('KES', 50000000), ('GHS', 5000000)) AS v(currency, amount)
ON CONFLICT DO NOTHING;