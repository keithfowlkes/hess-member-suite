# Roadmap

## Business Partners area
- [x] Database tables, policies, public directory view
- [ ] Storage buckets (partner-assets public, partner-files private) + storage policies
- [ ] Hooks: useBusinessPartners
- [ ] Public directory + microsite pages
- [ ] Member-portal directory + microsite pages (gated sections unlocked)
- [ ] Admin management page + tabbed editor
- [ ] WYSIWYG microsite editor with image upload and left/right text wrapping
- [ ] Routes in App.tsx + sidebar nav entries

## Member dashboard
- [x] Board-member-only total billed revenue card and secured revenue breakdown
- [x] Revenue breakdown paid status, search, and payment filter
- [x] Fix Board Member role assignment for Keith's account

## Board of Directors
- [x] Add role-aware Board of Directors navigation and page
- [x] Move Your Cohort Information into the new page as a tab component
- [x] Replace the dashboard revenue block with an inline revenue-breakdown tab
- [x] Verify five role-access cases, navigation references, and preview compilation
- [x] Restrict the menu, direct page access, both tabs, and revenue loading to board-role users only
- [x] Exclude Stripe card clearing fees from annual fees in every Total Revenue Breakdown view
- [ ] Signed-in Board of Directors walkthrough — unavailable because this user-managed Supabase backend cannot mint a sandbox session
- [x] Contract Information tab listing Business Contract Partners and Business Affiliates
- [x] Public partner application page, admin review queue (add, edit, delete, approve as contract partner or affiliate, decline) and decision emails
- [x] Add application document uploads and higher-education references, carried through approval to the partner listing
- [x] Add per-user new-information badges to the Board menu and tabs, cleared when each tab is viewed
- [x] Restore vertical scrolling in the revenue breakdown organization listings
- [ ] Signed-in approval walkthrough (approve a real application, decision email) — needs a signed-in administrator; not possible from the build sandbox

## Meeting polls
- [x] Poll storage and access rules
- [x] Organizer service (create, invite, remind, choose time, close, cancel, delete) and public voting service
- [x] Emails: invitation, reminder, new-answer alert, final time with calendar file, cancellation
- [x] Pages: my polls, poll detail, public voting page; dashboard block
- [ ] Signed-in walkthrough (create poll, real invitation email, choose time) — needs a signed-in person; not possible from the build sandbox

## Partner application completeness
- [x] Add optional bottom comments and show them in application review
- [x] Require all other public fields on the form and submission service
- [x] Verify required-field checks and complete submissions (mocked successful submission; live incomplete request rejected)

## HESS Member Information board directory
- [x] Secure board directory lookup limited to signed-in callers
- [x] Count-only clickable top block and read-only cohort/contact details
- [x] Simulated admin and member checks for details, scrolling, and closing
- [ ] Live signed-in directory walkthrough — unavailable because this user-managed Supabase backend cannot mint a sandbox session
