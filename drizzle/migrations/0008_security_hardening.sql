-- Preserve existing administrators; never grant admin through public signup.
CREATE OR REPLACE FUNCTION public.handle_new_chore_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS on_auth_user_confirmed_chore ON auth.users;
--> statement-breakpoint
DROP FUNCTION IF EXISTS public.handle_chore_user_confirmed();
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.handle_new_chore_user() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- Never expose free-form robot names that may contain personal information.
CREATE OR REPLACE FUNCTION public.sync_public_answer()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.public_answers (id, toy_types, floors, floor_surface, budget, verdict, robot_name, created_at)
  VALUES (NEW.id, NEW.toy_types, NEW.floors, NEW.floor_surface, NEW.budget, NEW.verdict, NULL, date_trunc('day', now()))
  ON CONFLICT (id) DO UPDATE SET toy_types = EXCLUDED.toy_types, floors = EXCLUDED.floors,
    floor_surface = EXCLUDED.floor_surface, budget = EXCLUDED.budget, verdict = EXCLUDED.verdict,
    robot_name = NULL;
  RETURN NEW;
END $$;
--> statement-breakpoint
UPDATE public.public_answers SET robot_name = NULL, created_at = date_trunc('day', created_at);
