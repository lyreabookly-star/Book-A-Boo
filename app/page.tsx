import Link from "next/link";
import { SiteHeader } from "./components/site-shell";
import { EditorialSelection } from "./components/editorial-selection";
import { RecentPublications } from "./components/recent-publications";

export default function Home() {
  return (
    <main>
      <SiteHeader active="/" hideGuestActions />
      <EditorialSelection />
      <RecentPublications />
      <footer id="communaute">
        <Link className="brand footer-brand" href="/">
          <img className="brand-logo" src="/book-a-boo-logo.svg" alt="Book-A-Boo" />
        </Link>
      </footer>
    </main>
  );
}
