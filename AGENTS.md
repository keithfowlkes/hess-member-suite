# Project decisions

## Meeting polls
- Poll creation keeps explicit date/time slots with one active date and time input; adding a time never propagates it to another date. Why: organizers build independent options without accidental combinations.
- Poll times are entered, stored (`meeting_polls.timezone`) and shown everywhere (pages, emails, `.ics` with `TZID`) in the poll's own U.S. time zone, never the viewer's browser zone; the zone lists in `src/lib/meetingPolls.ts` and `supabase/functions/_shared/meeting-polls.ts` must match. Why: everyone must read the same clock time the organizer chose.
- Poll tables (`meeting_polls`, `meeting_poll_options`, `meeting_poll_invitees`, `meeting_poll_votes`) are read-only to the browser, and only for the poll's organizer; every write goes through the `meeting-polls` (signed-in organizer) or `meeting-poll-vote` (public, token) edge function. Why: voters have no account, so the link token is the only credential and must be checked server-side.
- `meeting_poll_invitees.token` is not granted to `authenticated`; always select invitee columns by name, never `*`. Why: an organizer must not be able to vote as an invitee.
- The public voting endpoint never returns other people's emails or tokens, and a share-link vote for an email already on the poll is recorded only when that person was invited and has not answered yet (confirmation with their link goes to that address, token not returned); otherwise it emails them their link instead of overwriting. Why: invited people often use the general link and must not lose their answers, while saved answers stay protected from impersonation.
- Poll emails are built in `supabase/functions/_shared/meeting-polls.ts` and sent through `centralized-email-delivery` (type `custom`), never straight to the email provider. Why: keeps branding, sender rules and `email_logs` in one place.
- Public, no-sign-in pages live under `/public/...`. Why: that prefix is what skips the confidentiality agreement panel.

## Arctic Security
- Members read only their own organization's `arctic_scan_rows`; any cross-organization comparison comes from `get_arctic_peer_comparison()`, which returns combined figures only (no names, ids or per-organization rows, nothing under 5 institutions). Why: other institutions' security data must stay anonymous.
- Risk level limits live in `src/lib/arcticSecurity.ts` and are mirrored in `get_arctic_peer_comparison()`; change both together. Why: the modal and the database must band institutions the same way.

## Board of Directors
- The Board of Directors menu, page, tabs, and revenue function require the explicit `board_member` role; `admin` and `cohort_leader` do not imply access. Why: board information is restricted to appointed board members only.
- Base-dues calculations live in `src/lib/membershipFees.ts` and are mirrored in `get_board_member_revenue_summary()`; only card-priced amounts subtract the configured Stripe clearing fee, while base-price and custom fees stay unchanged. Why: board and admin breakdowns must show the same annual dues without altering invoice records.
- Board update badges use `useBoardActivity` in both the sidebar and page; activity comes only through the `board-activity` edge function and its service-role-only `get_board_activity_summary(uuid)` RPC, while `board_tab_views` stores each board member's own viewed tabs. Why: activity must not broaden browser access to financial or partner records.
- Opening a Board tab records the latest activity timestamp returned by that summary, not the browser's current time; only that tab's badge clears, and the menu badge remains until every updated tab is viewed. Why: a change arriving during the view must not be accidentally marked as seen.
- Every accordion in a Board of Directors view starts closed; multi-section accordions use an empty default value and single-section accordions omit an open default. Why: board members choose which information to expand.

## Partner applications
- `business_partner_applications` is admin-only in the browser; the public form at `/public/partner-application` writes only through the `partner-application-submit` edge function, and approve/decline (which create the published `business_partners` row and email the submitter) go only through `partner-application-review`. Why: applicants have no account, and a listing must never be published without an admin decision.
- Submitted text is stored as plain text and turned into escaped HTML only at approval (`textToHtml`); logos are accepted only as verified PNG/JPG/WebP bytes. Why: untrusted visitors must not inject markup into member-facing listings.
- "Contract partner" vs "affiliate" is derived from the partnership level name by `partnerLevelKind` in `src/lib/partnerApplications.ts`, mirrored in `supabase/functions/_shared/partner-applications.ts`; change both together. Why: the board listing and the approval service must classify levels the same way.
- The Contract Information tab follows the Board of Directors rule (explicit `board_member`) and always shows applications read-only (`PartnerApplicationsPanel readOnly`), even to admins; managing lives in Admin → Business Partners → Applications. Board members have database read access only. Why: board members follow applications, only admins decide them.
- Undecided statuses (`pending`, `researching`, `in_negotiations`) are set by admins with a direct update and all count as Pending (`isPendingPartnerApplication`); `approved`/`declined` still go only through `partner-application-review`. Why: progress updates need no email or listing, decisions do.
- Public applications require a fresh ALTCHA payload verified by `partner-application-submit`; its GET endpoint issues challenges, and service-role-only `altcha_challenges` makes each signed nonce single-use. Why: client-only verification and reusable payloads would not stop automated submissions.

## Side menu
- Menu items carry permanent `id`s defined in `src/lib/menuCustomization.ts`; badges, keys and saved customizations refer to ids, never titles. A new sidebar item must be added to `MENU_DEFAULTS` there too. Why: admins rename and reorder items (System Settings → Menu Items, `system_settings.menu_customization`), so titles are not stable, and customization only changes names and order, never who can see an item.
