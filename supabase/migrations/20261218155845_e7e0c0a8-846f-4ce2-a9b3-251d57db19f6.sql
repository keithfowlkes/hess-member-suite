ALTER TABLE public.business_partner_applications
  DROP CONSTRAINT business_partner_applications_partner_id_fkey;

ALTER TABLE public.business_partner_applications
  ADD CONSTRAINT business_partner_applications_partner_id_fkey
  FOREIGN KEY (partner_id)
  REFERENCES public.business_partners(id)
  ON DELETE SET NULL;