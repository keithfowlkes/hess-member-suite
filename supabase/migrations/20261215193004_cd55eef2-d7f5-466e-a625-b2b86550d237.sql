CREATE TABLE public.board_tab_views (
  user_id UUID NOT NULL,
  tab TEXT NOT NULL CHECK (tab IN ('cohorts', 'revenue', 'contracts')),
  viewed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tab)
);

GRANT SELECT, INSERT, UPDATE ON public.board_tab_views TO authenticated;
GRANT ALL ON public.board_tab_views TO service_role;

ALTER TABLE public.board_tab_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Board members can view their own tab views"
ON public.board_tab_views
FOR SELECT
TO authenticated
USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'board_member'));

CREATE POLICY "Board members can record their own tab views"
ON public.board_tab_views
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'board_member'));

CREATE POLICY "Board members can update their own tab views"
ON public.board_tab_views
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'board_member'))
WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'board_member'));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_board_tab_views_updated_at
BEFORE UPDATE ON public.board_tab_views
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.get_board_activity_summary()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _cohort_organizations TIMESTAMP WITH TIME ZONE;
  _cohort_profiles TIMESTAMP WITH TIME ZONE;
  _cohort_memberships TIMESTAMP WITH TIME ZONE;
  _cohort_interest_contacts TIMESTAMP WITH TIME ZONE;
  _revenue_organizations TIMESTAMP WITH TIME ZONE;
  _revenue_invoices TIMESTAMP WITH TIME ZONE;
  _contract_applications TIMESTAMP WITH TIME ZONE;
  _contract_partners TIMESTAMP WITH TIME ZONE;
  _contract_contacts TIMESTAMP WITH TIME ZONE;
  _contract_files TIMESTAMP WITH TIME ZONE;
  _contract_references TIMESTAMP WITH TIME ZONE;
  _cohorts_latest TIMESTAMP WITH TIME ZONE;
  _revenue_latest TIMESTAMP WITH TIME ZONE;
  _contracts_latest TIMESTAMP WITH TIME ZONE;
  _cohorts_viewed TIMESTAMP WITH TIME ZONE;
  _revenue_viewed TIMESTAMP WITH TIME ZONE;
  _contracts_viewed TIMESTAMP WITH TIME ZONE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'board_member') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  SELECT MAX(o.updated_at) INTO _cohort_organizations
  FROM public.organizations o
  WHERE o.membership_status = 'active';

  SELECT MAX(p.updated_at) INTO _cohort_profiles
  FROM public.profiles p
  WHERE EXISTS (
    SELECT 1 FROM public.user_cohorts uc WHERE uc.user_id = p.user_id
  ) OR EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.user_id AND ur.role = 'cohort_leader'
  );

  SELECT MAX(uc.created_at) INTO _cohort_memberships FROM public.user_cohorts uc;
  SELECT MAX(pc.created_at) INTO _cohort_interest_contacts FROM public.partner_interest_contacts pc;

  SELECT MAX(o.updated_at) INTO _revenue_organizations
  FROM public.organizations o
  WHERE o.annual_fee_amount > 0 AND o.name NOT ILIKE 'Administrator%';

  SELECT MAX(i.updated_at) INTO _revenue_invoices
  FROM public.invoices i
  JOIN public.organizations o ON o.id = i.organization_id
  WHERE o.name NOT ILIKE 'Administrator%';

  SELECT MAX(a.updated_at) INTO _contract_applications FROM public.business_partner_applications a;

  SELECT MAX(p.updated_at) INTO _contract_partners
  FROM public.business_partners p
  WHERE p.is_published = true;

  SELECT MAX(c.updated_at) INTO _contract_contacts
  FROM public.business_partner_contacts c
  JOIN public.business_partners p ON p.id = c.partner_id
  WHERE p.is_published = true;

  SELECT MAX(f.updated_at) INTO _contract_files
  FROM public.business_partner_files f
  JOIN public.business_partners p ON p.id = f.partner_id
  WHERE p.is_published = true;

  SELECT MAX(r.updated_at) INTO _contract_references
  FROM public.business_partner_references r
  JOIN public.business_partners p ON p.id = r.partner_id
  WHERE p.is_published = true;

  _cohorts_latest := GREATEST(_cohort_organizations, _cohort_profiles, _cohort_memberships, _cohort_interest_contacts);
  _revenue_latest := GREATEST(_revenue_organizations, _revenue_invoices);
  _contracts_latest := GREATEST(_contract_applications, _contract_partners, _contract_contacts, _contract_files, _contract_references);

  SELECT v.viewed_at INTO _cohorts_viewed
  FROM public.board_tab_views v
  WHERE v.user_id = auth.uid() AND v.tab = 'cohorts';
  SELECT v.viewed_at INTO _revenue_viewed
  FROM public.board_tab_views v
  WHERE v.user_id = auth.uid() AND v.tab = 'revenue';
  SELECT v.viewed_at INTO _contracts_viewed
  FROM public.board_tab_views v
  WHERE v.user_id = auth.uid() AND v.tab = 'contracts';

  RETURN jsonb_build_object(
    'cohorts', jsonb_build_object(
      'latest_activity_at', _cohorts_latest,
      'last_viewed_at', _cohorts_viewed,
      'has_updates', _cohorts_latest IS NOT NULL AND (_cohorts_viewed IS NULL OR _cohorts_latest > _cohorts_viewed)
    ),
    'revenue', jsonb_build_object(
      'latest_activity_at', _revenue_latest,
      'last_viewed_at', _revenue_viewed,
      'has_updates', _revenue_latest IS NOT NULL AND (_revenue_viewed IS NULL OR _revenue_latest > _revenue_viewed)
    ),
    'contracts', jsonb_build_object(
      'latest_activity_at', _contracts_latest,
      'last_viewed_at', _contracts_viewed,
      'has_updates', _contracts_latest IS NOT NULL AND (_contracts_viewed IS NULL OR _contracts_latest > _contracts_viewed)
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_board_activity_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_board_activity_summary() TO authenticated, service_role;