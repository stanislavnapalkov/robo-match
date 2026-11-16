CREATE OR REPLACE FUNCTION public.handle_new_chore_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  IF new.email_confirmed_at IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(424242);
    IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
      INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'admin') ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_chore_user_confirmed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF old.email_confirmed_at IS NULL AND new.email_confirmed_at IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(424242);
    IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
      INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'admin') ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN new;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_confirmed_chore ON auth.users;
CREATE TRIGGER on_auth_user_confirmed_chore AFTER UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_chore_user_confirmed();

DELETE FROM public.user_roles ur
USING auth.users u
WHERE ur.user_id = u.id AND ur.role = 'admin' AND u.email_confirmed_at IS NULL;