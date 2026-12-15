CREATE OR REPLACE FUNCTION public.get_board_member_revenue_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _total_billed numeric;
  _paid_revenue numeric;
  _orgs jsonb;
  _card_fee numeric;
  _stripe_fee numeric;
BEGIN
  IF NOT public.has_role(auth.uid(), 'board_member') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  _card_fee := COALESCE((
    SELECT setting_value::numeric FROM public.system_settings
    WHERE setting_key = 'full_member_fee' LIMIT 1
  ), 309.27);
  _stripe_fee := COALESCE((
    SELECT setting_value::numeric FROM public.system_settings
    WHERE setting_key = 'stripe_processing_fee' LIMIT 1
  ), 9.27);

  SELECT COALESCE(SUM(
    CASE WHEN o.annual_fee_amount = _card_fee
      THEN GREATEST(o.annual_fee_amount - _stripe_fee, 0)
      ELSE o.annual_fee_amount
    END
  ), 0) INTO _total_billed
    FROM public.organizations o
   WHERE o.annual_fee_amount > 0 AND o.name NOT ILIKE 'Administrator%';

  SELECT COALESCE(SUM(
    CASE WHEN i.amount = _card_fee
      THEN GREATEST(COALESCE(i.prorated_amount, i.amount) - _stripe_fee, 0)
      ELSE COALESCE(i.prorated_amount, i.amount)
    END
  ), 0) INTO _paid_revenue
    FROM public.invoices i JOIN public.organizations o ON o.id = i.organization_id
   WHERE i.status = 'paid' AND o.name NOT ILIKE 'Administrator%';

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', o.id,
      'name', o.name,
      'membership_status', o.membership_status,
      'annual_fee_amount', CASE WHEN o.annual_fee_amount = _card_fee
        THEN GREATEST(o.annual_fee_amount - _stripe_fee, 0)
        ELSE o.annual_fee_amount
      END,
      'city', o.city,
      'state', o.state,
      'has_paid_invoice', EXISTS (
        SELECT 1 FROM public.invoices i
        WHERE i.organization_id = o.id AND i.status = 'paid'
      )
    ) ORDER BY o.name), '[]'::jsonb) INTO _orgs
    FROM public.organizations o
   WHERE o.annual_fee_amount > 0 AND o.name NOT ILIKE 'Administrator%';

  RETURN jsonb_build_object(
    'total_billed', _total_billed,
    'paid_revenue', _paid_revenue,
    'organizations', _orgs
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_board_member_revenue_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_board_member_revenue_summary() TO authenticated, service_role;