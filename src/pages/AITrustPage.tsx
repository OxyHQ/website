import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import AiSection from '../components/ai/platform/AiSection';
import PageShell from '../components/layout/PageShell';
import Button from '../components/ui/Button';
import { Link } from '../lib/navigation';
import { useTranslation } from '../lib/i18n';
import { trustDocumentLinks, trustIntro, trustStatements, type TrustScope } from '../data/ai/trust';
import '../styles/ai-platform.css';
import '../styles/ai-review.css';

// Each scope has a distinct shape in the index and keeps its own reading surface.
// Links to individual statements remain valid, including from outside the site.
const scopes = [
  { key: 'oxy', label: 'ai.trust.scopeOxy', surface: 'bg-surface' },
  { key: 'route', label: 'ai.trust.scopeRoute', surface: 'bg-background' },
  { key: 'contract', label: 'ai.trust.scopeContract', surface: 'bg-card' },
] as const satisfies ReadonlyArray<{ key: TrustScope; label: string; surface: string }>;

function ScopeMark({ scope }: { scope: TrustScope }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
    >
      {Array.from({ length: 21 }, (_, index) => {
        const angle = index * (180 / 21);
        return (
          <ellipse
            key={angle}
            rx={scope === 'contract' ? 43 - index * 1.2 : 45}
            ry={scope === 'oxy' ? 27 : 14}
            transform={`rotate(${scope === 'route' ? angle / 2 : angle})`}
          />
        );
      })}
    </svg>
  );
}

export default function AITrustPage() {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('ai.trust.seoTitle'),
        description: t('ai.trust.seoDescription'),
        canonicalPath: '/ai/trust',
      }}
      mainClassName="ai-platform flex-1"
    >
      <section className="container ai-split ai-intro">
        <div>
          <h1 className="oxy-display">{t('ai.trust.heroTitle')}</h1>
          <p className="ai-lead">{trustIntro.body}</p>
          <div className="ai-actions">
            <Button href="#documents" responsive>
              {t('ai.trust.documentsHeading')}
            </Button>
          </div>
        </div>
        <nav aria-label={t('ai.sections.trust')} className="ai-scope-index divide-y divide-border">
          {scopes.map(({ key, label }) => (
            <a key={key} href={`#scope-${key}`}>
              <ScopeMark scope={key} />
              <span>{t(label)}</span>
              <RiArrowDownLine width={22} height={22} aria-hidden fill="currentColor" />
            </a>
          ))}
        </nav>
      </section>
      {scopes.map(({ key, label, surface }) => (
        <AiSection
          key={key}
          id={`scope-${key}`}
          heading={t(label)}
          className={`ai-directory ${surface}`}
        >
          <div className="divide-y divide-border">
            {trustStatements
              .filter((statement) => statement.scope === key)
              .map((statement) => (
                <article key={statement.id} id={statement.id} className="py-8 first:pt-0 last:pb-0">
                  <h3 className="text-heading-responsive-sm">
                    <a className="underline-offset-4 hover:underline" href={`#${statement.id}`}>
                      {statement.heading}
                    </a>
                  </h3>
                  <p className="mt-3 text-pretty text-base leading-relaxed md:text-lg">
                    {statement.body}
                  </p>
                  <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                    <span className="font-medium text-primary-text">{t(label)}</span>
                    <span>
                      {t('ai.trust.reviewedBy', {
                        owner: statement.owner,
                        date: statement.reviewBy,
                      })}
                    </span>
                  </p>
                  {statement.id === 'security-contact' && (
                    <Link to="/transparency/legal/security" className="ai-link mt-3">
                      Security{' '}
                      <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
                    </Link>
                  )}
                  {statement.id === 'route-policy' && (
                    <Link to="/ai/models" className="ai-link mt-3">
                      {t('ai.cta.exploreModels')}{' '}
                      <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
                    </Link>
                  )}
                </article>
              ))}
          </div>
        </AiSection>
      ))}
      <AiSection
        id="documents"
        heading={t('ai.trust.documentsHeading')}
        description={t('ai.trust.documentsLead')}
        className="ai-directory ai-policy-links"
      >
        <ul className="divide-y divide-border">
          {trustDocumentLinks.map((document) => (
            <li key={document.href}>
              <Link
                to={document.href}
                className="ai-link w-full justify-between py-5 text-lg md:text-xl"
              >
                {document.label}
                <RiArrowRightLine aria-hidden width={20} height={20} fill="currentColor" />
              </Link>
            </li>
          ))}
        </ul>
        <div className="ai-actions">
          <Button href="/contact/sales?interest=enterprise_platform">
            {t('ai.cta.talkToSales')}
          </Button>
          <Link to="/ai/enterprise" className="ai-link">
            {t('ai.enterprise.seoTitle')}
          </Link>
        </div>
      </AiSection>
    </PageShell>
  );
}
