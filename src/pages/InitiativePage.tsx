import InitiativeContent from '../components/initiative/InitiativeContent';
import Navbar from '../components/layout/Navbar';
import PageShell from '../components/layout/PageShell';
import { INITIATIVE_SEO } from '../data/initiative';
import '../styles/initiative.css';

export default function InitiativePage() {
  return (
    <PageShell
      seo={INITIATIVE_SEO}
      className="bg-background text-foreground"
      navbar={<Navbar transparent transparentOn="light" />}
      mainClassName="initiative-page flex-1"
      hideFooterDivider
    >
      <InitiativeContent />
    </PageShell>
  );
}
