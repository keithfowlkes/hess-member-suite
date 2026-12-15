DROP POLICY "Members view published files and admins view application files" ON storage.objects;

CREATE POLICY "Members view published files and admins and board view application files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'partner-files'
    AND (
      name NOT LIKE 'applications/%'
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'board_member')
    )
  );