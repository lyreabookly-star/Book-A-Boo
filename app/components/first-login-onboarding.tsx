"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, Feather, BookOpen, X } from "lucide-react";

type Intent = "read" | "write" | "explore";

const copy = {
  title: "Bienvenue sur Book-A-Boo",
  subtitle: "Par quoi souhaitez-vous commencer ?",
  read: "Découvrir des histoires",
  readDetail: "Trouver votre prochaine lecture.",
  write: "Écrire la mienne",
  writeDetail: "Retrouver votre atelier d’écriture.",
  explore: "Je veux explorer",
  exploreDetail: "Découvrir librement la plateforme.",
  skip: "Passer pour l’instant",
  note: "Vous pourrez changer d’avis à tout moment.",
};

export function FirstLoginOnboarding({ userId }: { userId: string }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(`bab-onboarding-seen:${userId}`) !== "1");
    } catch {
      setVisible(false);
    }
  }, [userId]);

  function finish(intent?: Intent) {
    try {
      window.localStorage.setItem(`bab-onboarding-seen:${userId}`, "1");
      if (intent) window.localStorage.setItem(`bab-onboarding-intent:${userId}`, intent);
    } catch {
      // The onboarding remains usable when browser storage is unavailable.
    }
    setVisible(false);
    if (intent === "read") router.push("/explorer");
    if (intent === "write") router.push("/ecrire");
    if (intent === "explore") router.push("/explorer");
  }

  if (!visible) return null;

  const cardStyle = {
    display: "flex",
    alignItems: "center",
    gap: 14,
    width: "100%",
    padding: "16px",
    border: "1px solid var(--border, #ded8d0)",
    borderRadius: 14,
    background: "var(--surface, #fff)",
    color: "var(--foreground, #29231f)",
    textAlign: "left" as const,
    cursor: "pointer",
  };

  return (
    <div
      role="presentation"
      onClick={(event) => { if (event.target === event.currentTarget) finish(); }}
      style={{ position: "fixed", inset: 0, zIndex: 1000, display: "grid", placeItems: "center", padding: 18, background: "rgba(20, 17, 15, .58)" }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="bab-onboarding-title"
        style={{ position: "relative", width: "min(100%, 520px)", maxHeight: "90vh", overflowY: "auto", padding: "clamp(22px, 5vw, 36px)", borderRadius: 22, background: "var(--background, #fbf9f6)", color: "var(--foreground, #29231f)", boxShadow: "0 24px 80px rgba(0,0,0,.24)" }}
      >
        <button type="button" onClick={() => finish()} aria-label="Fermer" style={{ position: "absolute", top: 16, right: 16, border: 0, background: "transparent", color: "inherit", padding: 8, cursor: "pointer" }}>
          <X size={19} />
        </button>
        <p style={{ margin: "0 0 8px", fontSize: 11, letterSpacing: ".16em", fontWeight: 700, opacity: .68 }}>VOTRE ESPACE LITTÉRAIRE</p>
        <h2 id="bab-onboarding-title" style={{ margin: "0 30px 8px 0", fontSize: "clamp(25px, 5vw, 32px)", lineHeight: 1.15 }}> {copy.title}</h2>
        <p style={{ margin: "0 0 22px", opacity: .78 }}>{copy.subtitle}</p>
        <div style={{ display: "grid", gap: 10 }}>
          <button type="button" onClick={() => finish("read")} style={cardStyle}>
            <BookOpen size={22} aria-hidden="true" />
            <span style={{ display: "grid", gap: 4 }}><strong>{copy.read}</strong><small style={{ opacity: .72 }}>{copy.readDetail}</small></span>
          </button>
          <button type="button" onClick={() => finish("write")} style={cardStyle}>
            <Feather size={22} aria-hidden="true" />
            <span style={{ display: "grid", gap: 4 }}><strong>{copy.write}</strong><small style={{ opacity: .72 }}>{copy.writeDetail}</small></span>
          </button>
          <button type="button" onClick={() => finish("explore")} style={cardStyle}>
            <Compass size={22} aria-hidden="true" />
            <span style={{ display: "grid", gap: 4 }}><strong>{copy.explore}</strong><small style={{ opacity: .72 }}>{copy.exploreDetail}</small></span>
          </button>
        </div>
        <p style={{ margin: "18px 0 0", textAlign: "center", fontSize: 13, opacity: .7 }}>{copy.note}</p>
        <button type="button" onClick={() => finish()} style={{ display: "block", margin: "10px auto 0", padding: "8px 12px", border: 0, background: "transparent", color: "inherit", textDecoration: "underline", cursor: "pointer" }}>{copy.skip}</button>
      </section>
    </div>
  );
}
