"use client";

import { InteriorPage } from "../components/site-shell";
import { WriterStudio } from "../components/writer-studio";

export default function Ecrire() {
  return (
    <InteriorPage
      active="/ecrire"
      eyebrow=""
      title=""
      description=""
    >
      <WriterStudio />
    </InteriorPage>
  );
}
