"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import { useAppPreferences } from "./app-preferences-provider";

type Story = {
  id: string;
  slug: string;
  title: string;
  synopsis: string;
  genre: string;
  language: string;
  author_id: string;
  cover_url: string | null;
  published_at: string | null;
  created_at: string;
  audience_rating?: string;
  content_warnings?: string[];
};
type Author = { id: string; username: string; display_name: string | null };

export function RecentPublications() {
  const { locale } = useAppPreferences();
  const [stories, setStories] = useState<Array<{ story: Story; author: Author | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSynopsis, setExpandedSynopsis] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = getSupabaseBrowserClient() as any;
        const { data: { user } } = await supabase.auth.getUser();
        let excludedAuthors: string[] = [];
        let hideMature = false;
        let hideWarnings = false;
        if (user) {
          const [prefs, muted, blocked] = await Promise.all([
            supabase.from("user_content_preferences").select("hide_mature_content,hide_content_warnings").eq("user_id", user.id).maybeSingle(),
            supabase.from("user_muted_accounts").select("muted_user_id").eq("user_id", user.id),
            supabase.from("user_blocked_accounts").select("blocked_user_id").eq("user_id", user.id)
          ]);
          if (prefs.error || muted.error || blocked.error) throw prefs.error || muted.error || blocked.error;
          hideMature = prefs.data?.hide_mature_content ?? false;
          hideWarnings = prefs.data?.hide_content_warnings ?? false;
          excludedAuthors = [...(muted.data ?? []).map((row: any) => row.muted_user_id), ...(blocked.data ?? []).map((row: any) => row.blocked_user_id)];
        }
        // Keep the homepage sections complementary: a story featured by the
        // editorial team should not be repeated in the recent-publications list.
        const { data: editorialRows, error: editorialError } = await supabase
          .from("editorial_selections")
          .select("story_id")
          .eq("is_active", true);
        if (editorialError) throw editorialError;
        const editorialIds = [...new Set((editorialRows ?? []).map((row: { story_id: string }) => row.story_id))];

        let query = supabase.from("stories")
          .select("id,slug,title,synopsis,genre,language,author_id,cover_url,published_at,created_at,audience_rating,content_warnings")
          .eq("status", "published")
          .eq("visibility", "public");
        if (editorialIds.length) query = query.not("id", "in", `(${editorialIds.join(",")})`);
        const { data, error } = await query
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .limit(40);
        if (error) throw error;
        const rows = ((data ?? []) as Story[]).filter(story => {
          if (excludedAuthors.includes(story.author_id)) return false;
          const rating = (story.audience_rating || "Tout public").toLocaleLowerCase();
          const generalAudience = ["tout public", "all audiences", "todos los públicos", "livre"].includes(rating);
          return !(hideMature && !generalAudience) && !(hideWarnings && (story.content_warnings ?? []).length > 0);
        }).slice(0, 40);
        const authorIds = [...new Set(rows.map(story => story.author_id))];
        let authorMap: Record<string, Author> = {};
        if (authorIds.length) {
          const { data: authors, error: authorsError } = await supabase.from("profiles")
            .select("id,username,display_name").in("id", authorIds);
          if (authorsError) throw authorsError;
          authorMap = Object.fromEntries((authors ?? []).map((author: Author) => [author.id, author]));
        }
        if (active) setStories(rows.map(story => ({ story, author: authorMap[story.author_id] ?? null })));
      } catch {
        if (active) setStories([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  if (loading) return null;

  const copy = locale === "en"
    ? { title: "Recent publications", by: "By", read: "Discover the story", all: "Explore all stories", more: "Read more", less: "Read less" }
    : locale === "es"
    ? { title: "Publicaciones recientes", by: "Por", read: "Descubrir la historia", all: "Explorar todas las historias", more: "Leer más", less: "Leer menos" }
    : locale === "pt"
    ? { title: "Publicações recentes", by: "Por", read: "Descobrir a história", all: "Explorar todas as histórias", more: "Ler mais", less: "Ler menos" }
    : { title: "Publications récentes", by: "Par", read: "Découvrir l’histoire", all: "Explorer toutes les histoires", more: "Lire plus", less: "Lire moins" };

  if (!stories.length) return (
    <section className="recent-publications" aria-label={copy.title}>
      <div className="recent-publications-heading">
        <div><h2>{copy.title}</h2></div>
        <Link href="/explorer" className="recent-publications-all">{copy.all}<ArrowUpRight size={15}/></Link>
      </div>
      <p className="recent-publications-empty">{locale === "en" ? "New public stories will appear here as soon as authors publish them." : locale === "es" ? "Las nuevas historias públicas aparecerán aquí cuando se publiquen." : locale === "pt" ? "Novas histórias públicas aparecerão aqui assim que forem publicadas." : "Les nouvelles œuvres publiques apparaîtront ici dès leur publication."}</p>
    </section>
  );

  return <section className="recent-publications" aria-label={copy.title}>
    <div className="recent-publications-heading">
      <div><h2>{copy.title}</h2></div>
      <Link href="/explorer" className="recent-publications-all">{copy.all}<ArrowUpRight size={15}/></Link>
    </div>
    <div className="recent-publications-grid">
      {stories.map(({ story, author }, index) => <article className="recent-publication-card" key={story.id}>
        <Link href={"/histoire/" + story.slug} className={"recent-publication-cover recent-publication-cover-" + (index % 3) + (story.cover_url ? " has-cover" : "")} aria-label={story.title}>
          {story.cover_url ? <img src={story.cover_url} alt={"Couverture de " + story.title}/> : <><span>BAB / {String(index + 1).padStart(2, "0")}</span><BookOpen size={25}/><strong>{story.title}</strong><small>{story.genre || "Book-A-Boo"}</small></>}
        </Link>
        <div className="recent-publication-copy"><h3><Link href={"/histoire/" + story.slug}>{story.title}</Link></h3><small>{copy.by} {author?.display_name || author?.username || "Book-A-Boo"}</small><p className={expandedSynopsis[story.id] ? "story-synopsis-expanded" : "story-synopsis-clamped"}>{story.synopsis || story.genre || ""}</p>{(story.synopsis || "").length > 180 && <button type="button" className="story-synopsis-toggle" onClick={() => setExpandedSynopsis(current => ({ ...current, [story.id]: !current[story.id] }))}>{expandedSynopsis[story.id] ? copy.less : copy.more}</button>}<Link className="recent-publication-read" href={"/histoire/" + story.slug}>{copy.read}<ArrowUpRight size={14}/></Link></div>
      </article>)}
    </div>
  </section>;
}
