CREATE OR REPLACE FUNCTION public.get_board_member_directory()
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text,
  email text,
  phone text,
  primary_contact_title text,
  organization text,
  cohorts text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH board_members AS (
    SELECT ur.user_id
    FROM public.user_roles ur
    WHERE ur.role = 'board_member'
    GROUP BY ur.user_id
  ),
  board_cohorts AS (
    SELECT
      uc.user_id,
      array_agg(DISTINCT uc.cohort ORDER BY uc.cohort) AS cohorts
    FROM public.user_cohorts uc
    WHERE EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = uc.user_id
        AND ur.role = 'cohort_leader'
    )
    GROUP BY uc.user_id
  )
  SELECT
    bm.user_id,
    p.first_name,
    p.last_name,
    p.email,
    p.phone,
    p.primary_contact_title,
    p.organization,
    COALESCE(bc.cohorts, '{}'::text[]) AS cohorts
  FROM board_members bm
  LEFT JOIN public.profiles p ON p.user_id = bm.user_id
  LEFT JOIN board_cohorts bc ON bc.user_id = bm.user_id
  ORDER BY p.last_name NULLS LAST, p.first_name NULLS LAST, p.email NULLS LAST;
$$;

REVOKE ALL ON FUNCTION public.get_board_member_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_board_member_directory() TO authenticated, service_role;