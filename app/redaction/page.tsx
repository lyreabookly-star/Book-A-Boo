import { InteriorPage } from "../components/site-shell";
import { EditorialManager } from "../components/editorial-manager";

export default function RedactionPage() {
  return (
    <InteriorPage active="/redaction" eyebrow="" title="" description="">
      <EditorialManager />
    </InteriorPage>
  );
}
