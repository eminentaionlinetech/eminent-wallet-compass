CREATE TABLE public.wallet_balances (
  user_id uuid NOT NULL,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  currency text NOT NULL CHECK (currency IN ('USD', 'GBP', 'NGN', 'KES', 'GHS')),
  -- Amounts are stored in minor units (cents, pence, kobo, ...) to avoid rounding errors.
  available_minor bigint NOT NULL DEFAULT 0,
  pending_minor bigint NOT NULL DEFAULT 0,
  total_received_minor bigint NOT NULL DEFAULT 0,
  total_sent_minor bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, environment, currency)
);

-- Balances are read-only for users; only server/admin code may change them.
GRANT SELECT ON public.wallet_balances TO authenticated;
GRANT ALL ON public.wallet_balances TO service_role;

ALTER TABLE public.wallet_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own balances" ON public.wallet_balances
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all balances" ON public.wallet_balances
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER wallet_balances_touch_updated_at
  BEFORE UPDATE ON public.wallet_balances
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();