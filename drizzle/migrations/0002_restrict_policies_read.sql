DROP POLICY IF EXISTS "policies read" ON public.policies;
CREATE POLICY "policies read" ON public.policies FOR SELECT TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['admin','finance']::public.app_role[]));