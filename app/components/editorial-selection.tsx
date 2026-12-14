"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import { useAppPreferences } from "./app-preferences-provider";

type PickRow = { id: string; story_id: string; position: number; eyebrow: string; editorial_note: string | null };
type Story = { id: string; slug: string; title: string; synopsis: string; genre: string; language: string; author_id: string; cover_url: string | null; audience_rating?: string; content_warnings?: string[] };
type Author = { id: string; username: string; display_name: string | null };

export function EditorialSelection() {
  const { locale } = useAppPreferences();
  const [picks, setPicks] = useState<Array<{ pick: PickRow; story: Story; author: Author | null }>>([]);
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
        const { data: selection, error } = await supabase.from("editorial_selections")
          .select("id,story_id,position,eyebrow,editorial_note")
          .eq("is_active", true).order("position", { ascending: true }).limit(12);
        if (error) throw error;
        const rows = (selection ?? []) as PickRow[];
        const ids = rows.map(row => row.story_id);
        if (!ids.length) { if (active) setPicks([]); return; }
        const { data: stories, error: storiesError } = await supabase.from("stories")
          .select("id,slug,title,synopsis,genre,language,author_id,cover_url,audience_rating,content_warnings")
          .in("id", ids).eq("status", "published").eq("visibility", "public");
        if (storiesError) throw storiesError;
        const list = ((stories ?? []) as Story[]).filter(story => {
          if (excludedAuthors.includes(story.author_id)) return false;
          const rating = (story.audience_rating || "Tout public").toLocaleLowerCase();
          const generalAudience = ["tout public", "all audiences", "todos los públicos", "livre"].includes(rating);
          return !(hideMature && !generalAudience) && !(hideWarnings && (story.content_warnings ?? []).length > 0);
        });
        const authorIds = [...new Set(list.map(story => story.author_id))];
        let authorMap: Record<string, Author> = {};
        if (authorIds.length) {
          const { data: authors, error: authorsError } = await supabase.from("profiles")
            .select("id,username,display_name").in("id", authorIds);
          if (authorsError) throw authorsError;
          authorMap = Object.fromEntries((authors ?? []).map((author: Author) => [author.id, author]));
        }
        const byId = new Map(list.map(story => [story.id, story]));
        const result = rows.flatMap(pick => {
          const story = byId.get(pick.story_id);
          return story ? [{ pick, story, author: authorMap[story.author_id] ?? null }] : [];
        });
        if (active) setPicks(result);
      } catch {
        if (active) setPicks([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const copy = locale === "en"
    ? { eyebrow: "THE EDITOR'S DESK", title: "The editorial selection", intro: "Stories chosen with care by the Book-A-Boo team.", empty: "Our first selection is taking shape.", emptyText: "The editorial team will soon share its favorite stories here.", discover: "Discover the story", more: "Read more", less: "Read less", by: "By", preparing: "Preparing the selection…" }
    : locale === "es"
    ? { eyebrow: "LA MESA EDITORIAL", title: "Selección de la redacción", intro: "Historias elegidas con cariño por el equipo de Book-A-Boo.", empty: "Nuestra primera selección está tomando forma.", emptyText: "Pronto compartiremos aquí nuestras historias favoritas.", discover: "Descubrir la historia", more: "Leer más", less: "Leer menos", by: "Por", preparing: "Preparando la selección…" }
    : locale === "pt"
    ? { eyebrow: "DA REDAÇÃO", title: "Seleção editorial", intro: "Histórias escolhidas com carinho pela equipe Book-A-Boo.", empty: "Nossa primeira seleção está tomando forma.", emptyText: "Em breve compartilharemos aqui nossas histórias favoritas.", discover: "Descobrir a história", more: "Ler mais", less: "Ler menos", by: "Por", preparing: "Preparando a seleção…" }
    : { eyebrow: "", title: "", intro: "", empty: "", emptyText: "", discover: "Découvrir l’histoire", more: "Lire plus", less: "Lire moins", by: "Par", preparing: "Préparation de la sélection…" };

  if (loading || !picks.length) return null;

  return <section className="editorial-section" aria-label="Publications à découvrir">
    <div className="editorial-grid">
      {picks.map(({ pick, story, author }, index) => <article className={index === 0 ? "editorial-card editorial-card-featured" : "editorial-card"} key={pick.id}>
        <Link href={"/histoire/" + story.slug} className={"editorial-cover editorial-cover-" + (index % 3) + (story.cover_url ? " has-cover" : "")}>
          {story.cover_url ? <img src={story.cover_url} alt={"Couverture de " + story.title}/> : <><span>BAB / {String(index + 1).padStart(2, "0")}</span><BookOpen size={29}/><strong>{story.title}</strong><small>{story.genre || "Book-A-Boo"}</small></>}
        </Link>
        <div className="editorial-card-copy"><h3><Link href={"/histoire/" + story.id}>{story.title}</Link></h3><small>{copy.by} {author?.display_name || author?.username || "Book-A-Boo"}</small><p className={expandedSynopsis[story.id] ? "story-synopsis-expanded" : "story-synopsis-clamped"}>{pick.editorial_note || story.synopsis}</p>{(pick.editorial_note || story.synopsis || "").length > 180 && <button type="button" className="story-synopsis-toggle" onClick={() => setExpandedSynopsis(current => ({ ...current, [story.id]: !current[story.id] }))}>{expandedSynopsis[story.id] ? copy.less : copy.more}</button>}<Link className="editorial-discover" href={"/histoire/" + story.id}>{copy.discover}<ArrowUpRight size={15}/></Link></div>
      </article>)}
    </div>
  </section>;
}
