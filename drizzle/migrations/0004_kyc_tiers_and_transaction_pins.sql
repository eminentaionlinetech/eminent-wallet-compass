-- 1. Identity verification per user and environment (test / live). Only masked ID numbers are stored.
CREATE TABLE public.kyc_verifications (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  country text NOT NULL CHECK (char_length(country) = 2),
  id_documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  id_status text NOT NULL DEFAULT 'not_started'
    CHECK (id_status IN ('not_started', 'pending', 'verified', 'failed', 'provider_required')),
  liveness_status text NOT NULL DEFAULT 'not_started'
    CHECK (liveness_status IN ('not_started', 'passed', 'failed', 'provider_required')),
  tier smallint GENERATED ALWAYS AS (
    CASE
      WHEN id_status = 'verified' AND liveness_status = 'passed' THEN 2
      WHEN id_status = 'verified' THEN 1
      ELSE 0
    END
  ) STORED,
  id_submitted_at timestamptz,
  liveness_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, environment)
);

GRANT SELECT ON public.kyc_verifications TO authenticated;
GRANT ALL ON public.kyc_verifications TO service_role;

ALTER TABLE public.kyc_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own verification" ON public.kyc_verifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all verifications" ON public.kyc_verifications
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER kyc_verifications_touch_updated_at
  BEFORE UPDATE ON public.kyc_verifications
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 2. Transaction PIN. The hash is never readable by users; they may only see whether a PIN exists and lock state.
CREATE TABLE public.transaction_pins (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  pin_hash text NOT NULL,
  failed_attempts smallint NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT (user_id, failed_attempts, locked_until, created_at, updated_at) ON public.transaction_pins TO authenticated;
GRANT ALL ON public.transaction_pins TO service_role;

ALTER TABLE public.transaction_pins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own PIN status" ON public.transaction_pins
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER transaction_pins_touch_updated_at
  BEFORE UPDATE ON public.transaction_pins
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3. Set or change a PIN (changing requires the current PIN). Wrong current PINs count toward the lockout.
CREATE OR REPLACE FUNCTION public.set_transaction_pin(_user_id uuid, _pin text, _current_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  _row public.transaction_pins;
  _attempts int;
BEGIN
  IF _pin IS NULL OR _pin !~ '^[0-9]{4}$' THEN
    RETURN jsonb_build_object('result', 'invalid_format');
  END IF;

  SELECT * INTO _row FROM public.transaction_pins WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.transaction_pins (user_id, pin_hash) VALUES (_user_id, extensions.crypt(_pin, extensions.gen_salt('bf', 10)));
    RETURN jsonb_build_object('result', 'set');
  END IF;

  IF _row.locked_until IS NOT NULL AND _row.locked_until > now() THEN
    RETURN jsonb_build_object('result', 'locked', 'locked_until', _row.locked_until);
  END IF;
  IF _row.locked_until IS NOT NULL THEN
    _row.failed_attempts := 0;
  END IF;

  IF _current_pin IS NULL OR _row.pin_hash <> extensions.crypt(_current_pin, _row.pin_hash) THEN
    _attempts := _row.failed_attempts + 1;
    UPDATE public.transaction_pins
      SET failed_attempts = _attempts,
          locked_until = CASE WHEN _attempts >= 5 THEN now() + interval '15 minutes' ELSE NULL END
      WHERE user_id = _user_id;
    IF _attempts >= 5 THEN
      RETURN jsonb_build_object('result', 'locked', 'locked_until', now() + interval '15 minutes');
    END IF;
    RETURN jsonb_build_object('result', 'invalid_current', 'attempts_left', 5 - _attempts);
  END IF;

  UPDATE public.transaction_pins
    SET pin_hash = extensions.crypt(_pin, extensions.gen_salt('bf', 10)), failed_attempts = 0, locked_until = NULL
    WHERE user_id = _user_id;
  RETURN jsonb_build_object('result', 'changed');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_transaction_pin(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_transaction_pin(uuid, text, text) TO service_role;

-- 4. Check a PIN before a transfer or withdrawal. Five wrong tries lock it for 15 minutes.
CREATE OR REPLACE FUNCTION public.verify_transaction_pin(_user_id uuid, _pin text)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  _row public.transaction_pins;
  _attempts int;
BEGIN
  SELECT * INTO _row FROM public.transaction_pins WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'not_set');
  END IF;

  IF _row.locked_until IS NOT NULL AND _row.locked_until > now() THEN
    RETURN jsonb_build_object('result', 'locked', 'locked_until', _row.locked_until);
  END IF;
  IF _row.locked_until IS NOT NULL THEN
    _row.failed_attempts := 0;
  END IF;

  IF _pin IS NULL OR _pin !~ '^[0-9]{4}$' OR _row.pin_hash <> extensions.crypt(_pin, _row.pin_hash) THEN
    _attempts := _row.failed_attempts + 1;
    UPDATE public.transaction_pins
      SET failed_attempts = _attempts,
          locked_until = CASE WHEN _attempts >= 5 THEN now() + interval '15 minutes' ELSE NULL END
      WHERE user_id = _user_id;
    IF _attempts >= 5 THEN
      RETURN jsonb_build_object('result', 'locked', 'locked_until', now() + interval '15 minutes');
    END IF;
    RETURN jsonb_build_object('result', 'invalid', 'attempts_left', 5 - _attempts);
  END IF;

  IF _row.failed_attempts <> 0 OR _row.locked_until IS NOT NULL THEN
    UPDATE public.transaction_pins SET failed_attempts = 0, locked_until = NULL WHERE user_id = _user_id;
  END IF;
  RETURN jsonb_build_object('result', 'ok');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.verify_transaction_pin(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_transaction_pin(uuid, text) TO service_role;

-- 5. Audit trail for verification and PIN changes (never includes ID numbers or PINs).
CREATE OR REPLACE FUNCTION public.audit_kyc_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (OLD.user_id, 'kyc.verification_reset', 'user', OLD.user_id, OLD.environment, jsonb_build_object('tier', OLD.tier));
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.id_status IS DISTINCT FROM OLD.id_status OR NEW.id_submitted_at IS DISTINCT FROM OLD.id_submitted_at THEN
    IF NEW.id_status <> 'not_started' THEN
      INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
      VALUES (NEW.user_id, 'kyc.identity_submitted', 'user', NEW.user_id, NEW.environment,
        jsonb_build_object('country', NEW.country, 'status', NEW.id_status,
          'documents', (SELECT COALESCE(jsonb_agg(d -> 'type'), '[]'::jsonb) FROM jsonb_array_elements(NEW.id_documents) d)));
    END IF;
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.liveness_status <> 'not_started')
     OR (TG_OP = 'UPDATE' AND (NEW.liveness_status IS DISTINCT FROM OLD.liveness_status OR NEW.liveness_checked_at IS DISTINCT FROM OLD.liveness_checked_at)) THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (NEW.user_id, 'kyc.liveness_checked', 'user', NEW.user_id, NEW.environment, jsonb_build_object('status', NEW.liveness_status));
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.tier > 0) OR (TG_OP = 'UPDATE' AND NEW.tier IS DISTINCT FROM OLD.tier) THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, environment, metadata)
    VALUES (NEW.user_id, 'kyc.tier_changed', 'user', NEW.user_id, NEW.environment,
      jsonb_build_object('from', CASE WHEN TG_OP = 'INSERT' THEN 0 ELSE OLD.tier END, 'to', NEW.tier));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER kyc_verifications_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.kyc_verifications
  FOR EACH ROW EXECUTE FUNCTION public.audit_kyc_verification();

CREATE OR REPLACE FUNCTION public.audit_transaction_pin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id)
    VALUES (NEW.user_id, 'security.pin_set', 'user', NEW.user_id);
    RETURN NEW;
  END IF;
  IF NEW.pin_hash IS DISTINCT FROM OLD.pin_hash THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id)
    VALUES (NEW.user_id, 'security.pin_changed', 'user', NEW.user_id);
  END IF;
  IF NEW.locked_until IS NOT NULL AND (OLD.locked_until IS NULL OR OLD.locked_until <= now()) THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES (NEW.user_id, 'security.pin_locked', 'user', NEW.user_id, jsonb_build_object('locked_until', NEW.locked_until));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER transaction_pins_audit
  AFTER INSERT OR UPDATE ON public.transaction_pins
  FOR EACH ROW EXECUTE FUNCTION public.audit_transaction_pin();