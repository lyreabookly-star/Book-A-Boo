import { InteriorPage } from "../components/site-shell";
import { ExploreStories } from "../components/explore-stories";

export default async function Explorer({ searchParams }: { searchParams: Promise<{ genre?: string }> }) {
 const { genre = "" } = await searchParams;
 return <InteriorPage compactHero active="/explorer" eyebrow="" title={<>Suivez votre<br/><em>curiosité.</em></>} description="" hideFooterTagline>
  <ExploreStories initialGenre={genre}/>
 </InteriorPage>;
}
