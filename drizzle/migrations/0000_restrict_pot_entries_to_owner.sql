DROP POLICY IF EXISTS "Players read pot entries" ON public.pot_entries;
CREATE POLICY "Players read pot entries" ON public.pot_entries
  FOR SELECT TO authenticated USING (auth.uid() = user_id);