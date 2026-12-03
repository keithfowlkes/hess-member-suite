ALTER TABLE public.meeting_polls
  ADD COLUMN IF NOT EXISTS zoom_link text;

COMMENT ON COLUMN public.meeting_polls.zoom_link IS 'Optional Zoom meeting URL added by the organizer when finalizing the meeting time.';