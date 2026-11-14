-- 1. Verification states: a captured selfie waits for the automated decision; failures carry a reason.
ALTER TABLE public.kyc_verifications DROP CONSTRAINT kyc_verifications_liveness_status_check;
ALTER TABLE public.kyc_verifications ADD CONSTRAINT kyc_verifications_liveness_status_check
  CHECK (liveness_status IN ('not_started', 'captured', 'passed', 'failed', 'provider_required'));
ALTER TABLE public.kyc_verifications ADD COLUMN failure_reason text
  CHECK (failure_reason IS NULL OR failure_reason IN ('invalid_id', 'mismatch'));
ALTER TABLE public.kyc_verifications ADD COLUMN decided_at timestamptz;

-- 2. Automated account-number provisioning jobs, one per user and environment. Read-only for users.
CREATE TABLE public.account_provisioning (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  status text NOT NULL DEFAULT 'provisioning' CHECK (status IN ('provisioning', 'completed', 'failed')),
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 40),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320),
  email_status text NOT NULL DEFAULT 'pending' CHECK (email_status IN ('pending', 'sent', 'failed', 'not_configured')),
  email_sent_at timestamptz,
  requested_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz NOT NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, environment)
);

GRANT SELECT ON public.account_provisioning TO authenticated;
GRANT ALL ON public.account_provisioning TO service_role;

ALTER TABLE public.account_provisioning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own account provisioning" ON public.account_provisioning
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all account provisioning" ON public.account_provisioning
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER account_provisioning_touch_updated_at
  BEFORE UPDATE ON public.account_provisioning
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.audit_account_provisioning()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (NEW.user_id, 'account.provisioning_started', 'user', NEW.user_id, NEW.environment,
      jsonb_build_object('provider', NEW.provider, 'ready_at', NEW.ready_at));
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (NEW.user_id, CASE WHEN NEW.status = 'completed' THEN 'account.provisioning_completed' ELSE 'account.provisioning_failed' END,
      'user', NEW.user_id, NEW.environment, jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;
  IF NEW.email_status = 'sent' AND OLD.email_status IS DISTINCT FROM 'sent' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment)
    VALUES (NEW.user_id, 'account.details_emailed', 'user', NEW.user_id, NEW.environment);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.audit_account_provisioning() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER account_provisioning_audit
  AFTER INSERT OR UPDATE ON public.account_provisioning
  FOR EACH ROW EXECUTE FUNCTION public.audit_account_provisioning();

-- 3. Removing a (test) account number is audited too.
CREATE OR REPLACE FUNCTION public.audit_virtual_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (OLD.user_id, 'account.virtual_account_removed', 'user', OLD.user_id, OLD.environment,
      jsonb_build_object('last4', right(OLD.account_number, 4)));
    RETURN OLD;
  END IF;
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

DROP TRIGGER virtual_accounts_audit ON public.virtual_accounts;
CREATE TRIGGER virtual_accounts_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.virtual_accounts
  FOR EACH ROW EXECUTE FUNCTION public.audit_virtual_account();

-- 4. Completes due sandbox provisioning jobs: issues the Test account number in the user's legal name.
--    Called when the app checks a job's status, so no recurring background job is needed.
--    Live jobs are never created until a banking provider is connected.
--    The bank name must match TEST_PARTNER_BANK in src/lib/virtual-account.ts.
CREATE OR REPLACE FUNCTION public.complete_account_provisioning(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _job record;
  _number text;
  _name text;
  _done integer := 0;
BEGIN
  FOR _job IN
    SELECT p.user_id, p.environment
    FROM public.account_provisioning p
    WHERE p.status = 'provisioning'
      AND p.environment = 'test'
      AND p.provider = 'sandbox'
      AND p.ready_at <= now()
      AND p.user_id = _user_id
    FOR UPDATE SKIP LOCKED
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.kyc_verifications k
      WHERE k.user_id = _job.user_id AND k.environment = _job.environment AND k.tier >= 1
    ) THEN
      UPDATE public.account_provisioning SET status = 'failed'
      WHERE user_id = _job.user_id AND environment = _job.environment;
      CONTINUE;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.virtual_accounts v WHERE v.user_id = _job.user_id AND v.environment = _job.environment
    ) THEN
      SELECT NULLIF(btrim(concat_ws(' ', legal_first_name, legal_middle_name, legal_last_name)), '')
      INTO _name FROM public.profiles WHERE id = _job.user_id;

      LOOP
        _number := '99' || lpad((floor(random() * 100000000))::bigint::text, 8, '0');
        EXIT WHEN NOT EXISTS (
          SELECT 1 FROM public.virtual_accounts WHERE environment = _job.environment AND account_number = _number
        );
      END LOOP;

      INSERT INTO public.virtual_accounts (user_id, environment, account_number, account_name, bank_name, provider, provider_reference)
      VALUES (_job.user_id, _job.environment, _number, COALESCE(left(_name, 250), 'Eminent Wallet user'),
        'Eminent Sandbox Bank (test)', 'sandbox', 'SBX-' || upper(substr(md5(random()::text), 1, 12)));
    END IF;

    UPDATE public.account_provisioning SET status = 'completed', completed_at = now()
    WHERE user_id = _job.user_id AND environment = _job.environment;
    _done := _done + 1;
  END LOOP;
  RETURN _done;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_account_provisioning(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_account_provisioning(uuid) TO service_role;