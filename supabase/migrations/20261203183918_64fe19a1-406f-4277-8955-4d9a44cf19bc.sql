CREATE TABLE public.meeting_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL,
  organizer_name text NOT NULL,
  organizer_email text NOT NULL,
  title text NOT NULL,
  description text,
  location text,
  duration_minutes integer NOT NULL DEFAULT 60,
  timezone text NOT NULL DEFAULT 'America/New_York',
  allow_maybe boolean NOT NULL DEFAULT true,
  hide_responses boolean NOT NULL DEFAULT false,
  notify_on_response boolean NOT NULL DEFAULT true,
  deadline timestamptz,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'cancelled')),
  final_option_id uuid,
  share_token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meeting_polls_organizer_id_idx ON public.meeting_polls (organizer_id);

CREATE TABLE public.meeting_poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.meeting_polls(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meeting_poll_options_poll_id_idx ON public.meeting_poll_options (poll_id, starts_at);

CREATE TABLE public.meeting_poll_invitees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.meeting_polls(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text,
  token text NOT NULL UNIQUE,
  source text NOT NULL DEFAULT 'invited' CHECK (source IN ('invited', 'link', 'organizer')),
  invite_sent_at timestamptz,
  last_reminded_at timestamptz,
  responded_at timestamptz,
  comment text,
  last_email_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX meeting_poll_invitees_poll_email_idx ON public.meeting_poll_invitees (poll_id, lower(email));

CREATE TABLE public.meeting_poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.meeting_polls(id) ON DELETE CASCADE,
  invitee_id uuid NOT NULL REFERENCES public.meeting_poll_invitees(id) ON DELETE CASCADE,
  option_id uuid NOT NULL REFERENCES public.meeting_poll_options(id) ON DELETE CASCADE,
  response text NOT NULL CHECK (response IN ('yes', 'maybe', 'no')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (invitee_id, option_id)
);
CREATE INDEX meeting_poll_votes_poll_id_idx ON public.meeting_poll_votes (poll_id);
CREATE INDEX meeting_poll_votes_option_id_idx ON public.meeting_poll_votes (option_id);

ALTER TABLE public.meeting_polls
  ADD CONSTRAINT meeting_polls_final_option_fk
  FOREIGN KEY (final_option_id) REFERENCES public.meeting_poll_options(id) ON DELETE SET NULL;
CREATE INDEX meeting_polls_final_option_id_idx ON public.meeting_polls (final_option_id);

GRANT SELECT ON public.meeting_polls TO authenticated;
GRANT SELECT ON public.meeting_poll_options TO authenticated;
GRANT SELECT ON public.meeting_poll_votes TO authenticated;
GRANT SELECT (id, poll_id, email, name, source, invite_sent_at, last_reminded_at, responded_at, comment, last_email_error, created_at, updated_at)
  ON public.meeting_poll_invitees TO authenticated;
GRANT ALL ON public.meeting_polls TO service_role;
GRANT ALL ON public.meeting_poll_options TO service_role;
GRANT ALL ON public.meeting_poll_invitees TO service_role;
GRANT ALL ON public.meeting_poll_votes TO service_role;

ALTER TABLE public.meeting_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_poll_invitees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_poll_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Organizers can view their polls"
  ON public.meeting_polls FOR SELECT TO authenticated
  USING (organizer_id = (SELECT auth.uid()));

CREATE POLICY "Organizers can view their poll options"
  ON public.meeting_poll_options FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.meeting_polls p WHERE p.id = poll_id AND p.organizer_id = (SELECT auth.uid())));

CREATE POLICY "Organizers can view their poll invitees"
  ON public.meeting_poll_invitees FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.meeting_polls p WHERE p.id = poll_id AND p.organizer_id = (SELECT auth.uid())));

CREATE POLICY "Organizers can view their poll votes"
  ON public.meeting_poll_votes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.meeting_polls p WHERE p.id = poll_id AND p.organizer_id = (SELECT auth.uid())));

CREATE TRIGGER update_meeting_polls_updated_at BEFORE UPDATE ON public.meeting_polls
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_meeting_poll_invitees_updated_at BEFORE UPDATE ON public.meeting_poll_invitees
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_meeting_poll_votes_updated_at BEFORE UPDATE ON public.meeting_poll_votes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();