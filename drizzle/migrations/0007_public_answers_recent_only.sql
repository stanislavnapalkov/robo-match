DROP POLICY IF EXISTS "anonymous answers are public" ON public.public_answers;
CREATE POLICY "recent anonymous answers are public" ON public.public_answers
  FOR SELECT TO anon, authenticated
  USING (created_at >= now() - interval '365 days');