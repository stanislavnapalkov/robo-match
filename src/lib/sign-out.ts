import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export async function signOutEverywhere(qc: QueryClient) {
  await qc.cancelQueries();
  qc.clear();
  await supabase.auth.signOut();
}
