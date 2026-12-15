ALTER TABLE public.business_partner_applications
  DROP CONSTRAINT business_partner_applications_status_check;
ALTER TABLE public.business_partner_applications
  ADD CONSTRAINT business_partner_applications_status_check
  CHECK (status IN ('pending','researching','in_negotiations','approved','declined'));

CREATE POLICY "Board members can view partner applications"
  ON public.business_partner_applications
  FOR SELECT TO authenticated
  USING (public.has_role((select auth.uid()), 'board_member'::app_role));