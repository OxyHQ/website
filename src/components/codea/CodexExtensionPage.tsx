import { CODEA_SOURCE } from '../../data/codea';
import PageSection from '../layout/PageSection';
import SectionHeading from '../layout/SectionHeading';
import Button from '../ui/Button';
import CodeaHero from './CodeaHero';

const steps = [
  {
    title: 'Open Codea',
    body: (
      <>
        Find <strong>Codea by Alia</strong> in the VS Code Extensions view. Open the Command Palette
        and run <code>Codea: Sign In</code> to connect your account.
      </>
    ),
  },
  {
    title: 'Ask about your file',
    body: (
      <>
        Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>A</kbd> to open Codea Chat. On a Mac, use{' '}
        <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>. Try asking what makes a particular test fail.
      </>
    ),
  },
  {
    title: 'Review your changes',
    body: (
      <>
        Check the suggested edits and run your tests. Once you’re ready, use{' '}
        <code>Codea: Generate Commit Message</code> to draft a summary.
      </>
    ),
  },
];

export default function CodeaExtensionPage() {
  return (
    <div className="codea-page">
      <CodeaHero extension />
      <PageSection tone="surface" innerClassName="codea-split">
        <h2 className="oxy-title self-start">From a question to a commit.</h2>
        <ol className="divide-y divide-border">
          {steps.map(({ title, body }, index) => (
            <li
              key={title}
              className="oxy-reveal flex items-baseline gap-4 py-7 first:pt-0 sm:gap-8"
            >
              <span className="font-mono text-primary-text" aria-hidden="true">
                0{index + 1}
              </span>
              <div>
                <h3 className="text-heading-responsive-sm">{title}</h3>
                <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </PageSection>
      <PageSection innerClassName="codea-end">
        <SectionHeading
          title="Where does my code go?"
          description="The extension sends code to Alia for processing. Check the extension’s documentation before using it with a private project."
        />
        <Button
          variant="outline"
          responsive
          href={`${CODEA_SOURCE}/tree/main/packages/vscode#privacy--security`}
        >
          Read the extension guide
        </Button>
      </PageSection>
    </div>
  );
}
