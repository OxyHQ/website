import { CODEA_MARKETPLACE, canInstallCodea } from '../../data/codea';
import PageSection from '../layout/PageSection';
import Button from '../ui/Button';
import CodeExample from './CodeExample';
import '../../styles/codea.css';

export default function CodeaHero({ extension = false }: { extension?: boolean }) {
  return (
    <PageSection spacing="sm" innerClassName="codea-split">
      <div>
        <h1 className="oxy-display">
          Codea{extension && <span className="block"> for VS Code</span>}
        </h1>
        <p className="oxy-copy mt-6 text-muted-foreground">
          {extension
            ? 'Chat with Alia beside the file you’re editing. Ask why a function behaves the way it does, then try a change inline.'
            : 'Alia’s coding assistant for VS Code and the terminal. Ask about a function, get a suggestion and check what changes.'}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {extension ? (
            <>
              {canInstallCodea && (
                <Button href={CODEA_MARKETPLACE} responsive>
                  View in Marketplace
                </Button>
              )}
              <Button href="/codea/" variant="outline" responsive>
                Explore Codea
              </Button>
            </>
          ) : (
            <>
              <Button href="/codea/extension/" responsive>
                Codea for VS Code
              </Button>
              <Button href="#terminal" variant="outline" responsive>
                Terminal guide
              </Button>
            </>
          )}
        </div>
      </div>
      <CodeExample kind={extension ? 'clock' : 'badge'} />
    </PageSection>
  );
}
