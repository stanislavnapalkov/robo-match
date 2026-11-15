-- Robot answers
CREATE TABLE public.match_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  email text CHECK (email IS NULL OR (char_length(email) <= 255 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  toy_types text NOT NULL CHECK (toy_types IN ('lego','blocks','cars','plush','mix')),
  floors text NOT NULL CHECK (floors IN ('one','upstairs')),
  floor_surface text NOT NULL CHECK (floor_surface IN ('hard','carpet','both')),
  budget text NOT NULL CHECK (budget IN ('up_to_5k','up_to_20k','over_20k')),
  verdict text NOT NULL CHECK (verdict IN ('buy','wait','avoid')),
  robot_picked text CHECK (robot_picked IS NULL OR char_length(robot_picked) <= 120),
  robot_name text CHECK (robot_name IS NULL OR char_length(robot_name) <= 160),
  robot_price_usd numeric,
  robot_status text CHECK (robot_status IS NULL OR char_length(robot_status) <= 40),
  data_checked_on date,
  signed_up_at timestamptz,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX match_submissions_user_idx ON public.match_submissions(user_id, created_at DESC);
GRANT SELECT, INSERT ON public.match_submissions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_submissions TO authenticated;
GRANT ALL ON public.match_submissions TO service_role;
ALTER TABLE public.match_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone submits answers" ON public.match_submissions FOR INSERT TO anon, authenticated
  WITH CHECK ((user_id IS NULL OR user_id = auth.uid()) AND confirmed_at IS NULL AND unsubscribed_at IS NULL);
CREATE POLICY "own or admin read answers" ON public.match_submissions FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin updates answers" ON public.match_submissions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin deletes answers" ON public.match_submissions FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Public, email-free list of answers
CREATE OR REPLACE FUNCTION public.public_match_answers()
RETURNS TABLE (id uuid, toy_types text, floors text, floor_surface text, budget text, verdict text, robot_name text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id, toy_types, floors, floor_surface, budget, verdict, robot_name, created_at
  FROM public.match_submissions ORDER BY created_at DESC LIMIT 500
$$;
REVOKE ALL ON FUNCTION public.public_match_answers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_match_answers() TO anon, authenticated;

-- Visit bookings
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  robot_model text NOT NULL CHECK (char_length(robot_model) BETWEEN 1 AND 120),
  owner_name text NOT NULL CHECK (char_length(owner_name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) <= 255 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 5 AND 30),
  service text NOT NULL CHECK (service IN ('home_demo','setup','toy_training','maintenance','repair')),
  preferred_date date NOT NULL,
  preferred_time text NOT NULL CHECK (preferred_time ~ '^\d{2}:\d{2}$'),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bookings_created_idx ON public.bookings(created_at DESC);
GRANT INSERT ON public.bookings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone books" ON public.bookings FOR INSERT TO anon, authenticated
  WITH CHECK ((user_id IS NULL OR user_id = auth.uid()) AND status = 'pending');
CREATE POLICY "own or admin read bookings" ON public.bookings FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin updates bookings" ON public.bookings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin deletes bookings" ON public.bookings FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Programming help requests
CREATE TABLE public.programming_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) <= 255 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  robot_model text NOT NULL CHECK (char_length(robot_model) BETWEEN 1 AND 120),
  goal text NOT NULL CHECK (goal IN ('toy_pickup','tidy_zone','schedule','first_setup','other')),
  experience text NOT NULL CHECK (experience IN ('none','some','developer')),
  details text NOT NULL CHECK (char_length(details) BETWEEN 1 AND 2000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','answered','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.programming_requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.programming_requests TO authenticated;
GRANT ALL ON public.programming_requests TO service_role;
ALTER TABLE public.programming_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone asks for help" ON public.programming_requests FOR INSERT TO anon, authenticated
  WITH CHECK ((user_id IS NULL OR user_id = auth.uid()) AND status = 'new');
CREATE POLICY "own or admin read help" ON public.programming_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin updates help" ON public.programming_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin deletes help" ON public.programming_requests FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER programming_requests_updated_at BEFORE UPDATE ON public.programming_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Gift card orders
CREATE TABLE public.gift_card_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  amount_usd integer NOT NULL CHECK (amount_usd IN (25, 50, 100)),
  buyer_name text NOT NULL CHECK (char_length(buyer_name) BETWEEN 1 AND 100),
  buyer_email text NOT NULL CHECK (char_length(buyer_email) <= 255 AND buyer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  recipient_name text CHECK (recipient_name IS NULL OR char_length(recipient_name) <= 100),
  recipient_email text CHECK (recipient_email IS NULL OR (char_length(recipient_email) <= 255 AND recipient_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  message text CHECK (message IS NULL OR char_length(message) <= 500),
  code text NOT NULL UNIQUE DEFAULT ('CM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4))),
  status text NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment','paid','sent','cancelled')),
  paid_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.gift_card_orders TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gift_card_orders TO authenticated;
GRANT ALL ON public.gift_card_orders TO service_role;
ALTER TABLE public.gift_card_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone orders gift cards" ON public.gift_card_orders FOR INSERT TO anon, authenticated
  WITH CHECK ((user_id IS NULL OR user_id = auth.uid()) AND status = 'awaiting_payment' AND paid_at IS NULL AND sent_at IS NULL);
CREATE POLICY "own or admin read gift cards" ON public.gift_card_orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin updates gift cards" ON public.gift_card_orders FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER gift_card_orders_updated_at BEFORE UPDATE ON public.gift_card_orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Profiles: last visit
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- New account: profile + first account becomes admin
CREATE OR REPLACE FUNCTION public.handle_new_chore_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  PERFORM pg_advisory_xact_lock(424242);
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN new;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_created_chore ON auth.users;
CREATE TRIGGER on_auth_user_created_chore AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_chore_user();

-- Profile photos
CREATE POLICY "avatars public read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'avatars');
CREATE POLICY "avatars own upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "avatars own update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "avatars own delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);