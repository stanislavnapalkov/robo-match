CREATE TABLE public.public_answers (
  id uuid PRIMARY KEY REFERENCES public.match_submissions(id) ON DELETE CASCADE,
  toy_types text NOT NULL,
  floors text NOT NULL,
  floor_surface text NOT NULL,
  budget text NOT NULL,
  verdict text NOT NULL,
  robot_name text,
  created_at timestamptz NOT NULL
);
GRANT SELECT ON public.public_answers TO anon, authenticated;
GRANT ALL ON public.public_answers TO service_role;
ALTER TABLE public.public_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anonymous answers are public" ON public.public_answers FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.public_answers
SELECT id, toy_types, floors, floor_surface, budget, verdict, robot_name, created_at FROM public.match_submissions;

CREATE OR REPLACE FUNCTION public.sync_public_answer()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  INSERT INTO public.public_answers (id, toy_types, floors, floor_surface, budget, verdict, robot_name, created_at)
  VALUES (NEW.id, NEW.toy_types, NEW.floors, NEW.floor_surface, NEW.budget, NEW.verdict, NEW.robot_name, NEW.created_at)
  ON CONFLICT (id) DO UPDATE SET toy_types = EXCLUDED.toy_types, floors = EXCLUDED.floors,
    floor_surface = EXCLUDED.floor_surface, budget = EXCLUDED.budget, verdict = EXCLUDED.verdict,
    robot_name = EXCLUDED.robot_name;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_public_answer() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER match_submissions_sync_public AFTER INSERT OR UPDATE ON public.match_submissions
FOR EACH ROW EXECUTE FUNCTION public.sync_public_answer();

CREATE OR REPLACE FUNCTION public.public_match_answers()
RETURNS TABLE(id uuid, toy_types text, floors text, floor_surface text, budget text, verdict text, robot_name text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  SELECT id, toy_types, floors, floor_surface, budget, verdict, robot_name, created_at
  FROM public.public_answers ORDER BY created_at DESC LIMIT 500
$$;

DROP POLICY IF EXISTS "categories read" ON public.categories;
CREATE POLICY "categories read staff" ON public.categories FOR SELECT TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['finance','admin']::app_role[]));