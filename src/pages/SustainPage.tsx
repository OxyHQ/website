import { RiMegaphoneLine } from '@oxy.so/bloom/icons/RiMegaphoneLine';
import { RiMoneyDollarCircleLine } from '@oxy.so/bloom/icons/RiMoneyDollarCircleLine';
import { RiSparklingLine } from '@oxy.so/bloom/icons/RiSparklingLine';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import Button from '../components/ui/Button';
import DotPattern from '../components/ui/DotPattern';
import KeepUpToDateSection from '../components/sections/KeepUpToDateSection';
import { usePage, type PageSection } from '../api/hooks';
import { sectionContent, sectionHeading, sectionSubheading } from '../lib/cmsSections';
import { AnimatedTitle } from '../components/ui/AnimatedTitle';
import { useTranslation, DEFAULT_LOCALE } from '../lib/i18n';
import { markBrand } from '../lib/trademark';
import { DashedHLine, DashedVLines } from '../components/ui/GridDecoration';

/* ──────────────────────────────────────────────
 * /sustain
 *
 * Public page on how Oxy is funded. Backed by the CMS
 * `pages/sustain` document. Every section falls back to constant
 * copy when the CMS document is missing or the relevant section
 * hasn't been populated, so the page renders identically on fresh
 * databases.
 *
 * Layout follows the canonical CompanyArticlePage / CompanyPage patterns:
 *   container > > grid grid-cols-12 > col-span-full
 * Dashed rule helpers match CompanyPage.
 * ──────────────────────────────────────────── */

interface Commitment {
  title: string;
  description: string;
}

const DONATE_URL = 'https://opencollective.com/oxy';

/* ── CMS helpers (mirrors CompanyArticlePage) ── */

/** A heading ends in one full stop, whether or not its text already has it. */
function withFullStop(heading: string): string {
  return /[.!?]$/.test(heading) ? heading : `${heading}.`;
}

/**
 * Parse a "commitment" section's items into strongly-typed Commitment objects.
 * Falls back to the provided defaults if the section is missing or its items
 * don't contain at least a title. Items on the server are stored as Mixed so
 * extra fields (`title`, `description`) arrive as `unknown` — narrow them
 * with runtime guards, never with `as any`.
 */
function parseCommitments(sections: PageSection[], fallback: Commitment[]): Commitment[] {
  const section = sections.find((s) => s.type === 'commitment');
  const rawItems = section?.items ?? [];
  const parsed: Commitment[] = [];
  for (const item of rawItems) {
    const title = typeof item.title === 'string' ? item.title : '';
    const description = typeof item.description === 'string' ? item.description : '';
    if (title.length > 0) parsed.push({ title, description });
  }
  return parsed.length > 0 ? parsed : fallback;
}

/* ── Page ── */

