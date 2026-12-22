import { InteriorPage } from "../../components/site-shell";
import { WriterEditor } from "../../components/writer-editor";

export default async function EditerOeuvre({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  return (
    <InteriorPage
      active="/ecrire"
      eyebrow=""
      title=""
      description=""
    >
      <WriterEditor storyId={storyId} />
    </InteriorPage>
  );
}
