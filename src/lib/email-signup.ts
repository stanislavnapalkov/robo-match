import { supabase } from "@/integrations/supabase/client";

export function signUpWithEmail(email: string, password: string, name: string) {
  // Use Auth's configured Site URL, not the editor/preview's origin.
  return supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } },
  });
}