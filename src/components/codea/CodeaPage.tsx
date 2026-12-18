import { CODEA_SOURCE, canInstallCodea } from '../../data/codea';
import PageSection from '../layout/PageSection';
import SectionHeading from '../layout/SectionHeading';
import Button from '../ui/Button';
import CodeaHero from './CodeaHero';

const commands = [
  ['codea login', 'Sign in with Oxy.'],
  ['codea', 'Start a conversation in your project.'],
  ['codea resume', 'Pick up a previous conversation.'],
];

export default function CodeaPage() {
  return (
    <div className="codea-page">
      <CodeaHero />
      <PageSection id="terminal" tone="surface" innerClassName="codea-split">
        <div>
          <h2 className="oxy-title">Work in the terminal.</h2>
          <p className="oxy-copy mt-(--oxy-heading-gap) text-muted-foreground">
            Open Codea in your project folder. Ask it to read a file, edit a function or run a test.
            The CLI requires Node.js 22 or later.
          </p>
          {canInstallCodea && (
            <Button
              href={`${CODEA_SOURCE}/tree/main/packages/cli#installation`}
              className="mt-(--oxy-action-gap)"
              responsive
            >
              Read the CLI guide
            </Button>
          )}
        </div>
        <dl className="divide-y divide-border">
          {commands.map(([command, description]) => (
            <div key={command} className="oxy-reveal py-6">
              <dt className="text-xl text-primary-text">
                <span aria-hidden="true">$ </span>
                <code dir="ltr">{command}</code>
              </dt>
              <dd className="mt-2 text-lg text-muted-foreground">{description}</dd>
            </div>
          ))}
        </dl>
      </PageSection>
      <PageSection innerClassName="codea-end">
        <SectionHeading
          title="See how Codea works"
          description="The VS Code extension and the terminal assistant share one repository. Follow a chat request from your project to Alia or contribute a change on GitHub."
        />
        <Button href={CODEA_SOURCE} variant="outline" responsive>
          View source on GitHub
        </Button>
      </PageSection>
    </div>
  );
}
