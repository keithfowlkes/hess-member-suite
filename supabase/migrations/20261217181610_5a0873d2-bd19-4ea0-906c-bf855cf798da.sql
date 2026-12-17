CREATE TABLE public.altcha_challenges (
  nonce text PRIMARY KEY,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX altcha_challenges_expires_at_idx ON public.altcha_challenges (expires_at);

GRANT SELECT, INSERT, DELETE ON public.altcha_challenges TO service_role;

ALTER TABLE public.altcha_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only the application service can use ALTCHA challenges"
ON public.altcha_challenges
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);