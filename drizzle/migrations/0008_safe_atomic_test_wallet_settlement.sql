CREATE OR REPLACE FUNCTION public.ensure_test_currency_accounts(_user_id uuid) RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _name text; _ngn text; _cur text; _len int; _number text; _label text; _code text; _made int := 0;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text || ':test-wallet', 0));
 IF NOT EXISTS (SELECT 1 FROM public.kyc_verifications WHERE user_id=_user_id AND environment='test' AND tier=2) OR NOT EXISTS (SELECT 1 FROM public.account_provisioning WHERE user_id=_user_id AND environment='test' AND status='completed') THEN RETURN 0; END IF;
 SELECT COALESCE(left(NULLIF(btrim(concat_ws(' ',legal_first_name,legal_middle_name,legal_last_name)),''),250),'Eminent Wallet user') INTO _name FROM public.profiles WHERE id=_user_id;
 SELECT account_number INTO _ngn FROM public.virtual_accounts WHERE user_id=_user_id AND environment='test';
 FOREACH _cur IN ARRAY ARRAY['USD','NGN','GBP','GHS'] LOOP
  CONTINUE WHEN EXISTS (SELECT 1 FROM public.currency_accounts WHERE user_id=_user_id AND environment='test' AND currency=_cur);
  _len := CASE _cur WHEN 'GBP' THEN 8 WHEN 'GHS' THEN 13 ELSE 10 END;
  _label := CASE _cur WHEN 'USD' THEN 'Routing number (ACH)' WHEN 'GBP' THEN 'Sort code' ELSE NULL END;
  _code := CASE _cur WHEN 'USD' THEN '0999'||lpad((floor(random()*100000))::int::text,5,'0') WHEN 'GBP' THEN '99-'||lpad((floor(random()*100))::int::text,2,'0')||'-'||lpad((floor(random()*100))::int::text,2,'0') ELSE NULL END;
  IF _cur='NGN' AND _ngn IS NOT NULL THEN _number := _ngn;
  ELSE LOOP
   _number := '99'||lpad((floor(random()*power(10,_len-2)))::bigint::text,_len-2,'0');
   EXIT WHEN NOT EXISTS (SELECT 1 FROM public.currency_accounts WHERE environment='test' AND account_number=_number);
  END LOOP; END IF;
  INSERT INTO public.currency_accounts(user_id,environment,currency,account_number,account_name,bank_name,routing_label,routing_code,provider)
  VALUES(_user_id,'test',_cur,_number,_name,'Eminent Sandbox Bank (test) · '||_cur,_label,_code,'sandbox') ON CONFLICT DO NOTHING;
  _made := _made+1;
 END LOOP;
 RETURN _made;
END; $$;

CREATE OR REPLACE FUNCTION public.simulate_test_deposit(_user_id uuid,_currency text,_amount_minor bigint,_payer text,_idempotency_key uuid) RETURNS public.wallet_transactions LANGUAGE plpgsql SET search_path=public AS $$
DECLARE _row public.wallet_transactions; _acct public.currency_accounts;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text||':test-wallet',0));
 SELECT * INTO _row FROM public.wallet_transactions WHERE user_id=_user_id AND idempotency_key=_idempotency_key;
 IF FOUND THEN RETURN _row; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.kyc_verifications WHERE user_id=_user_id AND environment='test' AND tier=2) THEN RAISE EXCEPTION 'no_account'; END IF;
 IF _currency IS NULL OR _currency NOT IN ('USD','NGN','GBP','GHS') OR _amount_minor IS NULL OR _amount_minor<=0 OR _amount_minor>1000000000000 OR _idempotency_key IS NULL THEN RAISE EXCEPTION 'invalid_amount'; END IF;
 SELECT * INTO _acct FROM public.currency_accounts WHERE user_id=_user_id AND environment='test' AND currency=_currency;
 IF NOT FOUND THEN RAISE EXCEPTION 'no_account'; END IF;
 INSERT INTO public.wallet_balances(user_id,environment,currency,available_minor,total_received_minor) VALUES(_user_id,'test',_currency,_amount_minor,_amount_minor)
 ON CONFLICT(user_id,environment,currency) DO UPDATE SET available_minor=public.wallet_balances.available_minor+EXCLUDED.available_minor,total_received_minor=public.wallet_balances.total_received_minor+EXCLUDED.total_received_minor;
 INSERT INTO public.wallet_transactions(user_id,environment,type,status,currency,amount_minor,fee_minor,total_minor,dest_currency,fx_rate,dest_amount_minor,method,counterparty,provider_status,provider_reference,idempotency_key)
 VALUES(_user_id,'test','deposit','completed',_currency,_amount_minor,0,_amount_minor,_currency,1,_amount_minor,'bank_transfer',jsonb_build_object('type','funding','method','bank_transfer','simulated',true,'name',left(COALESCE(NULLIF(btrim(_payer),''),'Sandbox payer'),80),'accountNumber',_acct.account_number),'accepted','SBX-'||upper(substr(md5(random()::text),1,12)),_idempotency_key) RETURNING * INTO _row;
 RETURN _row;
