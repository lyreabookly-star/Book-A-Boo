import { InteriorPage } from "../components/site-shell";
import { AuthForm } from "../components/auth-form";

export default function Connexion() {
  return (
    <InteriorPage
      active="/profil"
      eyebrow=""
      title="Connexion"
      description=""
      compactHero
    >
      <AuthForm mode="login" />
    </InteriorPage>
  );
}
