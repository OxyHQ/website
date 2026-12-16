import { useEffect } from 'react';
import { useDialogControl } from '@oxy.so/bloom/dialog';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiBookReadLine } from '@oxy.so/bloom/icons/RiBookReadLine';
import { RiCodeLine } from '@oxy.so/bloom/icons/RiCodeLine';
import { RiTeamLine } from '@oxy.so/bloom/icons/RiTeamLine';
import { RiRocket2Line } from '@oxy.so/bloom/icons/RiRocket2Line';
import PageSection from '../layout/PageSection';
import StartupProgramDialog from './StartupProgramDialog';

const PROGRAMS = [
  {
    title: 'Source-available projects',
    icon: RiCodeLine,
    color: 'text-primary-text',
    description: 'Maintain an SDK or build a connector that brings Oxy into another tool.',
    action: 'Discuss an integration',
  },
  {
    title: 'Communities',
    icon: RiTeamLine,
    color: 'text-secondary-text',
    description: 'Organise a local meetup or a contributor group around an Oxy project.',
    action: 'Share a community project',
  },
  {
    title: 'Education',
    icon: RiBookReadLine,
    color: 'text-[var(--chart-3-active)]',
    description: 'Use Oxy source code to teach a class about identity, privacy or building apps.',
    action: 'Propose a workshop',
  },
  {
    title: 'Startup Program',
    icon: RiRocket2Line,
    color: 'text-tertiary-text',
    description: 'Tell us about your early-stage product and where you need technical guidance.',
    action: 'Apply to the Startup Program',
    startup: true,
  },
];

export default function PartnerProgramsGrid() {
  const startupProgramControl = useDialogControl();

  useEffect(() => {
    let frame: number;
    const openFromHash = () => {
      cancelAnimationFrame(frame);
      if (window.location.hash !== '#startup-program') return;
      frame = window.requestAnimationFrame(() => startupProgramControl.open());
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => {
      window.removeEventListener('hashchange', openFromHash);
      cancelAnimationFrame(frame);
    };
  }, [startupProgramControl]);

  return (
    <PageSection
      id="programs"
      className="scroll-mt-[var(--site-header-occlusion-bottom)] bg-background text-foreground"
      innerClassName="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12"
    >
      <h2 className="oxy-title max-w-[14ch] self-start lg:sticky lg:top-[calc(var(--site-header-occlusion-bottom)+4rem)]">
        Find your program.
      </h2>
      <div className="divide-y divide-border">
        {PROGRAMS.map(({ title, icon: Icon, color, description, action, startup }) => {
          const linkClass =
            'group mt-2 inline-flex min-h-11 items-center gap-3 rounded-sm text-start font-medium text-primary-text hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
          const label = (
            <>
              {action}
              <span
                aria-hidden
                className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
              >
                <RiArrowRightLine width={18} height={18} fill="currentColor" />
              </span>
            </>
          );
          return (
            <section
              key={title}
              className="oxy-reveal flex items-start gap-4 py-7 first:pt-0 last:pb-0 sm:gap-7"
            >
              <span className={`mt-1 shrink-0 ${color}`} aria-hidden>
                <Icon width={32} height={32} fill="currentColor" />
              </span>
              <div>
                <h3 className="text-2xl font-medium tracking-tight sm:text-3xl">{title}</h3>
                <p className="mt-3 max-w-lg leading-relaxed text-muted-foreground md:text-lg">
                  {description}
                </p>
                {startup ? (
                  <button
                    type="button"
                    className={linkClass}
                    aria-haspopup="dialog"
                    onClick={() => startupProgramControl.open()}
                  >
                    {label}
                  </button>
                ) : (
                  <a href="#become-a-partner" className={linkClass}>
                    {label}
                  </a>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <StartupProgramDialog control={startupProgramControl} />
    </PageSection>
  );
}
