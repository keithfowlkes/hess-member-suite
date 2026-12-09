# Anonymous peer comparison on Arctic Security Monitoring

## What members will see

A new button, "Compare with other institutions", in the organization summary row of Member Security -> Arctic Security Monitoring, next to the existing Arctic Security contact button. It is shown only when the signed-in person's organization has data in the current feed period.

The button opens a modal titled "How your institution compares" with:

1. Header line: the organization's own name, the feed period (for example December 2026), and how many institutions are in the comparison (for example "compared with 431 other HESS institutions").
2. Summary sentence in plain words, for example "Your institution has fewer security events than 68% of institutions this period."
3. Comparison table, one row per measure, with the columns Your institution / Typical institution (median) / Average / Your standing:
   - Total events
   - Unique events
   - Public exposure events
   - Known vulnerabilities events
   - Suspected compromise events
   - High, medium and low urgency events
   "Your standing" is a short label such as "Better than 68%", with a green, amber or red marker.
4. A position bar per headline measure (total events, unique events): a horizontal bar showing the lower quarter, middle half and upper quarter of all institutions, with a marker for where this institution sits.
5. Risk level spread: how many institutions fall in each risk level the tab already uses, with this institution's own level highlighted.
6. Confidentiality note: "Other institutions are shown only as combined, anonymous figures. No other institution's name or individual numbers are shown, and your institution's figures are not shown to other members by name."

The modal follows the existing responsive layout of the tab (stacked on small screens, scrollable table).

## How other organizations stay anonymous

- Members can currently read only their own organization's feed rows (confirmed in the access rules), and that stays unchanged. No member gets access to other organizations' rows.
- The comparison comes from one new protected database function that returns only combined figures: the number of institutions, median, average, quarter points, the caller's own values and the caller's percentile. It never returns an organization name, an identifier, or a per-organization row.
- The function works out the caller's organization itself from their sign-in, using the same matching the current access rule uses; a member cannot ask for another organization's comparison.
- Small-group guard: a figure is returned only when at least 5 institutions contribute to it; otherwise the modal shows "Not enough institutions to compare" for that measure. The highest single value is not returned, so an outlier cannot be singled out.
- Admins using the existing "preview as institution" selector can open the same modal for the chosen institution; the function allows an organization name parameter for admins only.

## Technical details

- New migration: `public.get_arctic_peer_comparison(_organization text default null)` returning `jsonb`, `SECURITY DEFINER`, `set search_path = public`, `STABLE`.
  - Resolves the caller's organization names through `get_user_organization_ids(auth.uid())` joined to `organizations.name`, matched case-insensitively against `arctic_scan_rows.organization`. `_organization` is honoured only when `has_role(auth.uid(), 'admin')`.
  - Uses the latest `observation_time` in `arctic_scan_rows`; aggregates per organization in a CTE (events, `unique_event_group_ids`, per category, per urgency), then returns per measure: `mine`, `org_count`, `median`, `average`, `p25`, `p75`, `percentile_better` (share of institutions with a higher count). Institutions absent from a category count as 0 for that category.
  - Risk level spread computed with the same thresholds as `getRiskLevel` in `MemberArcticSecurityView.tsx`; the thresholds move to one shared constant referenced in a comment on the function so they stay in step.
  - `REVOKE EXECUTE ... FROM public, anon; GRANT EXECUTE ... TO authenticated, service_role`.
  - No table, policy or grant changes on `arctic_scan_rows`.
- Frontend:
  - `src/hooks/useArcticPeerComparison.tsx`: React Query hook calling the RPC, enabled only while the modal is open, keyed by organization and period.
  - `src/components/ArcticPeerComparisonModal.tsx`: the modal (shadcn Dialog, Table, Badge; position bars as plain divs with semantic tokens).
  - `src/components/MemberArcticSecurityView.tsx`: add the button and modal state beside the existing pricing button; pass the previewed organization name when an admin is previewing.
- Tests: a small unit test for the standing label/colour rule (percentile to "Better than X%"), beside existing tests in `src/lib`.
- Checks after building: run the function as a member and as an admin with a query to confirm the output holds no names and matches the member's own on-screen totals; confirm an anonymous caller is refused.

## Optional ideas (not included unless you ask)

- Compare against a narrower peer group (for example institutions of similar enrollment or the same state) in addition to all institutions.
- Month-over-month trend of the institution's standing across the periods already in the feed (July to December 2026).
- A matching button in the admin Member Security view for each institution row.
