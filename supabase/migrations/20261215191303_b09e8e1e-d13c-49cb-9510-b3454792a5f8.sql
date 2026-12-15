CREATE POLICY "Signed-in users can view menu customization"
  ON public.system_settings
  FOR SELECT TO authenticated
  USING (setting_key = 'menu_customization');