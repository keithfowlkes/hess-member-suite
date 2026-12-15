CREATE TABLE public.business_partner_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  short_description text,
  description text,
  member_offer text,
  website_url text,
  categories text[] NOT NULL DEFAULT '{}',
  logo_url text,
  requested_level text,
  submitter_name text NOT NULL,
  submitter_title text,
  submitter_email text NOT NULL,
  submitter_phone text,
  contacts jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  approved_level text,
  admin_note text,
  partner_id uuid REFERENCES public.business_partners(id) ON DELETE SET NULL,
  reviewed_by uuid,
  reviewed_at timestamptz,
  decision_emailed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT business_partner_applications_status_check CHECK (status IN ('pending','approved','declined')),
  CONSTRAINT business_partner_applications_requested_level_check CHECK (requested_level IS NULL OR requested_level IN ('contract_partner','affiliate')),
  CONSTRAINT business_partner_applications_approved_level_check CHECK (approved_level IS NULL OR approved_level IN ('contract_partner','affiliate'))
);

CREATE INDEX business_partner_applications_status_idx ON public.business_partner_applications (status, created_at DESC);
CREATE INDEX business_partner_applications_partner_id_idx ON public.business_partner_applications (partner_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_partner_applications TO authenticated;
GRANT ALL ON public.business_partner_applications TO service_role;

ALTER TABLE public.business_partner_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage partner applications"
  ON public.business_partner_applications
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_business_partner_applications_updated_at
  BEFORE UPDATE ON public.business_partner_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();