export default function SustainPage() {
  const { t, locale } = useTranslation();
  const { data: pageData } = usePage('sustain');
  // The CMS document is English: another locale reads its own dictionary.
  const sections = locale === DEFAULT_LOCALE ? (pageData?.sections ?? []) : [];

  const heroBadge = sectionContent(sections, 'hero', t('sustain.heroBadge'));
  const heroTitle = sectionHeading(sections, 'hero', t('sustain.heroTitle'));
  const heroSubtitle = sectionSubheading(sections, 'hero', t('sustain.heroSubtitle'));
  const [markedHeroTitle, markedHeroSubtitle] = markBrand('Oxy', heroTitle, heroSubtitle);

  const commitmentHeading = withFullStop(
    sectionHeading(sections, 'commitment', t('sustain.commitmentHeading')),
  );
  const commitmentSubheading = sectionSubheading(
    sections,
    'commitment',
    t('sustain.commitmentSubheading'),
  );
  const commitments = parseCommitments(
    sections,
    [1, 2, 3, 4, 5, 6].map((n) => ({
      title: t(`sustain.commitment${n}Title`),
      description: t(`sustain.commitment${n}Body`),
    })),
  );

  const whyHeading = sectionHeading(sections, 'why', t('sustain.whyHeading'));
  const whyContent = sectionContent(
    sections,
    'why',
    [t('sustain.whyP1'), t('sustain.whyP2'), t('sustain.whyP3')].join('\n\n'),
  );
  const whyParagraphs = whyContent
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const helpHeading = sectionHeading(sections, 'help', t('sustain.helpHeading'));
  const helpContent = sectionContent(sections, 'help', t('sustain.helpContent'));
  const helpParagraphs = helpContent
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const ctaHeading = withFullStop(sectionHeading(sections, 'cta', t('sustain.ctaHeading')));
  const ctaSubheading = sectionSubheading(sections, 'cta', t('sustain.ctaSubheading'));

  return (
    <div className="flex min-h-screen max-w-screen flex-col overflow-x-clip bg-background">
      <SEO
        title={t('sustain.seoTitle')}
        description={t('sustain.seoDescription')}
        canonicalPath="/sustain"
      />
      <Navbar />
      <main>
        {/* ═══ Hero ═══ */}
        <section className="container">
          <div>
            <div className="relative overflow-hidden">
              <DotPattern id="sustain-hero-dots" className="opacity-40 dark:opacity-20" />
              <header className="relative grid grid-cols-12 pt-40 pb-20 max-xl:pt-30 max-xl:pb-16 max-lg:pt-25 max-lg:pb-15 justify-items-center">
                <div className="col-span-full flex flex-col items-center gap-4 text-center">
                  <div className="mb-6 inline-block w-fit rounded-[13px] border border-border bg-background px-3 py-1.5 font-medium text-sm leading-label text-foreground">
                    {heroBadge}
                  </div>
                  <AnimatedTitle
                    as="h1"
                    className="max-w-[18em] text-balance text-heading-responsive-lg"
                  >
                    {markedHeroTitle}
                  </AnimatedTitle>
                  <p className="mt-4 max-w-2xl text-balance text-lg text-foreground lg:text-xl">
                    {markedHeroSubtitle}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <Button variant="primary" responsive href="/one">
                      {t('sustain.subscribeToPlan')}
                    </Button>
                    <Button
                      variant="outline"
                      responsive
                      href={DONATE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t('sustain.makeDonation')}
                    </Button>
                  </div>
                </div>
              </header>
            </div>
          </div>
        </section>

        {/* ═══ Why this page exists ═══ */}
        <section className="container">
          <div>
            <DashedHLine />
            <div className="grid grid-cols-12">
              <div className="col-span-full py-20 max-lg:py-16">
                <div className="mx-auto max-w-2xl">
                  <h2 className="text-heading-responsive-sm">{whyHeading}</h2>
                  <div className="mt-6 flex flex-col gap-5 text-lg leading-relaxed text-muted-foreground">
                    {whyParagraphs.map((paragraph, idx) => (
                      <p key={idx} className="text-pretty">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <DashedHLine />
          </div>
        </section>

        {/* ═══ Our commitment ═══ */}
        <section className="container">
          <div>
            <DashedVLines height="h-10" />

            <header className="grid grid-cols-12 pt-20 pb-12 max-lg:pt-16 max-lg:pb-10 justify-items-start">
              <div className="col-span-full max-w-[24em] text-pretty text-heading-responsive-sm text-start mix-blend-multiply dark:mix-blend-screen">
                <h2 className="text-pretty inline">{commitmentHeading}</h2>{' '}
                <p className="inline text-pretty font-medium text-muted-foreground">
                  {commitmentSubheading}
                </p>
              </div>
            </header>

            <DashedVLines />

            {/* Pixel-gap card grid with diagonal stripe background */}
            <div className="relative grid grid-cols-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 text-border/30"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(125deg, transparent, transparent 6px, currentColor 6px, currentColor 7px)',
                }}
              />
              <div className="relative col-span-full grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 lg:grid-cols-3">
                {commitments.map((commitment, idx) => (
                  <div key={commitment.title} className="bg-background p-8 lg:p-10">
                    <span className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className="mt-4 text-lg font-medium text-foreground">{commitment.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {commitment.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <DashedVLines height="h-21 md:h-40" />
          </div>
        </section>

        {/* ═══ How you can help ═══ */}
        <section className="container">
          <div>
            <DashedHLine />
            <div className="grid grid-cols-12">
              <div className="col-span-full py-20 max-lg:py-16">
                <div className="mx-auto max-w-2xl">
                  <h2 className="text-heading-responsive-sm">{helpHeading}</h2>
                  <div className="mt-6 flex flex-col gap-5 text-lg leading-relaxed text-muted-foreground">
                    {helpParagraphs.map((paragraph, idx) => (
                      <p key={idx} className="text-pretty">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="mt-12 grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-3">
                  <div className="flex flex-col bg-background p-8 lg:p-10">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <RiSparklingLine width={24} height={24} fill="currentColor" aria-hidden />
                    </span>
                    <h3 className="mt-6 text-lg font-medium text-foreground">
                      {t('sustain.subscribeTitle')}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {t('sustain.subscribeBody')}
                    </p>
                    <span className="mt-6 inline-flex">
                      <Button variant="outline" href="/one">
                        {t('sustain.viewPlans')}
                      </Button>
                    </span>
                  </div>
                  <div className="flex flex-col bg-background p-8 lg:p-10">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <RiMoneyDollarCircleLine
                        width={24}
                        height={24}
                        fill="currentColor"
                        aria-hidden
                      />
                    </span>
                    <h3 className="mt-6 text-lg font-medium text-foreground">
                      {t('sustain.donateTitle')}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {t('sustain.donateBody')}
                    </p>
                    <span className="mt-6 inline-flex">
                      <Button
                        variant="outline"
                        href={DONATE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t('sustain.donateNow')}
                      </Button>
                    </span>
                  </div>
                  <div className="flex flex-col bg-background p-8 lg:p-10">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <RiMegaphoneLine width={24} height={24} fill="currentColor" aria-hidden />
                    </span>
                    <h3 className="mt-6 text-lg font-medium text-foreground">
                      {t('sustain.spreadTitle')}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {t('sustain.spreadBody')}
                    </p>
                    <span className="mt-6 inline-flex">
                      <Button variant="outline" href="/referrals">
                        {t('sustain.referralProgram')}
                      </Button>
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <DashedHLine />
          </div>
        </section>

        {/* ═══ CTA ═══ */}
        <section className="container">
          <div>
            <DashedVLines height="h-10" />
            <div className="grid grid-cols-12">
              <div className="col-span-full py-20 max-lg:py-16">
                <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
                  <AnimatedTitle as="h2" className="text-balance text-heading-responsive-md">
                    {ctaHeading}
                  </AnimatedTitle>
                  <p className="max-w-xl text-pretty text-muted-foreground">{ctaSubheading}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                    <Button variant="primary" responsive href="/one">
                      {t('sustain.subscribe')}
                    </Button>
                    <Button
                      variant="outline"
                      responsive
                      href={DONATE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t('sustain.donate')}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ Keep up to date ═══ */}
        <KeepUpToDateSection />
      </main>
      <Footer />
    </div>
  );
}
