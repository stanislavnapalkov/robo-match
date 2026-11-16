import { beforeEach, expect, it, vi } from "vitest";

const { signUp } = vi.hoisted(() => ({ signUp: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signUp } },
}));

import { signUpWithEmail } from "./email-signup";

beforeEach(() => signUp.mockReset());

it("uses the configured Site URL for Verify instead of overriding it with a preview URL", async () => {
  signUp.mockResolvedValue({ data: { session: null }, error: null });
  await signUpWithEmail("parent@example.com", "test-only-password", "Parent");
  expect(signUp).toHaveBeenCalledExactlyOnceWith({
    email: "parent@example.com",
    password: "test-only-password",
    options: { data: { full_name: "Parent" } },
  });
  expect(signUp.mock.calls[0]?.[0].options.emailRedirectTo).toBeUndefined();
});