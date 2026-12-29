"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Bookmark, LoaderCircle, UserRound, Users, Settings, ArrowLeft, Copy, Check } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import { useAppPreferences } from "./app-preferences-provider";
import { AuthorFollowButton } from "./author-follow-button";
import { ContentReportButton } from "./content-report-button";

type Profile = { id: string; username: string; display_name: string | null; bio: string; avatar_url: string | null; banner_url: string | null; is_public: boolean; show_library_on_profile: boolean };
type PublicReadingList = { id: string; name: string; items: { id: string; slug: string; title: string; genre: string; language: string; cover_url: string | null }[] };
type LibraryStory = { id: string; story: { id: string; title: string; synopsis: string; genre: string; language: string } | null };
type PublishedStory = { id: string; slug: string; title: string; synopsis: string; genre: string; language: string; cover_url: string | null; published_at: string | null };
type Follower = { id: string; username: string; display_name: string | null; avatar_url: string | null };
type Following = Follower;

export function PublicProfile({ username, allowPrivate = false }: { username: string; allowPrivate?: boolean }) {
  const { locale } = useAppPreferences();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [books, setBooks] = useState<LibraryStory[]>([]);
  const [readingLists, setReadingLists] = useState<PublicReadingList[]>([]);
  const [works, setWorks] = useState<PublishedStory[]>([]);
  const [followers, setFollowers] = useState<Follower[]>([]);
  const [openList, setOpenList] = useState<"followers" | "following" | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [following, setFollowing] = useState<Following[]>([]);
  const [followingCount, setFollowingCount] = useState(0);
  const [readCount, setReadCount] = useState(0);
  const [voteCount, setVoteCount] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedWorkId, setCopiedWorkId] = useState<string | null>(null);

  async function copyWorkLink(work: PublishedStory) {
    const url = `${window.location.origin}/histoire/${work.slug || work.id}`;
    await navigator.clipboard.writeText(url);
    setCopiedWorkId(work.id);
    window.setTimeout(() => setCopiedWorkId(current => current === work.id ? null : current), 2200);
  }

  const isEn = locale === "en";
  const isEs = locale === "es";
  const isPt = locale === "pt";
  const words = {
    author: isEn ? "BOOK-A-BOO AUTHOR" : isEs ? "AUTOR BOOK-A-BOO" : isPt ? "AUTOR BOOK-A-BOO" : "AUTEUR BOOK-A-BOO",
    followers: isEn ? "followers" : isEs ? "seguidores" : isPt ? "seguidores" : "abonnés",
    following: isEn ? "following" : isEs ? "siguiendo" : isPt ? "seguindo" : "abonnements",
    works: isEn ? "PUBLISHED WORKS" : isEs ? "OBRAS PUBLICADAS" : isPt ? "OBRAS PUBLICADAS" : "ŒUVRES PUBLIÉES",
    emptyWorks: isEn ? "No public work has been published yet." : isEs ? "Aún no hay obras públicas." : isPt ? "Nenhuma obra pública foi publicada ainda." : "Aucune œuvre publique n'a encore été publiée.",
    library: isEn ? "READING SHELF" : isEs ? "BIBLIOTECA" : isPt ? "BIBLIOTECA" : "BIBLIOTHÈQUE",
    libraryTitle: isEn ? "Stories in this library." : isEs ? "Historias de esta biblioteca." : isPt ? "Histórias nesta biblioteca." : "Les histoires de cette bibliothèque.",
    emptyLibrary: isEn ? "This library is waiting for its first story." : isEs ? "Esta biblioteca espera su primera historia." : isPt ? "Esta biblioteca está esperando sua primeira história." : "Cette bibliothèque attend sa première histoire.",
    unavailable: isEn ? "Profile unavailable" : isEs ? "Perfil no disponible" : isPt ? "Perfil indisponível" : "Profil indisponible",
    private: isEn ? "This profile is private or does not exist." : isEs ? "Este perfil es privado o no existe." : isPt ? "Este perfil é privado ou não existe." : "Ce profil est privé ou n'existe pas.",
    explore: isEn ? "Explore stories" : isEs ? "Explorar historias" : isPt ? "Explorar histórias" : "Explorer les histoires",
  };

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = getSupabaseBrowserClient() as any;
        const { data, error: profileError } = await supabase.from("profiles")
          .select("id,username,display_name,bio,avatar_url,banner_url,is_public,show_library_on_profile")
          .eq("username", username).maybeSingle();
        if (profileError) throw profileError;
        if (!data || (!data.is_public && !allowPrivate)) throw new Error("PROFILE_NOT_AVAILABLE");

        const [workResult, followerResult, followingResult] = await Promise.all([
          supabase.from("stories")
            .select("id,slug,title,synopsis,genre,language,cover_url,published_at")
            .eq("author_id", data.id).eq("status", "published").eq("visibility", "public")
            .order("published_at", { ascending: false }),
          supabase.from("author_follows").select("follower_id", { count: "exact" }).eq("author_id", data.id),
          supabase.from("author_follows").select("author_id", { count: "exact" }).eq("follower_id", data.id)
        ]);
        if (workResult.error) throw workResult.error;
        if (followerResult.error) throw followerResult.error;
        if (followingResult.error) throw followingResult.error;

        const workIds = (workResult.data ?? []).map((item: { id: string }) => item.id);
        let totalReads = 0;
        let totalVotes = 0;
        let totalRatings = 0;
        if (workIds.length) {
          const [readsResult, votesResult, ratingsResult] = await Promise.all([
            supabase.from("story_reads").select("id", { count: "exact" }).in("story_id", workIds),
            supabase.from("story_votes").select("id", { count: "exact" }).in("story_id", workIds),
            supabase.from("story_ratings").select("id", { count: "exact" }).in("story_id", workIds),
          ]);
          if (readsResult.error) throw readsResult.error;
          if (votesResult.error) throw votesResult.error;
          if (ratingsResult.error) throw ratingsResult.error;
          totalReads = readsResult.count ?? 0;
          totalVotes = votesResult.count ?? 0;
          totalRatings = ratingsResult.count ?? 0;
        }
        const followerIds = (followerResult.data ?? []).map((item: { follower_id: string }) => item.follower_id);
        let publicFollowers: Follower[] = [];
        const followingIds = (followingResult.data ?? []).map((item: { author_id: string }) => item.author_id);
        let publicFollowing: Following[] = [];
        if (followerIds.length) {
          const { data: followerProfiles, error: followerProfilesError } = await supabase.from("profiles")
            .select("id,username,display_name,avatar_url").in("id", followerIds).eq("is_public", true);
          if (followerProfilesError) throw followerProfilesError;
          publicFollowers = followerProfiles ?? [];
        }
        if (followingIds.length) {
          const { data: followingProfiles, error: followingProfilesError } = await supabase.from("profiles")
            .select("id,username,display_name,avatar_url").in("id", followingIds).eq("is_public", true);
          if (followingProfilesError) throw followingProfilesError;
          publicFollowing = followingProfiles ?? [];
        }

        const { data: publicLists, error: publicListsError } = await supabase.from("user_reading_lists")
          .select("id,name").eq("user_id", data.id).eq("is_public", true).order("created_at", { ascending: false });
        if (publicListsError) throw publicListsError;
        let publicListRows: PublicReadingList[] = (publicLists ?? []).map((item: {id:string;name:string}) => ({ ...item, items: [] }));
        if (publicListRows.length) {
          const { data: publicItems, error: publicItemsError } = await supabase.from("user_reading_list_items")
            .select("list_id,story:stories(id,slug,title,genre,language,cover_url)")
            .in("list_id", publicListRows.map(item => item.id));
          if (publicItemsError) throw publicItemsError;
          publicListRows = publicListRows.map(list => ({ ...list, items: (publicItems ?? []).filter((entry: any) => entry.list_id === list.id && entry.story).map((entry: any) => entry.story) }));
        }

        let library: LibraryStory[] = [];
        if (data.show_library_on_profile) {
          const { data: items, error: libraryError } = await supabase.from("user_library")
            .select("id,story:stories(id,title,synopsis,genre,language)")
            .eq("user_id", data.id).order("updated_at", { ascending: false });
          if (libraryError) throw libraryError;
          library = (items ?? []).filter((item: LibraryStory) => item.story !== null);
        }
        if (active) {
          setProfile(data);
          setWorks(workResult.data ?? []);
          setFollowerCount(followerResult.count ?? followerIds.length);
          setFollowers(publicFollowers);
          setFollowing(publicFollowing);
          setFollowingCount(followingResult.count ?? followingIds.length);
          setReadCount(totalReads);
          setVoteCount(totalVotes);
          setRatingCount(totalRatings);
          setBooks(library);
          setReadingLists(publicListRows);
        }
      } catch (e) {
        if (active) setError(e instanceof Error && e.message !== "PROFILE_NOT_AVAILABLE" ? e.message : "");
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [username, allowPrivate]);

  if (loading) return <div className="library-live-state"><LoaderCircle className="spin" size={20}/>{isEn ? "Loading profile…" : isEs ? "Cargando perfil…" : isPt ? "Carregando perfil…" : "Chargement du profil…"}</div>;
  if (!profile) return <div className="personal-library-empty"><UserRound size={25}/><h2>{words.unavailable}</h2><p>{words.private}</p><Link href="/explorer" className="primary-button">{words.explore}</Link></div>;

  return <div className="public-profile-page">
    <div className={`public-profile-banner${profile.banner_url ? " has-image" : ""}`} style={profile.banner_url ? { backgroundImage: `url("${profile.banner_url}")` } : undefined} aria-label="Bannière du profil"><Link href="/explorer" className="public-profile-back" aria-label="Retour"><ArrowLeft size={22}/></Link>{allowPrivate && <Link href="/parametres" className="public-profile-settings" aria-label="Paramètres du profil"><Settings size={23}/></Link>}</div>
    <section className="public-profile-heading public-profile-heading-centered">
      {profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : <span className="public-profile-avatar"><UserRound size={28}/></span>}
      <div className="public-profile-identity"><h2>{profile.display_name || profile.username}</h2><p>@{profile.username}</p>
        <div className="public-profile-stats"><span><strong>{works.length}</strong><small>{isEn ? "Publications" : isEs ? "Publicaciones" : isPt ? "Publicações" : "Publications"}</small></span><button type="button" onClick={() => setOpenList("followers")} className="public-profile-stat-link" aria-label={isEn ? "View followers" : isEs ? "Ver seguidores" : isPt ? "Ver seguidores" : "Voir les abonnés"}><strong>{followerCount}</strong><small>{words.followers}</small></button><button type="button" onClick={() => setOpenList("following")} className="public-profile-stat-link" aria-label={isEn ? "View following" : isEs ? "Ver seguidos" : isPt ? "Ver seguindo" : "Voir les abonnements"}><strong>{followingCount}</strong><small>{words.following}</small></button></div>
        {profile.bio && <div className="public-profile-bio">{profile.bio}</div>}
        <AuthorFollowButton authorId={profile.id} onFollowChange={(delta: number) => setFollowerCount((count) => Math.max(0, count + delta))}/><ContentReportButton targetType="profile" targetId={profile.id}/>
      </div>
    </section>

    <nav className="public-profile-tabs" aria-label={isEn ? "Profile sections" : isEs ? "Secciones del perfil" : isPt ? "Seções do perfil" : "Rubriques du profil"}>
      <a href="#public-profile-stories">{isEn ? "Stories" : isEs ? "Historias" : isPt ? "Histórias" : "Histoires"}</a>
      <a href="#public-profile-lists">{isEn ? "Reading lists" : isEs ? "Listas de lectura" : isPt ? "Listas de leitura" : "Listes de lecture"}</a>
      {profile.show_library_on_profile && <a href="#public-profile-library">{isEn ? "Library" : isEs ? "Biblioteca" : isPt ? "Biblioteca" : "Bibliothèque"}</a>}
      <a href="#public-profile-about">{isEn ? "About" : isEs ? "Acerca de" : isPt ? "Sobre" : "À propos"}</a>
    </nav>
    <section className="public-profile-works" id="public-profile-stories">
      <div className="explore-section-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> {words.works}</span></div><span className="shelf-index">{works.length} {isEn ? "WORKS" : isEs ? "OBRAS" : isPt ? "OBRAS" : "ŒUVRES"}</span></div>
      {works.length ? <div className="public-profile-work-grid">{works.map((work) => <article className="public-profile-work" key={work.id}>
        <Link href={`/histoire/${work.slug || work.id}`} className="public-profile-work-main">
          <div className="public-profile-work-cover">{work.cover_url ? <img src={work.cover_url} alt="" loading="lazy"/> : <><BookOpen size={28}/><strong>{work.title}</strong></>}</div>
          <span className="public-profile-work-meta">{work.genre || "Book-A-Boo"} · {work.language.toUpperCase()}</span>
          <strong className="public-profile-work-title">{work.title}</strong>
          {work.synopsis && <p>{work.synopsis}</p>}
        </Link>
        {allowPrivate && <div className="profile-work-actions"><details className="story-author-share-menu"><summary aria-label={isEn ? "Work actions" : "Actions sur l’œuvre"} title={isEn ? "Work actions" : "Actions sur l’œuvre"}><span aria-hidden="true">•••</span></summary><div className="story-author-share-popover"><button type="button" className="auth-secondary" onClick={() => void copyWorkLink(work)}>{copiedWorkId === work.id ? <Check size={15}/> : <Copy size={15}/>} {copiedWorkId === work.id ? (isEn ? "Link copied" : "Lien copié") : (isEn ? "Copy work link" : "Copier le lien de l’œuvre")}</button></div></details></div>}
      </article>)}</div> : <p className="explore-live-empty">{words.emptyWorks}</p>}
    </section>

    <section className="public-profile-reading-lists" id="public-profile-lists">
      <div className="explore-section-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> {isEn ? "READING LISTS" : isEs ? "LISTAS DE LECTURA" : isPt ? "LISTAS DE LEITURA" : "LISTES DE LECTURE"}</span></div></div>
      {readingLists.length ? <div className="public-profile-reading-list-grid">{readingLists.map(list => <article className="public-profile-reading-list" key={list.id}><h3>{list.name}</h3><span>{list.items.length} {isEn ? "stories" : isEs ? "historias" : isPt ? "histórias" : "histoires"}</span><div>{list.items.slice(0,4).map(story => <Link href={`/histoire/${story.slug || story.id}`} key={story.id} title={story.title}>{story.cover_url ? <img src={story.cover_url} alt="" loading="lazy"/> : <span><BookOpen size={18}/></span>}</Link>)}</div></article>)}</div> : <p className="explore-live-empty">{isEn ? "No public reading lists yet." : isEs ? "Aún no hay listas públicas." : isPt ? "Ainda não há listas públicas." : "Aucune liste publique pour le moment."}</p>}
    </section>
    <section className="public-profile-about" id="public-profile-about"><div className="explore-section-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> {isEn ? "ABOUT" : isEs ? "ACERCA DE" : isPt ? "SOBRE" : "À PROPOS"}</span></div></div><p>{profile.bio || (isEn ? "This author has not written a bio yet." : isEs ? "Este autor aún no ha escrito una biografía." : isPt ? "Este autor ainda não escreveu uma biografia." : "Cet auteur n’a pas encore rédigé sa biographie.")}</p></section>
    {openList && <div className="public-profile-list-overlay" role="dialog" aria-modal="true" aria-label={openList === "followers" ? words.followers : words.following} onClick={() => setOpenList(null)}><section className="public-profile-list-dialog" onClick={(event) => event.stopPropagation()}><div className="public-profile-list-header"><h2>{openList === "followers" ? words.followers : words.following}</h2><button type="button" onClick={() => setOpenList(null)} aria-label={isEn ? "Close" : "Fermer"}>×</button></div>{(openList === "followers" ? followers : following).length ? <div className="public-profile-follower-list">{(openList === "followers" ? followers : following).map((member) => <Link href={`/u/${encodeURIComponent(member.username)}`} className="public-profile-follower" key={member.id} onClick={() => setOpenList(null)}>{member.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy"/> : <span><UserRound size={16}/></span>}<strong>{member.display_name || member.username}</strong><small>@{member.username}</small></Link>)}</div> : <p className="explore-live-empty">{openList === "followers" ? (isEn ? "No public follower to show yet." : "Aucun abonné public à afficher pour le moment.") : (isEn ? "Not following anyone publicly yet." : "Aucun abonnement public à afficher pour le moment.")}</p>}{((openList === "followers" ? followers.length < followerCount : following.length < followingCount)) && <p className="public-profile-privacy-note">{isEn ? "Some profiles are private." : "Certains profils sont privés."}</p>}</section></div>}
    {profile.show_library_on_profile && <section className="public-profile-library" id="public-profile-library"><div className="explore-section-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> {words.library}</span></div></div>
      {books.length ? <div className="public-profile-books">{books.map(item => item.story && <Link href={`/histoire/${item.story.id}`} className="public-profile-book" key={item.id}><BookOpen size={20}/><span><strong>{item.story.title}</strong><small>{item.story.genre || "Book-A-Boo"} · {item.story.language.toUpperCase()}</small></span><Bookmark size={15}/></Link>)}</div> : <p className="explore-live-empty">{words.emptyLibrary}</p>}
    </section>}
    {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
  </div>;
}
