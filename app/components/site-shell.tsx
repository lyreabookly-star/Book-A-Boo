"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, Feather, House, UserRound, LogIn, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import { InstallAppButton } from "./install-app-button";
import { useAppPreferences } from "./app-preferences-provider";
import { FirstLoginOnboarding } from "./first-login-onboarding";

const items = [
  { href: "/", label: "Accueil", icon: House },
  { href: "/explorer", label: "Explorer", icon: Compass },
  { href: "/ecrire", label: "Écrire", icon: Feather },
  { href: "/profil", label: "Profil", icon: UserRound },
];

type HeaderProfile = { id: string; avatarUrl: string | null; displayName: string | null; onboardingCompleted: boolean };

export function SiteHeader({ active = "/", hideGuestActions = false }: { active?: string; hideGuestActions?: boolean }) {
  const { theme, palette } = useAppPreferences();
  const [profile, setProfile] = useState<HeaderProfile | null>(null);
  const [canManageEditorial, setCanManageEditorial] = useState(false);
  const [canManageAdministration, setCanManageAdministration] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let alive = true;

    async function syncProfile(userId: string | null) {
      if (!userId) {
        if (alive) {
          setProfile(null);
          setCanManageEditorial(false);
          setCanManageAdministration(false);
        }
        return;
      }
      const [{ data: profileData }, { data: membership }, { data: adminMembership }] = await Promise.all([
        supabase.from("profiles").select("avatar_url, display_name, onboarding_completed").eq("id", userId).maybeSingle(),
        supabase.from("editorial_members").select("can_manage").eq("user_id", userId).eq("can_manage", true).maybeSingle(),
        supabase.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle(),
      ]);
      const profileRecord = profileData as { avatar_url?: string | null; display_name?: string | null; onboarding_completed?: boolean } | null;
      const membershipRecord = membership as { can_manage?: boolean } | null;
      if (alive) {
        setProfile({
          id: userId,
          avatarUrl: profileRecord?.avatar_url ?? null,
          displayName: profileRecord?.display_name ?? null,
          onboardingCompleted: profileRecord?.onboarding_completed === true,
        });
        setCanManageEditorial(membershipRecord?.can_manage === true);
        setCanManageAdministration(Boolean(adminMembership));
      }
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      void syncProfile(data.session?.user.id ?? null).finally(() => {
        if (alive) setAuthReady(true);
      });
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncProfile(session?.user.id ?? null).finally(() => {
        if (alive) setAuthReady(true);
      });
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  const visibleItems = [
    ...items,
    ...(canManageEditorial ? [{ href: "/redaction", label: "Rédaction", icon: Feather }] : []),
    ...(canManageAdministration ? [{ href: "/administration", label: "Administration", icon: ShieldCheck }] : []),
  ];

  return <>
    <header className="site-header site-header-app">
      <Link className="brand" href="/" aria-label="Book-A-Boo accueil"><img className="brand-logo" src={palette !== "none" ? (["crimson","azure","noctis"].includes(palette) ? "/book-a-boo-logo-white.svg" : "/book-a-boo-logo.svg") : (theme === "dark" ? "/book-a-boo-logo-white.svg" : "/book-a-boo-logo.svg")} alt="Book-A-Boo" /></Link>
      <nav className="main-nav" aria-label="Navigation principale">
        {visibleItems.map(item => <Link key={item.href} className={active === item.href ? "active" : ""} href={item.href}>{item.label}</Link>)}
      </nav>
      <div className="header-actions">
        <InstallAppButton />
        {authReady && profile ? (
          <Link className="header-profile-link" href="/profil" aria-label={profile.displayName ? `Ouvrir le profil de ${profile.displayName}` : "Ouvrir mon profil"} title="Mon profil">
            {profile.avatarUrl ? <img className="header-profile-avatar" src={profile.avatarUrl} alt="" /> : <span className="header-profile-fallback"><UserRound size={20}/></span>}
          </Link>
        ) : !hideGuestActions ? (
          <>
            <Link className="login-link" href="/connexion"><LogIn size={15}/> Connexion</Link>
            <Link className="signup-button" href="/inscription">Rejoindre <span>→</span></Link>
          </>
        ) : null}
      </div>
    </header>
    <nav className="mobile-nav" aria-label="Navigation mobile">
      {visibleItems.map(item => { const Icon = item.icon; return <Link key={item.href} href={item.href} className={active === item.href ? "active" : ""}><Icon size={19}/><span>{item.label}</span></Link>; })}
    </nav>
    {authReady && profile && <FirstLoginOnboarding userId={profile.id} completed={profile.onboardingCompleted} />}
  </>;
}

export function InteriorPage({ active, eyebrow, title, description, children, compactHero = false, hideFooterTagline = false }: { active: string; eyebrow: string; title: React.ReactNode; description: string; children?: React.ReactNode; compactHero?: boolean; hideFooterTagline?: boolean }) {
  return <main className="app-page"><SiteHeader active={active}/><section className={`interior-hero${compactHero ? " interior-hero-compact" : ""}`}>{eyebrow && <div className="eyebrow"><span className="eyebrow-line"/>{eyebrow}</div>}{title && <h1>{title}</h1>}{description && <p>{description}</p>}</section><section className="interior-content">{children}</section><footer className="app-footer"><Link href="/">Book-A-Boo</Link>{!hideFooterTagline && <span>Chaque histoire ouvre un monde.</span>}</footer></main>;
}
