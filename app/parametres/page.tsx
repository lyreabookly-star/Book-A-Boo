import { InteriorPage } from "../components/site-shell";
import { SettingsPanel } from "../components/settings-panel";

export default function Parametres() {
  return (
    <InteriorPage active="/parametres" eyebrow="VOTRE ESPACE PERSONNEL" title={<>Paramètres</>} description="Gérez votre profil, vos notifications et toutes vos préférences Book-A-Boo.">
      <SettingsPanel />
    </InteriorPage>
  );
}
