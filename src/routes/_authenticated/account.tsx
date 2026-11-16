import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { signOutEverywhere } from "@/lib/sign-out";
import { Field, inputCls } from "@/components/site/Field";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Your account | Chore Match" }, { name: "description", content: "Manage your Chore Match profile and photo." }, { name: "robots", content: "noindex" }] }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name, avatar_url").eq("id", user!.id).maybeSingle();
      let photo: string | null = null;
      if (data?.avatar_url && !data.avatar_url.startsWith("http")) {
        const { data: s } = await supabase.storage.from("avatars").createSignedUrl(data.avatar_url, 3600);
        photo = s?.signedUrl ?? null;
      } else if (data?.avatar_url) photo = data.avatar_url;
      return { name: data?.full_name ?? "", photo };
    },
  });
  useEffect(() => { if (profile.data) setName(profile.data.name); }, [profile.data]);

  async function saveName() {
    if (!user) return;
    const v = name.trim().slice(0, 100);
    if (!v) { toast.error("Name can't be empty."); return; }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ full_name: v }).eq("id", user.id);
    setSaving(false);
    if (error) toast.error("Couldn't save your name."); else { toast.success("Saved."); qc.invalidateQueries({ queryKey: ["profile", user.id] }); }
  }

  async function upload(file: File) {
    if (!user) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose an image."); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Photos must be under 5 MB."); return; }
    setUploading(true);
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
    if (!error) await supabase.from("profiles").update({ avatar_url: path }).eq("id", user.id);
    setUploading(false);
    if (error) toast.error("Upload failed. Please try again.");
    else { toast.success("Photo updated."); qc.invalidateQueries({ queryKey: ["profile", user.id] }); }
  }

  async function signOut() {
    await signOutEverywhere(qc);
    nav({ to: "/login", replace: true });
  }

  const initial = (profile.data?.name || user?.email || "?")[0];

  return (
    <div className="mx-auto max-w-xl px-5 py-14">
      <h1 className="text-3xl font-semibold">Your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">{user?.email}</p>

      <div className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-card">
        <div className="flex items-center gap-5">
          <div className="relative">
            {profile.data?.photo ? (
              <img src={profile.data.photo} alt="Your profile photo" className="size-20 rounded-full object-cover ring-2 ring-primary/40" />
            ) : (
              <div className="grid size-20 place-items-center rounded-full bg-accent font-display text-2xl font-bold uppercase text-accent-foreground">{initial}</div>
            )}
            <button onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Change photo"
              className="absolute -bottom-1 -right-1 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-glow">
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          </div>
          <p className="text-sm text-muted-foreground">Profile photo · JPG or PNG up to 5 MB. Only you and admins can see it.</p>
        </div>

        <div className="mt-6 flex items-end gap-2">
          <div className="flex-1"><Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></Field></div>
          <button onClick={saveName} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {saving && <Loader2 className="size-4 animate-spin" />} Save
          </button>
        </div>
      </div>

      <button onClick={signOut} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold">
        <LogOut className="size-4" /> Sign out
      </button>
    </div>
  );
}
