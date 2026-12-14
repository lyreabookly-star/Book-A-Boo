"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import { useAppPreferences } from "./app-preferences-provider";

type Settings = { theme: "light" | "dark"; preferred_language: "fr" | "en" | "es" | "pt"; email_notifications: boolean; product_updates: boolean; notify_new_followers: boolean; notify_followed_author_stories: boolean; notify_story_comments: boolean; notify_story_reactions: boolean };
const defaults: Settings = { theme: "light", preferred_language: "fr", email_notifications: true, product_updates: false, notify_new_followers: true, notify_followed_author_stories: true, notify_story_comments: true, notify_story_reactions: true };

export function SettingsPanel() {
  const router = useRouter();
  const { setLocale, setTheme, setPalette, palette, locale } = useAppPreferences();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [showLibrary, setShowLibrary] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(null);
  const [bannerSaving, setBannerSaving] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarPositionX, setAvatarPositionX] = useState(50);
  const [avatarPositionY, setAvatarPositionY] = useState(50);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [readingTrackingEnabled, setReadingTrackingEnabled] = useState(true);
  const [readingStats, setReadingStats] = useState({ words: 0, seconds: 0, stories: 0, chapters: 0 });
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [contentPreferences, setContentPreferences] = useState({ hide_mature_content: false, hide_content_warnings: false, hide_completed_stories: false });
  const [mutedAccounts, setMutedAccounts] = useState<Array<{ id: string; username: string; displayName: string }>>([]);
  const [blockedAccounts, setBlockedAccounts] = useState<Array<{ id: string; username: string; displayName: string }>>([]);
  const [accountLookup, setAccountLookup] = useState("");
  const [accountActionLoading, setAccountActionLoading] = useState(false);

  useEffect(() => {
    if (!bannerPreviewUrl) return;
    return () => URL.revokeObjectURL(bannerPreviewUrl);
  }, [bannerPreviewUrl]);

  useEffect(() => {
    if (!avatarPreviewUrl) return;
    return () => URL.revokeObjectURL(avatarPreviewUrl);
  }, [avatarPreviewUrl]);

  function selectBanner(file: File | null) {
    if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    setBannerFile(file);
    setBannerPreviewUrl(file ? URL.createObjectURL(file) : null);
    setError("");
    setMessage("");
  }

  function selectAvatar(file: File | null) {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(file ? URL.createObjectURL(file) : null);
    setAvatarZoom(1);
    setAvatarPositionX(50);
    setAvatarPositionY(50);
    setError("");
    setMessage("");
  }

  async function makeCroppedAvatar(file: File): Promise<File> {
    const sourceUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = sourceUrl;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Cette image n'a pas pu être ouverte."));
      });
      const size = 512;
      const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight) * avatarZoom;
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      const x = (size - width) * (avatarPositionX / 100);
      const y = (size - height) * (avatarPositionY / 100);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Le recadrage de l'image est indisponible.");
      context.drawImage(image, x, y, width, height);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => result ? resolve(result) : reject(new Error("Impossible de préparer cette photo.")), "image/jpeg", 0.9);
      });
      return new File([blob], "avatar.jpg", { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }
  const [settings, setSettings] = useState<Settings>(defaults);
  const filePickerLabel = locale === "en" ? "Choose a file" : locale === "es" ? "Elegir archivo" : locale === "pt" ? "Escolher arquivo" : "Choisir un fichier";
  const noFileSelected = locale === "en" ? "No file selected" : locale === "es" ? "Ningún archivo seleccionado" : locale === "pt" ? "Nenhum arquivo selecionado" : "Aucun fichier choisi";
  const passwordPlaceholder = locale === "en" ? "At least 8 characters" : locale === "es" ? "Mínimo 8 caracteres" : locale === "pt" ? "Pelo menos 8 caracteres" : "8 caractères minimum";
  const currentEmailLabel = locale === "en" ? "Current address: " : locale === "es" ? "Dirección actual: " : locale === "pt" ? "Endereço atual: " : "Adresse actuelle : ";
  const emailConfirmationNote = locale === "en" ? ". A confirmation will be required for any change." : locale === "es" ? ". Se solicitará una confirmación para cualquier cambio." : locale === "pt" ? ". Será necessária uma confirmação para qualquer alteração." : ". Une confirmation sera demandée pour tout changement.";

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = getSupabaseBrowserClient() as any;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/connexion?next=%2Fparametres"); return; }
      const [profile, privateProfile, prefs, readingPrefs, readingProgress, contentPrefs, mutedRows, blockedRows] = await Promise.all([
        supabase.from("profiles").select("username,display_name,bio,avatar_url,banner_url,is_public,show_library_on_profile,preferred_language").eq("id", user.id).maybeSingle(),
        supabase.from("profile_private").select("first_name,last_name").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_settings").select("theme,preferred_language,email_notifications,product_updates,notify_new_followers,notify_followed_author_stories,notify_story_comments,notify_story_reactions").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_reading_preferences").select("tracking_enabled").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_reading_progress").select("story_id,chapter_id,words_read,active_seconds").eq("user_id", user.id),
        supabase.from("user_content_preferences").select("hide_mature_content,hide_content_warnings,hide_completed_stories").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_muted_accounts").select("muted_user_id").eq("user_id", user.id),
        supabase.from("user_blocked_accounts").select("blocked_user_id").eq("user_id", user.id)
      ]);
      if (!active) return;
      if (profile.error || privateProfile.error || prefs.error || readingPrefs.error || readingProgress.error || contentPrefs.error || mutedRows.error || blockedRows.error) setError("Certains réglages ou statistiques n'ont pas pu être chargés.");
      setUserId(user.id); setEmail(user.email ?? ""); setNewEmail(user.email ?? "");
      setUsername(profile.data?.username ?? "");
      setDisplayName(profile.data?.display_name ?? "");
      setBio(profile.data?.bio ?? "");
      setAvatarUrl(profile.data?.avatar_url ?? null);
      setBannerUrl(profile.data?.banner_url ?? null);
      setIsPublic(profile.data?.is_public ?? true);
      setShowLibrary(profile.data?.show_library_on_profile ?? true);
      setFirstName(privateProfile.data?.first_name ?? "");
      setLastName(privateProfile.data?.last_name ?? "");
      setReadingTrackingEnabled(readingPrefs.data?.tracking_enabled ?? true);
      setContentPreferences({ hide_mature_content: contentPrefs.data?.hide_mature_content ?? false, hide_content_warnings: contentPrefs.data?.hide_content_warnings ?? false, hide_completed_stories: contentPrefs.data?.hide_completed_stories ?? false });
      const mutedIds = (mutedRows.data ?? []).map((row: any) => row.muted_user_id);
      const blockedIds = (blockedRows.data ?? []).map((row: any) => row.blocked_user_id);
      const [mutedProfiles, blockedProfiles] = await Promise.all([
        mutedIds.length ? supabase.from("profiles").select("id,username,display_name").in("id", mutedIds) : Promise.resolve({ data: [] }),
        blockedIds.length ? supabase.from("profiles").select("id,username,display_name").in("id", blockedIds) : Promise.resolve({ data: [] })
      ]);
      setMutedAccounts((mutedProfiles.data ?? []).map((row: any) => ({ id: row.id, username: row.username, displayName: row.display_name || row.username })));
      setBlockedAccounts((blockedProfiles.data ?? []).map((row: any) => ({ id: row.id, username: row.username, displayName: row.display_name || row.username })));
      const progressRows = readingProgress.data ?? [];
      setReadingStats({
        words: progressRows.reduce((total: number, row: any) => total + (row.words_read ?? 0), 0),
        seconds: progressRows.reduce((total: number, row: any) => total + (row.active_seconds ?? 0), 0),
        stories: new Set(progressRows.map((row: any) => row.story_id)).size,
        chapters: progressRows.length
      });
      const loadedSettings = { ...defaults, ...(prefs.data ?? {}), preferred_language: prefs.data?.preferred_language ?? profile.data?.preferred_language ?? "fr" } as Settings;
      setSettings(loadedSettings);
      setLocale(loadedSettings.preferred_language);
      setTheme(loadedSettings.theme);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings(current => ({ ...current, [key]: value }));
    if (key === "theme") setTheme(value as Settings["theme"]);
    if (key === "preferred_language") setLocale(value as Settings["preferred_language"]);
  }

  async function uploadAvatar() {
    if (!avatarFile || !userId) return;
    setAvatarSaving(true); setError(""); setMessage("");
    try {
      if (!["image/jpeg","image/png","image/webp"].includes(avatarFile.type)) throw new Error("Choisissez une image JPG, PNG ou WebP.");
      if (avatarFile.size > 5 * 1024 * 1024) throw new Error("La photo ne doit pas dépasser 5 Mo.");
      const croppedFile = await makeCroppedAvatar(avatarFile);
      const supabase = getSupabaseBrowserClient() as any;
      const path = `${userId}/avatar.jpg`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, croppedFile, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = `${data.publicUrl}?v=${Date.now()}`;
      const { error: profileError } = await supabase.from("profiles").update({ avatar_url: publicUrl, updated_at: new Date().toISOString() }).eq("id", userId);
      if (profileError) throw profileError;
      setAvatarUrl(publicUrl); selectAvatar(null); setMessage("Votre photo de profil a été recadrée et mise à jour.");
    } catch (e) { setError(e instanceof Error ? e.message : "Envoi de la photo impossible."); }
    finally { setAvatarSaving(false); }
  }

  async function uploadBanner() {
    if (!bannerFile || !userId) return;
    setBannerSaving(true); setError(""); setMessage("");
    try {
      if (!["image/jpeg","image/png","image/webp"].includes(bannerFile.type)) throw new Error("Choisissez une image JPG, PNG ou WebP.");
      if (bannerFile.size > 5 * 1024 * 1024) throw new Error("La bannière ne doit pas dépasser 5 Mo.");
      const extension = bannerFile.type === "image/png" ? "png" : bannerFile.type === "image/webp" ? "webp" : "jpg";
      const supabase = getSupabaseBrowserClient() as any;
      const path = `${userId}/banner.${extension}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, bannerFile, { upsert: true, contentType: bannerFile.type, cacheControl: "3600" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = `${data.publicUrl}?v=${Date.now()}`;
      const { error: profileError } = await supabase.from("profiles").update({ banner_url: publicUrl, updated_at: new Date().toISOString() }).eq("id", userId);
      if (profileError) throw profileError;
      setBannerUrl(publicUrl); selectBanner(null); setMessage("Votre bannière a été mise à jour.");
    } catch (e) { setError(e instanceof Error ? e.message : "Envoi de la bannière impossible."); }
    finally { setBannerSaving(false); }
  }

  async function saveProfile() {
    setSaving(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient() as any;
      const cleanUsername = username.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) throw new Error("Le pseudo doit contenir 3 à 24 caractères : lettres sans accent, chiffres ou _.");
      const [p, pp] = await Promise.all([
        supabase.from("profiles").update({ username: cleanUsername, display_name: displayName.trim() || null, bio: bio.trim(), is_public: isPublic, show_library_on_profile: showLibrary, preferred_language: settings.preferred_language, updated_at: new Date().toISOString() }).eq("id", userId),
        supabase.from("profile_private").upsert({ user_id: userId, first_name: firstName.trim(), last_name: lastName.trim(), updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      ]);
      if (p.error) throw p.error; if (pp.error) throw pp.error;
      setMessage("Votre profil et vos préférences sont enregistrés.");
    } catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setSaving(false); }
  }

  async function saveReadingTracking() {
    setSaving(true); setError(""); setMessage("");
    try {
      const { error: preferenceError } = await (getSupabaseBrowserClient() as any).from("user_reading_preferences").upsert({ user_id: userId, tracking_enabled: readingTrackingEnabled, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (preferenceError) throw preferenceError;
      setMessage("Votre préférence de suivi de lecture est enregistrée.");
    } catch (e) { setError(e instanceof Error ? e.message : "Impossible d'enregistrer ce réglage."); }
    finally { setSaving(false); }
  }

  async function savePreferences() {
    setSaving(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient() as any;
      const { error: prefError } = await supabase.from("user_settings").upsert({ user_id: userId, ...settings, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (prefError) throw prefError;
      const { error: profileError } = await supabase.from("profiles").update({ preferred_language: settings.preferred_language, updated_at: new Date().toISOString() }).eq("id", userId);
      if (profileError) throw profileError;
      setMessage("Vos préférences sont enregistrées.");
    } catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setSaving(false); }
  }

  async function saveContentPreferences() {
    setSaving(true); setError(""); setMessage("");
    try {
      const { error: preferenceError } = await (getSupabaseBrowserClient() as any).from("user_content_preferences").upsert({ user_id: userId, ...contentPreferences, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (preferenceError) throw preferenceError;
      setMessage("Vos préférences de contenu sont enregistrées.");
    } catch (e) { setError(e instanceof Error ? e.message : "Impossible d'enregistrer ces préférences."); }
    finally { setSaving(false); }
  }

  async function addAccountControl(kind: "muted" | "blocked") {
    const targetUsername = accountLookup.trim().replace(/^@/, "").toLowerCase();
    if (!targetUsername) { setError("Saisissez le pseudo du compte à ajouter."); return; }
    setAccountActionLoading(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient() as any;
      const { data: target, error: lookupError } = await supabase.from("profiles").select("id,username,display_name").eq("username", targetUsername).maybeSingle();
      if (lookupError) throw lookupError;
      if (!target) throw new Error("Aucun compte ne correspond à ce pseudo.");
      if (target.id === userId) throw new Error("Vous ne pouvez pas ajouter votre propre compte.");
      const currentEntries = kind === "muted" ? mutedAccounts : blockedAccounts;
      if (currentEntries.some(item => item.id === target.id)) throw new Error("Ce compte figure déjà dans cette liste.");
      const table = kind === "muted" ? "user_muted_accounts" : "user_blocked_accounts";
      const column = kind === "muted" ? "muted_user_id" : "blocked_user_id";
      if (kind === "blocked") {
        const { error: unfollowError } = await supabase.from("author_follows").delete().eq("follower_id", userId).eq("author_id", target.id);
        if (unfollowError) throw unfollowError;
      }
      const { error: insertError } = await supabase.from(table).insert({ user_id: userId, [column]: target.id });
      if (insertError) throw insertError;
      const entry = { id: target.id, username: target.username, displayName: target.display_name || target.username };
      if (kind === "muted") setMutedAccounts(current => [...current.filter(item => item.id !== entry.id), entry]);
      else setBlockedAccounts(current => [...current.filter(item => item.id !== entry.id), entry]);
      setAccountLookup("");
      setMessage(kind === "muted" ? "Ce compte a été mis en sourdine." : "Ce compte a été bloqué.");
    } catch (e) { setError(e instanceof Error ? e.message : "Impossible d'ajouter ce compte."); }
    finally { setAccountActionLoading(false); }
  }

  async function removeAccountControl(kind: "muted" | "blocked", targetId: string) {
    setAccountActionLoading(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient() as any;
      const table = kind === "muted" ? "user_muted_accounts" : "user_blocked_accounts";
      const column = kind === "muted" ? "muted_user_id" : "blocked_user_id";
      const { error: deleteError } = await supabase.from(table).delete().eq("user_id", userId).eq(column, targetId);
      if (deleteError) throw deleteError;
      if (kind === "muted") setMutedAccounts(current => current.filter(item => item.id !== targetId));
      else setBlockedAccounts(current => current.filter(item => item.id !== targetId));
      setMessage(kind === "muted" ? "Ce compte n'est plus en sourdine." : "Ce compte a été débloqué.");
    } catch (e) { setError(e instanceof Error ? e.message : "Impossible de retirer ce compte."); }
    finally { setAccountActionLoading(false); }
  }

  async function updateEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const { error: e } = await getSupabaseBrowserClient().auth.updateUser({ email: newEmail.trim() });
      if (e) throw e;
      setMessage("Une confirmation a été envoyée à votre nouvelle adresse e-mail. Votre adresse ne changera qu'après validation.");
    } catch (e) { setError(e instanceof Error ? e.message : "Modification de l'e-mail impossible."); }
    finally { setSaving(false); }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      if (newPassword.length < 8) throw new Error("Le mot de passe doit contenir au moins 8 caractères.");
      const { error: e } = await getSupabaseBrowserClient().auth.updateUser({ password: newPassword });
      if (e) throw e;
      setNewPassword(""); setMessage("Votre mot de passe a été modifié.");
    } catch (e) { setError(e instanceof Error ? e.message : "Modification du mot de passe impossible."); }
    finally { setSaving(false); }
  }

  async function signOutEverywhere() {
    setSaving(true); setError(""); setMessage("");
    const { error: e } = await getSupabaseBrowserClient().auth.signOut({ scope: "global" });
    if (e) { setError(e.message); setSaving(false); return; }
    router.replace("/connexion"); router.refresh();
  }

  if (loading) return <div className="settings-panel"><p>Chargement de vos réglages…</p></div>;

  if (activeSection === null) return <div className="settings-panel settings-index">
    <div className="settings-back"><Link href="/profil">← Retour au profil</Link><span>VOS PRÉFÉRENCES PERSONNELLES</span></div>
    <div className="settings-menu-group">
      <button className="settings-menu-row" onClick={() => setActiveSection("profile")}><span>Profil & compte</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("notifications")}><span>Notifications</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("reading")}><span>Préférences de lecture</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("appearance")}><span>Apparence <small>Mode clair, sombre et palette de couleurs</small></span><b>›</b></button>
    </div>
    <div className="settings-menu-heading">CONFIDENTIALITÉ & SÉCURITÉ</div>
    <div className="settings-menu-group">
      <button className="settings-menu-row" onClick={() => setActiveSection("content")}><span>Préférences de contenu</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("muted")}><span>Comptes mis en sourdine</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("blocked")}><span>Comptes bloqués</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("privacy")}><span>Confidentialité du profil</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("security")}><span>Sécurité du compte</span><b>›</b></button>
    </div>
    <div className="settings-menu-heading">PERSONNALISATION</div>
    <div className="settings-menu-group">
      <button className="settings-menu-row" onClick={() => setActiveSection("language")}><span>Langue de l'interface et des histoires</span><b>›</b></button>
    </div>
    <div className="settings-menu-heading">BOOK-A-BOO</div>
    <div className="settings-menu-group">
      <button className="settings-menu-row" onClick={() => setActiveSection("about")}><span>À propos de Book-A-Boo</span><b>›</b></button>
      <button className="settings-menu-row" onClick={() => setActiveSection("help")}><span>Aide & assistance</span><b>›</b></button>
    </div>
    <button className="settings-logout" onClick={signOutEverywhere} disabled={saving}>Déconnexion</button>
  </div>;

  if (activeSection === "content") return <div className="settings-panel" data-active-section="content">
    <div className="settings-back"><button type="button" onClick={() => setActiveSection(null)}>← Paramètres</button><span>CONFIDENTIALITÉ & DÉCOUVERTE</span></div>
    {(error || message) && <p className={error ? "settings-feedback settings-error" : "settings-feedback settings-success"} role="status">{error || message}</p>}
    <section className="settings-section">
      <div className="settings-section-heading"><span>PRÉFÉRENCES DE CONTENU</span><h2>Ce que vous souhaitez découvrir</h2><p>Définissez les contenus que vous préférez ne pas voir apparaître dans votre espace.</p></div>
      <label className="settings-toggle"><span><strong>Masquer les histoires réservées à un public averti</strong><small>Écarter les œuvres signalées comme destinées à un public averti.</small></span><input type="checkbox" checked={contentPreferences.hide_mature_content} onChange={e => setContentPreferences(current => ({ ...current, hide_mature_content: e.target.checked }))}/></label>
      <label className="settings-toggle"><span><strong>Masquer les histoires avec avertissements de contenu</strong><small>Écarter les œuvres qui comportent des avertissements de contenu.</small></span><input type="checkbox" checked={contentPreferences.hide_content_warnings} onChange={e => setContentPreferences(current => ({ ...current, hide_content_warnings: e.target.checked }))}/></label>
      
      <button type="button" className="settings-save" onClick={saveContentPreferences} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer mes préférences"}</button>
      <p className="settings-footnote">Ces filtres sont enregistrés dans votre compte et appliqués aux histoires affichées dans Explorer.</p>
    </section>
  </div>;

  if (activeSection === "muted" || activeSection === "blocked") {
    const kind = activeSection;
    const entries = kind === "muted" ? mutedAccounts : blockedAccounts;
    return <div className="settings-panel" data-active-section={kind}>
      <div className="settings-back"><button type="button" onClick={() => setActiveSection(null)}>← Paramètres</button><span>CONFIDENTIALITÉ</span></div>
      {(error || message) && <p className={error ? "settings-feedback settings-error" : "settings-feedback settings-success"} role="status">{error || message}</p>}
      <section className="settings-section">
        <div className="settings-section-heading"><span>{kind === "muted" ? "COMPTES MIS EN SOURDINE" : "COMPTES BLOQUÉS"}</span><h2>{kind === "muted" ? "Gérer les comptes silencieux" : "Gérer les comptes bloqués"}</h2><p>{kind === "muted" ? "Ajoutez un pseudo pour ne plus voir les histoires de ce compte dans les espaces de découverte." : "Ajoutez un pseudo pour empêcher ce compte et vous-même de consulter vos œuvres respectives lorsque vous êtes connectés."}</p></div>
        <form className="settings-inline-form" onSubmit={event => { event.preventDefault(); void addAccountControl(kind); }}>
          <label>Pseudo du compte<input value={accountLookup} onChange={e => setAccountLookup(e.target.value)} placeholder="@pseudo" maxLength={24}/></label>
          <button className="settings-save" disabled={accountActionLoading || !accountLookup.trim()}>{accountActionLoading ? "Veuillez patienter…" : "Ajouter"}</button>
        </form>
        <div className="settings-account-list">
          {entries.length === 0 ? <p className="settings-footnote">Aucun compte dans cette liste pour le moment.</p> : entries.map(entry => <div className="settings-account-row" key={entry.id}><span><strong>{entry.displayName}</strong><small>@{entry.username}</small></span><button type="button" className="settings-danger" onClick={() => void removeAccountControl(kind, entry.id)} disabled={accountActionLoading}>{kind === "muted" ? "Retirer" : "Débloquer"}</button></div>)}
        </div>
        <p className="settings-footnote">{kind === "muted" ? "La mise en sourdine masque les histoires de ce compte dans Explorer, les publications récentes et la sélection éditoriale. Elle ne bloque pas les commentaires ou les abonnements." : "Le blocage empêche la consultation mutuelle des histoires lorsque les deux comptes sont connectés et interdit les nouveaux abonnements, commentaires, réactions, votes et notes entre les deux comptes."}</p>
      </section>
    </div>;
  }

  if (activeSection === "about" || activeSection === "help") return <div className="settings-panel">
    <div className="settings-back"><button type="button" onClick={() => setActiveSection(null)}>← Paramètres</button><span>BOOK-A-BOO</span></div>
    <section className="settings-section">
      {activeSection === "about" ? <>
        <div className="settings-section-heading"><span>À PROPOS</span><h2>Book-A-Boo</h2><p>Un espace indépendant consacré à la lecture, à l'écriture et à la découverte d'histoires.</p></div>
        <div className="settings-info-card"><strong>Lire. Écrire. Découvrir.</strong><p>Book-A-Boo permet aux lecteurs de découvrir des œuvres et aux auteurs de publier leurs histoires, de construire leur profil et de partager leur univers.</p><small>Book-A-Boo · Plateforme littéraire indépendante</small></div>
      </> : <>
        <div className="settings-section-heading"><span>ASSISTANCE</span><h2>Comment pouvons-nous vous aider ?</h2><p>Quelques repères pour utiliser Book-A-Boo.</p></div>
        <div className="settings-help-list">
          <details><summary>Je n'arrive pas à me connecter</summary><p>Vérifiez votre adresse e-mail et votre mot de passe. Si vous avez oublié votre mot de passe, utilisez le lien de réinitialisation depuis la page de connexion.</p></details>
          <details><summary>Comment modifier mon profil ?</summary><p>Ouvrez Paramètres, puis Profil & compte. Vous pourrez modifier votre pseudo, votre biographie, votre photo et votre bannière.</p></details>
          <details><summary>Comment publier une histoire ?</summary><p>Ouvrez Écrire, créez une œuvre, renseignez ses informations puis enregistrez votre brouillon ou publiez-le lorsque vous êtes prêt.</p></details>
          <details><summary>Mes préférences sont-elles privées ?</summary><p>Les réglages de compte et vos statistiques de lecture sont associés à votre compte. Les informations visibles sur votre profil dépendent de vos réglages de confidentialité.</p></details>
        </div>
      </>}
    </section>
  </div>;  return <div className="settings-panel" data-active-section={activeSection}>
    <div className="settings-back"><button type="button" onClick={() => setActiveSection(null)}>← Paramètres</button><span>{({profile:"PROFIL & COMPTE",notifications:"NOTIFICATIONS",reading:"PRÉFÉRENCES DE LECTURE",appearance:"APPARENCE",privacy:"CONFIDENTIALITÉ DU PROFIL",security:"SÉCURITÉ DU COMPTE",language:"LANGUE DE L’INTERFACE"})[activeSection ?? ""] || "PARAMÈTRES"}</span></div>
    {(error || message) && <p className={error ? "settings-feedback settings-error" : "settings-feedback settings-success"} role="status">{error || message}</p>}
    {activeSection === "profile" && <section className="settings-section" data-setting-group="profile">
      <div className="settings-section-heading"><span>01 / IDENTITÉ</span><h2>Votre compte</h2><p>Les informations qui définissent votre présence sur Book-A-Boo.</p></div>
      <form className="settings-form" onSubmit={event => { event.preventDefault(); void saveProfile(); }}>
        <div className="settings-banner-upload settings-full">
          <strong>Bannière du profil</strong>
          <small>Ajoutez une image horizontale pour personnaliser votre page auteur. JPG, PNG ou WebP · 5 Mo maximum.</small>
          <div className="settings-banner-preview" style={bannerPreviewUrl || bannerUrl ? { backgroundImage: `url("${bannerPreviewUrl || bannerUrl}")` } : undefined}>{!(bannerPreviewUrl || bannerUrl) && <span>Aperçu de votre bannière</span>}</div>
          <div className="settings-file-picker"><label className="settings-file-button" htmlFor="bab-banner-file">{filePickerLabel}</label><span>{bannerFile ? bannerFile.name : noFileSelected}</span><input id="bab-banner-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => selectBanner(e.target.files?.[0] ?? null)} /></div>
          {bannerFile && <div className="settings-banner-actions"><button type="button" className="settings-save" onClick={uploadBanner} disabled={bannerSaving}>{bannerSaving ? "Envoi…" : "Enregistrer la bannière"}</button><button type="button" className="settings-danger" onClick={() => selectBanner(null)} disabled={bannerSaving}>Annuler</button></div>}
        </div>
        <div className="settings-avatar-upload settings-full">
          <div className="settings-avatar-preview">{(avatarPreviewUrl || avatarUrl) ? <img src={avatarPreviewUrl || avatarUrl || ""} alt="Aperçu de la photo de profil" style={{ objectPosition: `${avatarPositionX}% ${avatarPositionY}%`, transform: `scale(${avatarZoom})` }} /> : <span>{displayName.trim().charAt(0).toUpperCase() || username.charAt(0).toUpperCase() || "b."}</span>}</div>
          <div className="settings-avatar-copy"><strong>Photo de profil</strong><small>Choisissez une image JPG, PNG ou WebP · 5 Mo maximum. Vous pourrez ensuite ajuster le cadrage.</small><div className="settings-file-picker"><label className="settings-file-button" htmlFor="bab-avatar-file">{filePickerLabel}</label><span>{avatarFile ? avatarFile.name : noFileSelected}</span><input id="bab-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => selectAvatar(e.target.files?.[0] ?? null)} /></div></div>
          {avatarPreviewUrl && <div className="avatar-crop-controls settings-full">
            <div className="avatar-crop-stage"><img src={avatarPreviewUrl} alt="Aperçu du cadrage" style={{ objectPosition: `${avatarPositionX}% ${avatarPositionY}%`, transform: `scale(${avatarZoom})` }} /></div>
            <div className="avatar-crop-sliders">
              <label>Zoom <strong>{avatarZoom.toFixed(1)}×</strong><input type="range" min="1" max="3" step="0.05" value={avatarZoom} onChange={e => setAvatarZoom(Number(e.target.value))} /></label>
              <label>Cadrage horizontal <strong>{avatarPositionX}%</strong><input type="range" min="0" max="100" value={avatarPositionX} onChange={e => setAvatarPositionX(Number(e.target.value))} /></label>
              <label>Cadrage vertical <strong>{avatarPositionY}%</strong><input type="range" min="0" max="100" value={avatarPositionY} onChange={e => setAvatarPositionY(Number(e.target.value))} /></label>
              <button type="button" className="settings-choice-buttons" onClick={() => { setAvatarZoom(1); setAvatarPositionX(50); setAvatarPositionY(50); }}>Réinitialiser le cadrage</button>
              <button type="button" className="settings-save" onClick={uploadAvatar} disabled={!avatarFile || avatarSaving}>{avatarSaving ? "Envoi…" : "Valider et enregistrer la photo"}</button>
              <button type="button" className="settings-danger" onClick={() => selectAvatar(null)} disabled={avatarSaving}>Annuler</button>
            </div>
          </div>}
        </div>
        <label>Prénom<input value={firstName} onChange={e=>setFirstName(e.target.value)} maxLength={80}/></label>
        <label>Nom<input value={lastName} onChange={e=>setLastName(e.target.value)} maxLength={80}/></label>
        <label>Pseudo<input value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={24}/><small>3 à 24 caractères : lettres, chiffres et _.</small></label>
        <label>Nom affiché<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={80}/></label>
        <label className="settings-full">Biographie<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={300} rows={3}/><small>{bio.length}/300 {locale === "en" ? "characters" : locale === "es" ? "caracteres" : locale === "pt" ? "caracteres" : "caractères"}</small></label>
        <div className="settings-full"><button type="submit" className="settings-save" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer mon profil"}</button></div>
      </form>
    </section>}
    {activeSection === "security" && <section className="settings-section" data-setting-group="security">
      <div className="settings-section-heading"><span>02 / CONNEXION</span><h2>Adresse e-mail</h2><p>{currentEmailLabel}<strong>{email}</strong>{emailConfirmationNote}</p></div>
      <form className="settings-inline-form" onSubmit={updateEmail}><label>Nouvelle adresse e-mail<input type="email" value={newEmail} onChange={e=>setNewEmail(e.target.value)} required/></label><button className="settings-save" disabled={saving || newEmail.trim()===email}>Modifier l'adresse</button></form>
      <form className="settings-inline-form" onSubmit={updatePassword}><label>Nouveau mot de passe<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={8} placeholder={passwordPlaceholder} required/></label><button className="settings-save" disabled={saving || newPassword.length<8}>Changer le mot de passe</button></form>
    </section>}
    {activeSection === "appearance" && <section className="settings-section" data-setting-group="appearance">
      <div className="settings-section-heading"><span>03 / APPARENCE</span><h2>Thème et couleurs</h2><p>Choisissez vos préférences de lecture et de navigation.</p></div>
      <div className="settings-choice-row"><div><strong>Thème de l'interface</strong><small>Clair ou sombre</small></div><div className="settings-choice-buttons"><button type="button" className={settings.theme==="light"?"chosen":""} onClick={()=>update("theme","light")}>Clair</button><button type="button" className={settings.theme==="dark"?"chosen":""} onClick={()=>update("theme","dark")}>Sombre</button></div></div>
      <div className="settings-palette-block"><strong>Palette de couleurs</strong><small>Le choix transforme les couleurs de tout le site, uniquement pour vous.</small><div className="settings-palette-grid">
        <button type="button" className={palette==="classic"?"chosen":""} onClick={()=>setPalette(palette === "classic" ? "none" : "classic")}><i style={{background:"#f7f6f2",borderColor:"#a34f3e"}}/>Classique</button>
        <button type="button" className={palette==="crimson"?"chosen":""} onClick={()=>setPalette(palette === "crimson" ? "none" : "crimson")}><i style={{background:"#1a1a1a",borderColor:"#fb3640"}}/>Crimson</button>
        <button type="button" className={palette==="azure"?"chosen":""} onClick={()=>setPalette(palette === "azure" ? "none" : "azure")}><i style={{background:"#000f0f",borderColor:"#68c7ec"}}/>Azure</button>
        <button type="button" className={palette==="frost"?"chosen":""} onClick={()=>setPalette(palette === "frost" ? "none" : "frost")}><i style={{background:"#f1faee",borderColor:"#212529"}}/>Frost</button>
        <button type="button" className={palette==="noctis"?"chosen":""} onClick={()=>setPalette(palette === "noctis" ? "none" : "noctis")}><i style={{background:"#1f2235",borderColor:"#e3a419"}}/>Noctis</button>
      </div></div>
      <button className="settings-save" onClick={savePreferences} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer mes préférences"}</button>
    </section>}
    {activeSection === "language" && <section className="settings-section" data-setting-group="language">
      <div className="settings-section-heading"><span>04 / LANGUE</span><h2>Langue de l’interface</h2><p>Choisissez la langue utilisée dans les menus et les réglages de Book-A-Boo.</p></div>
      <div className="settings-choice-row"><div><strong>Langue préférée</strong><small>Votre choix est enregistré dans votre compte</small></div><select value={settings.preferred_language} onChange={e=>update("preferred_language",e.target.value as Settings["preferred_language"])}><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option><option value="pt">Português</option></select></div>
      <button className="settings-save" onClick={savePreferences} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer la langue"}</button>
    </section>}
    {activeSection === "reading" && <section className="settings-section" data-setting-group="reading">
      <div className="settings-section-heading"><span>04 / LECTURE</span><h2>{locale === "en" ? "My reading rhythm" : locale === "es" ? "Mi ritmo de lectura" : locale === "pt" ? "Meu ritmo de leitura" : "Mon rythme de lecture"}</h2><p>{locale === "en" ? "Track your reading time and progress privately." : locale === "es" ? "Sigue tu tiempo y progreso de lectura de forma privada." : locale === "pt" ? "Acompanhe seu tempo e progresso de leitura de forma privada." : "Suivez votre temps et votre progression de lecture en toute confidentialité."}</p></div>
      <label className="settings-toggle"><span><strong>{locale === "en" ? "Reading tracking" : locale === "es" ? "Seguimiento de lectura" : locale === "pt" ? "Acompanhamento de leitura" : "Suivi de lecture"}</strong><small>{locale === "en" ? "Save chapter position, active time and estimated words read. Your data stays private." : locale === "es" ? "Guarda la posición del capítulo, el tiempo activo y las palabras estimadas. Tus datos son privados." : locale === "pt" ? "Salva a posição do capítulo, o tempo ativo e as palavras estimadas. Seus dados são privados." : "Enregistre la position dans le chapitre, le temps actif et les mots estimés. Vos données restent privées."}</small></span><input type="checkbox" checked={readingTrackingEnabled} onChange={e=>setReadingTrackingEnabled(e.target.checked)}/></label>
      <button type="button" className="settings-save" onClick={saveReadingTracking} disabled={saving}>{locale === "en" ? "Save reading settings" : locale === "es" ? "Guardar ajustes de lectura" : locale === "pt" ? "Salvar ajustes de leitura" : "Enregistrer le suivi de lecture"}</button>
      <div className="reading-rhythm-stat-grid">
        <div><strong>{Math.floor(readingStats.seconds / 3600)} h {Math.floor((readingStats.seconds % 3600) / 60)} min</strong><small>Temps de lecture actif</small></div>
        <div><strong>{readingStats.words.toLocaleString(locale)}</strong><small>Mots estimés lus</small></div>
        <div><strong>{readingStats.stories}</strong><small>Œuvres commencées</small></div>
        <div><strong>{readingStats.chapters}</strong><small>Chapitres suivis</small></div>
        <div><strong>{readingStats.seconds > 0 ? Math.round(readingStats.words / (readingStats.seconds / 60)) : "—"}</strong><small>Vitesse moyenne (mots/min)</small></div>
      </div>
      <p className="settings-footnote">La vitesse moyenne en mots par minute sera affichée dès que suffisamment de données auront été recueillies. Le temps est compté uniquement lorsque la page est visible et que vous avez interagi récemment.</p>
    </section>}
    {activeSection === "privacy" && <section className="settings-section" data-setting-group="privacy">
      <div className="settings-section-heading"><span>05 / CONFIDENTIALITÉ</span><h2>Ce que les autres voient</h2><p>Gardez le contrôle sur les informations visibles par les autres lecteurs.</p></div>
      <label className="settings-toggle"><span><strong>Profil public</strong><small>Autoriser les autres lecteurs à consulter votre profil.</small></span><input type="checkbox" checked={isPublic} onChange={e=>setIsPublic(e.target.checked)}/></label>
      <label className="settings-toggle"><span><strong>Afficher ma bibliothèque sur mon profil</strong><small>Permettre aux visiteurs de voir les livres de votre bibliothèque.</small></span><input type="checkbox" checked={showLibrary} onChange={e=>setShowLibrary(e.target.checked)}/></label>
      <button type="button" className="settings-save" onClick={saveProfile} disabled={saving}>Enregistrer la confidentialité</button>
    </section>}
    {activeSection === "notifications" && <section className="settings-section" data-setting-group="notifications">
      <div className="settings-section-heading"><span>06 / MESSAGES</span><h2>Notifications</h2><p>Choisissez les alertes que vous souhaitez recevoir sur Book-A-Boo.</p></div>
      <label className="settings-toggle"><span><strong>{locale === "en" ? "Email notifications (not available yet)" : locale === "es" ? "Notificaciones por correo (aún no disponibles)" : locale === "pt" ? "Notificações por e-mail (ainda indisponíveis)" : "Notifications par e-mail (pas encore disponibles)"}</strong><small>{locale === "en" ? "Email delivery is not connected yet. This option will be enabled when sending is implemented." : locale === "es" ? "El envío de correos aún no está conectado. Esta opción se activará cuando esté implementado." : locale === "pt" ? "O envio de e-mails ainda não está conectado. Esta opção será ativada quando estiver implementado." : "L’envoi d’e-mails n’est pas encore connecté. Cette option sera activée lorsque l’envoi sera disponible."}</small></span><input type="checkbox" checked={false} disabled aria-label={locale === "en" ? "Email notifications unavailable" : locale === "es" ? "Notificaciones por correo no disponibles" : locale === "pt" ? "Notificações por e-mail indisponíveis" : "Notifications par e-mail indisponibles"}/></label>
      <label className="settings-toggle"><span><strong>Nouveautés Book-A-Boo</strong><small>Recevoir les actualités et annonces de la plateforme.</small></span><input type="checkbox" checked={settings.product_updates} onChange={e=>update("product_updates",e.target.checked)}/></label>
      <label className="settings-toggle"><span><strong>Nouveaux abonnés</strong><small>Être averti lorsqu’un membre commence à vous suivre.</small></span><input type="checkbox" checked={settings.notify_new_followers} onChange={e=>update("notify_new_followers",e.target.checked)}/></label>
      <label className="settings-toggle"><span><strong>Nouvelles publications</strong><small>Être averti lorsqu’un auteur que vous suivez publie une histoire publique.</small></span><input type="checkbox" checked={settings.notify_followed_author_stories} onChange={e=>update("notify_followed_author_stories",e.target.checked)}/></label>
      <label className="settings-toggle"><span><strong>{locale === "en" ? "New comments" : locale === "es" ? "Nuevos comentarios" : locale === "pt" ? "Novos comentários" : "Nouveaux commentaires"}</strong><small>{locale === "en" ? "Get notified when a reader comments on one of your works." : locale === "es" ? "Recibe una notificación cuando alguien comente una de tus obras." : locale === "pt" ? "Receba uma notificação quando alguém comentar uma de suas obras." : "Être averti lorsqu’un lecteur commente l’une de vos œuvres."}</small></span><input type="checkbox" checked={settings.notify_story_comments} onChange={e=>update("notify_story_comments",e.target.checked)}/></label>
      <label className="settings-toggle"><span><strong>{locale === "en" ? "New reactions" : locale === "es" ? "Nuevas reacciones" : locale === "pt" ? "Novas reações" : "Nouvelles réactions"}</strong><small>{locale === "en" ? "Get notified when a reader reacts to one of your works." : locale === "es" ? "Recibe una notificación cuando alguien reaccione a una de tus obras." : locale === "pt" ? "Receba uma notificação quando alguém reagir a uma de suas obras." : "Être averti lorsqu’un lecteur réagit à l’une de vos œuvres."}</small></span><input type="checkbox" checked={settings.notify_story_reactions} onChange={e=>update("notify_story_reactions",e.target.checked)}/></label>
      <button className="settings-save" onClick={savePreferences} disabled={saving}>Enregistrer les notifications</button>
    </section>}
    {activeSection === "security" && <section className="settings-section settings-security" data-setting-group="security">
      <div className="settings-section-heading"><span>07 / SÉCURITÉ</span><h2>Vos sessions</h2><p>Vous pouvez fermer votre compte sur tous les appareils connectés. Vous devrez vous reconnecter ensuite.</p></div>
      <button className="settings-danger" onClick={signOutEverywhere} disabled={saving}>Me déconnecter de tous les appareils</button>
      <p className="settings-footnote">La suppression définitive du compte nécessite une procédure sécurisée distincte ; elle n'est pas proposée ici pour éviter toute suppression accidentelle.</p>
    </section>}
  </div>;
}
