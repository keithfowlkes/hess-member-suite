ALTER TABLE public.business_partner_applications
  ADD COLUMN IF NOT EXISTS documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS institution_references jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.business_partner_applications
  ADD CONSTRAINT business_partner_applications_documents_array
    CHECK (jsonb_typeof(documents) = 'array'),
  ADD CONSTRAINT business_partner_applications_institution_references_array
    CHECK (jsonb_typeof(institution_references) = 'array');