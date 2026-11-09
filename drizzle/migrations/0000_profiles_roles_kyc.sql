CREATE TYPE public.account_type AS ENUM ('personal', 'student', 'salary_earner', 'business', 'company');
CREATE TYPE public.kyc_status AS ENUM ('not_started', 'pending', 'verified', 'rejected');
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  account_type public.account_type NOT NULL DEFAULT 'personal',
  phone text CHECK (phone IS NULL OR char_length(phone) <= 20),
  legal_first_name text CHECK (legal_first_name IS NULL OR char_length(legal_first_name) <= 80),
  legal_middle_name text CHECK (legal_middle_name IS NULL OR char_length(legal_middle_name) <= 80),
  legal_last_name text CHECK (legal_last_name IS NULL OR char_length(legal_last_name) <= 80),
  date_of_birth date,
  country text CHECK (country IS NULL OR char_length(country) = 2),
  address_line1 text CHECK (address_line1 IS NULL OR char_length(address_line1) <= 120),
  address_line2 text CHECK (address_line2 IS NULL OR char_length(address_line2) <= 120),
  city text CHECK (city IS NULL OR char_length(city) <= 80),
  state_region text CHECK (state_region IS NULL OR char_length(state_region) <= 80),
  postal_code text CHECK (postal_code IS NULL OR char_length(postal_code) <= 16),
  kyc_status public.kyc_status NOT NULL DEFAULT 'not_started',
  setup_completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.profiles TO authenticated;
-- Users may edit their own details, but never their KYC status or account timestamps.
GRANT UPDATE (account_type, phone, legal_first_name, legal_middle_name, legal_last_name, date_of_birth,
  country, address_line1, address_line2, city, state_region, postal_code, setup_completed_at)
  ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_touch_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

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
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();