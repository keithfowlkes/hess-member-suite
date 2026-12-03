# Project decisions

## Meeting polls
- Poll creation keeps explicit date/time slots with one active date and time input; adding a time never propagates it to another date. Why: organizers build independent options without accidental combinations.
- Poll tables (`meeting_polls`, `meeting_poll_options`, `meeting_poll_invitees`, `meeting_poll_votes`) are read-only to the browser, and only for the poll's organizer; every write goes through the `meeting-polls` (signed-in organizer) or `meeting-poll-vote` (public, token) edge function. Why: voters have no account, so the link token is the only credential and must be checked server-side.
- `meeting_poll_invitees.token` is not granted to `authenticated`; always select invitee columns by name, never `*`. Why: an organizer must not be able to vote as an invitee.
- The public voting endpoint never returns other people's emails or tokens, and a share-link vote for an email already on the poll emails that person their link instead of overwriting. Why: prevents impersonation by typing someone's address.
- Poll emails are built in `supabase/functions/_shared/meeting-polls.ts` and sent through `centralized-email-delivery` (type `custom`), never straight to the email provider. Why: keeps branding, sender rules and `email_logs` in one place.
- Public, no-sign-in pages live under `/public/...`. Why: that prefix is what skips the confidentiality agreement panel.
