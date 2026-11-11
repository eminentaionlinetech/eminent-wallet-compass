-- 1. Unique, human-readable receipt reference for every transaction.
CREATE OR REPLACE FUNCTION public.generate_tx_reference()
RETURNS text
LANGUAGE sql
VOLATILE
SET search_path = public
AS $$
  SELECT 'EW-' || to_char(now() AT TIME ZONE 'utc', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 8))
$$;

ALTER TABLE public.wallet_transactions ADD COLUMN reference text;
UPDATE public.wallet_transactions
  SET reference = 'EW-' || to_char(created_at AT TIME ZONE 'utc', 'YYMMDD') || '-' || upper(substr(md5(id::text), 1, 8))
  WHERE reference IS NULL;
ALTER TABLE public.wallet_transactions ALTER COLUMN reference SET DEFAULT public.generate_tx_reference();
ALTER TABLE public.wallet_transactions ALTER COLUMN reference SET NOT NULL;
ALTER TABLE public.wallet_transactions ADD CONSTRAINT wallet_transactions_reference_key UNIQUE (reference);

-- 2. KYC verification documents. Read-only for owners and admins; only server code writes.
CREATE TYPE public.kyc_document_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.kyc_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('passport', 'national_id', 'drivers_license', 'proof_of_address', 'business_registration')),
  file_name text NOT NULL CHECK (char_length(file_name) <= 200),
  status public.kyc_document_status NOT NULL DEFAULT 'pending',
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 500),
  reviewed_by uuid,
  reviewed_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX kyc_documents_status_submitted_idx ON public.kyc_documents (status, submitted_at);
CREATE INDEX kyc_documents_user_idx ON public.kyc_documents (user_id);

GRANT SELECT ON public.kyc_documents TO authenticated;
GRANT ALL ON public.kyc_documents TO service_role;

ALTER TABLE public.kyc_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own KYC documents" ON public.kyc_documents
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all KYC documents" ON public.kyc_documents
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER kyc_documents_touch_updated_at
  BEFORE UPDATE ON public.kyc_documents
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3. Append-only audit log, written by database triggers. Admins can read it.
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL CHECK (char_length(action) <= 64),
  target_type text NOT NULL CHECK (char_length(target_type) <= 32),
  target_id uuid,
  environment text CHECK (environment IS NULL OR environment IN ('test', 'live')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_created_idx ON public.audit_logs (created_at DESC);
CREATE INDEX audit_logs_action_created_idx ON public.audit_logs (action, created_at DESC);

GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view audit logs" ON public.audit_logs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.audit_wallet_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (NEW.user_id, 'transaction.created', 'transaction', NEW.id, NEW.environment,
      jsonb_build_object('type', NEW.type, 'status', NEW.status, 'currency', NEW.currency, 'reference', NEW.reference));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (auth.uid(), 'transaction.status_changed', 'transaction', NEW.id, NEW.environment,
      jsonb_build_object('from', OLD.status, 'to', NEW.status, 'reference', NEW.reference));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER wallet_transactions_audit
  AFTER INSERT OR UPDATE ON public.wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.audit_wallet_transaction();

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
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_audit
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.audit_profile();

CREATE OR REPLACE FUNCTION public.audit_kyc_document()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (NEW.user_id, 'kyc.document_submitted', 'kyc_document', NEW.id, jsonb_build_object('document_type', NEW.document_type));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (COALESCE(NEW.reviewed_by, auth.uid()), 'kyc.document_reviewed', 'kyc_document', NEW.id,
      jsonb_build_object('decision', NEW.status, 'user_id', NEW.user_id));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER kyc_documents_audit
  AFTER INSERT OR UPDATE ON public.kyc_documents
  FOR EACH ROW EXECUTE FUNCTION public.audit_kyc_document();

CREATE OR REPLACE FUNCTION public.audit_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (auth.uid(), 'role.granted', 'user', NEW.user_id, jsonb_build_object('role', NEW.role));
    RETURN NEW;
  END IF;
  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (auth.uid(), 'role.revoked', 'user', OLD.user_id, jsonb_build_object('role', OLD.role));
  RETURN OLD;
END;
$$;

CREATE TRIGGER user_roles_audit
  AFTER INSERT OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_user_role();

REVOKE EXECUTE ON FUNCTION public.audit_wallet_transaction() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_kyc_document() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_user_role() FROM PUBLIC, anon, authenticated;

-- Backfill history that happened before auditing existed.
INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata, created_at)
SELECT p.id, 'account.created', 'user', p.id, jsonb_build_object('account_type', p.account_type, 'backfilled', true), p.created_at
FROM public.profiles p;

INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata, created_at)
SELECT t.user_id, 'transaction.created', 'transaction', t.id, t.environment,
  jsonb_build_object('type', t.type, 'status', t.status, 'currency', t.currency, 'reference', t.reference, 'backfilled', true), t.created_at
FROM public.wallet_transactions t;