END; $$;

CREATE OR REPLACE FUNCTION public.convert_wallet_funds(_user_id uuid,_from text,_to text,_amount_minor bigint,_fee_minor bigint,_fx_rate numeric,_dest_amount_minor bigint,_idempotency_key uuid) RETURNS public.wallet_transactions LANGUAGE plpgsql SET search_path=public AS $$
DECLARE _row public.wallet_transactions; _available bigint; _total bigint := _amount_minor+_fee_minor;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text||':test-wallet',0));
 SELECT * INTO _row FROM public.wallet_transactions WHERE user_id=_user_id AND idempotency_key=_idempotency_key;
 IF FOUND THEN RETURN _row; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.kyc_verifications WHERE user_id=_user_id AND environment='test' AND tier=2) THEN RAISE EXCEPTION 'kyc_required'; END IF;
 IF _from IS NULL OR _to IS NULL OR _from NOT IN ('USD','NGN','GBP','GHS') OR _to NOT IN ('USD','NGN','GBP','GHS') OR _from=_to OR _amount_minor IS NULL OR _amount_minor<=0 OR _amount_minor>1000000000000 OR _dest_amount_minor IS NULL OR _dest_amount_minor<=0 OR _fee_minor IS NULL OR _fee_minor<0 OR _fx_rate IS NULL OR _fx_rate<=0 OR _idempotency_key IS NULL THEN RAISE EXCEPTION 'invalid_conversion'; END IF;
 SELECT available_minor INTO _available FROM public.wallet_balances WHERE user_id=_user_id AND environment='test' AND currency=_from FOR UPDATE;
 IF COALESCE(_available,0)<_total THEN RAISE EXCEPTION 'insufficient_funds'; END IF;
 UPDATE public.wallet_balances SET available_minor=available_minor-_total WHERE user_id=_user_id AND environment='test' AND currency=_from;
 INSERT INTO public.wallet_balances(user_id,environment,currency,available_minor) VALUES(_user_id,'test',_to,_dest_amount_minor) ON CONFLICT(user_id,environment,currency) DO UPDATE SET available_minor=public.wallet_balances.available_minor+EXCLUDED.available_minor;
 INSERT INTO public.wallet_transactions(user_id,environment,type,status,currency,amount_minor,fee_minor,total_minor,dest_currency,fx_rate,dest_amount_minor,method,counterparty,provider_status,idempotency_key)
 VALUES(_user_id,'test','conversion','completed',_from,_amount_minor,_fee_minor,_total,_to,_fx_rate,_dest_amount_minor,'fx_swap',jsonb_build_object('type','conversion','from',_from,'to',_to,'simulated',true),'accepted',_idempotency_key) RETURNING * INTO _row;
 RETURN _row;
END; $$;
REVOKE EXECUTE ON FUNCTION public.ensure_test_currency_accounts(uuid),public.simulate_test_deposit(uuid,text,bigint,text,uuid),public.convert_wallet_funds(uuid,text,text,bigint,bigint,numeric,bigint,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_test_currency_accounts(uuid),public.simulate_test_deposit(uuid,text,bigint,text,uuid),public.convert_wallet_funds(uuid,text,text,bigint,bigint,numeric,bigint,uuid) TO service_role;