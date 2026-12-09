CREATE OR REPLACE FUNCTION public.get_arctic_peer_comparison(_organization text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
-- Returns ONLY combined, anonymous figures: never an organization name (other than the
-- caller's own), an id, or a per-organization row.
-- Risk level thresholds mirror RISK_LEVEL_THRESHOLDS in src/lib/arcticSecurity.ts; change both together.
DECLARE
  _uid uuid := auth.uid();
  _period text;
  _org text;
  _n integer;
  _measures jsonb;
  _risk jsonb;
  _my_total bigint;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  SELECT max(observation_time) INTO _period FROM public.arctic_scan_rows;
  IF _period IS NULL THEN
    RETURN jsonb_build_object('available', false, 'reason', 'no_data');
  END IF;

  IF _organization IS NOT NULL AND public.has_role(_uid, 'admin') THEN
    SELECT r.organization INTO _org
      FROM public.arctic_scan_rows r
     WHERE r.observation_time = _period AND lower(r.organization) = lower(_organization)
     LIMIT 1;
  ELSE
    SELECT r.organization INTO _org
      FROM public.arctic_scan_rows r
      JOIN public.organizations o ON lower(o.name) = lower(r.organization)
     WHERE r.observation_time = _period
       AND o.id IN (SELECT public.get_user_organization_ids(_uid))
       AND (_organization IS NULL OR lower(r.organization) = lower(_organization))
     ORDER BY r.organization
     LIMIT 1;
  END IF;

  IF _org IS NULL THEN
    RETURN jsonb_build_object('available', false, 'reason', 'no_org_data', 'period', _period);
  END IF;

  SELECT count(DISTINCT lower(organization)) INTO _n
    FROM public.arctic_scan_rows WHERE observation_time = _period;
  IF _n < 5 THEN
    RETURN jsonb_build_object('available', false, 'reason', 'too_few', 'period', _period);
  END IF;

  WITH per_org AS (
    SELECT lower(organization) AS org,
           COALESCE(sum(events), 0)::numeric AS total,
           COALESCE(sum(unique_event_group_ids), 0)::numeric AS unique_events,
           COALESCE(sum(events) FILTER (WHERE lower(category) = 'public exposure'), 0)::numeric AS public_exposure,
           COALESCE(sum(events) FILTER (WHERE lower(category) = 'known vulnerabilities'), 0)::numeric AS known_vulnerabilities,
           COALESCE(sum(events) FILTER (WHERE lower(category) NOT IN ('public exposure', 'known vulnerabilities')), 0)::numeric AS suspected_compromise,
           COALESCE(sum(events) FILTER (WHERE lower(trim(urgency)) = 'critical'), 0)::numeric AS urgency_critical,
           COALESCE(sum(events) FILTER (WHERE lower(trim(urgency)) = 'high'), 0)::numeric AS urgency_high,
           COALESCE(sum(events) FILTER (WHERE lower(trim(urgency)) = 'medium'), 0)::numeric AS urgency_medium,
           COALESCE(sum(events) FILTER (WHERE COALESCE(lower(trim(urgency)), '') NOT IN ('critical', 'high', 'medium')), 0)::numeric AS urgency_low
      FROM public.arctic_scan_rows
     WHERE observation_time = _period
     GROUP BY lower(organization)
  ),
  measures AS (
    SELECT p.org, m.key, m.v
      FROM per_org p
      CROSS JOIN LATERAL (VALUES
        ('total', p.total), ('unique_events', p.unique_events),
        ('public_exposure', p.public_exposure), ('known_vulnerabilities', p.known_vulnerabilities),
        ('suspected_compromise', p.suspected_compromise),
        ('urgency_critical', p.urgency_critical), ('urgency_high', p.urgency_high),
        ('urgency_medium', p.urgency_medium), ('urgency_low', p.urgency_low)
      ) AS m(key, v)
  ),
  mine AS (
    SELECT key, v FROM measures WHERE org = lower(_org)
  ),
  stats AS (
    SELECT m.key,
           mine.v AS mine,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY m.v) AS median,
           percentile_cont(0.25) WITHIN GROUP (ORDER BY m.v) AS p25,
           percentile_cont(0.75) WITHIN GROUP (ORDER BY m.v) AS p75,
           avg(m.v) AS average,
           count(*) FILTER (WHERE m.org <> lower(_org) AND m.v > mine.v) AS higher,
           count(*) FILTER (WHERE m.org <> lower(_org) AND m.v < mine.v) AS lower_count
      FROM measures m
      JOIN mine USING (key)
     GROUP BY m.key, mine.v
  )
  SELECT jsonb_object_agg(key, jsonb_build_object(
           'mine', mine,
           'median', round(median::numeric, 1),
           'p25', round(p25::numeric, 1),
           'p75', round(p75::numeric, 1),
           'average', round(average, 1),
           'percent_better', round(100.0 * higher / (_n - 1)),
           'percent_worse', round(100.0 * lower_count / (_n - 1))
         ))
    INTO _measures
    FROM stats;

  SELECT jsonb_build_object(
           'Low', count(*) FILTER (WHERE t <= 10),
           'Medium', count(*) FILTER (WHERE t > 10 AND t <= 100),
           'High', count(*) FILTER (WHERE t > 100 AND t <= 200),
           'Critical', count(*) FILTER (WHERE t > 200)),
         max(t) FILTER (WHERE org = lower(_org))
    INTO _risk, _my_total
    FROM (SELECT lower(organization) AS org, COALESCE(sum(events), 0) AS t
            FROM public.arctic_scan_rows WHERE observation_time = _period
           GROUP BY lower(organization)) s;

  RETURN jsonb_build_object(
    'available', true,
    'organization', _org,
    'period', _period,
    'org_count', _n,
    'measures', _measures,
    'risk_levels', _risk,
    'my_risk_level', CASE WHEN _my_total <= 10 THEN 'Low' WHEN _my_total <= 100 THEN 'Medium'
                          WHEN _my_total <= 200 THEN 'High' ELSE 'Critical' END
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_arctic_peer_comparison(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_arctic_peer_comparison(text) TO authenticated, service_role;