import { InteriorPage } from "../components/site-shell";
import { SettingsPanel } from "../components/settings-panel";

export default function Parametres() {
  return (
    <InteriorPage
      active="/parametres"
      eyebrow=""
      title="Paramètres"
      description=""
      hideFooterTagline
    >
      <SettingsPanel />
    </InteriorPage>
  );
}
