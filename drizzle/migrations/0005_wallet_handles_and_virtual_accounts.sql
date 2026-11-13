-- 1. Wallet handles: a database-generated Wallet ID, an optional @username, and a phone lookup key.
CREATE OR REPLACE FUNCTION public.generate_wallet_id()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  _id text;
BEGIN
  LOOP
    _id := 'EW' || lpad((floor(random() * 100000000))::bigint::text, 8, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE wallet_id = _id);
  END LOOP;
  RETURN _id;
END;
$$;

ALTER TABLE public.profiles ADD COLUMN wallet_id text CHECK (wallet_id IS NULL OR wallet_id ~ '^EW[0-9]{8}$');
ALTER TABLE public.profiles ADD COLUMN username text CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,20}$');
ALTER TABLE public.profiles ADD COLUMN phone_key text
  GENERATED ALWAYS AS (NULLIF(right(regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10), '')) STORED;

UPDATE public.profiles SET wallet_id = public.generate_wallet_id() WHERE wallet_id IS NULL;
ALTER TABLE public.profiles ALTER COLUMN wallet_id SET DEFAULT public.generate_wallet_id();

CREATE UNIQUE INDEX profiles_wallet_id_key ON public.profiles (wallet_id);
CREATE UNIQUE INDEX profiles_username_key ON public.profiles (username);
CREATE INDEX profiles_phone_key_idx ON public.profiles (phone_key);

-- Users may choose their own @username; the Wallet ID is never user-writable.
GRANT UPDATE (username) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.audit_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (NEW.id, 'account.created', 'user', NEW.id, jsonb_build_object('account_type', NEW.account_type));
    RETURN NEW;
  END IF;
  IF NEW.setup_completed_at IS NOT NULL AND OLD.setup_completed_at IS NULL THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id)
    VALUES (NEW.id, 'account.setup_completed', 'user', NEW.id);
  END IF;
  IF NEW.kyc_status IS DISTINCT FROM OLD.kyc_status THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (auth.uid(), 'kyc.status_changed', 'user', NEW.id, jsonb_build_object('from', OLD.kyc_status, 'to', NEW.kyc_status));
  END IF;
  IF NEW.username IS DISTINCT FROM OLD.username THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (auth.uid(), 'account.username_changed', 'user', NEW.id, jsonb_build_object('from', OLD.username, 'to', NEW.username));
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Dedicated virtual bank account numbers, one per user and environment.
CREATE TABLE public.virtual_accounts (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  account_number text NOT NULL CHECK (account_number ~ '^[0-9]{10}$'),
  account_name text NOT NULL CHECK (char_length(account_name) BETWEEN 1 AND 250),
  bank_name text NOT NULL CHECK (char_length(bank_name) BETWEEN 1 AND 80),
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 40),
  provider_reference text CHECK (provider_reference IS NULL OR char_length(provider_reference) <= 64),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, environment),
  UNIQUE (environment, account_number)
);

-- Read-only for users; only server code creates virtual accounts.
GRANT SELECT ON public.virtual_accounts TO authenticated;
GRANT ALL ON public.virtual_accounts TO service_role;

ALTER TABLE public.virtual_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own virtual accounts" ON public.virtual_accounts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all virtual accounts" ON public.virtual_accounts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER virtual_accounts_touch_updated_at
  BEFORE UPDATE ON public.virtual_accounts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.audit_virtual_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (NEW.user_id, 'account.virtual_account_created', 'user', NEW.user_id, NEW.environment,
      jsonb_build_object('bank', NEW.bank_name, 'provider', NEW.provider, 'last4', right(NEW.account_number, 4)));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (auth.uid(), 'account.virtual_account_status_changed', 'user', NEW.user_id, NEW.environment,
      jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.audit_virtual_account() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER virtual_accounts_audit
  AFTER INSERT OR UPDATE ON public.virtual_accounts
  FOR EACH ROW EXECUTE FUNCTION public.audit_virtual_account();