import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { Link } from '../../../lib/navigation';
import { ctaIntentFor } from '../../../lib/ai/availability';
import { useTranslation } from '../../../lib/i18n';
import AvailabilityBadge from './AvailabilityBadge';
import type { AiService } from '../../../data/ai/taxonomy';
import { BRAND_MARKS } from '../../../data/brand-assets';

/** Alia Models links to the release feed, never to its own anchor or a sales form. */
export default function ServiceCard({ service }: { service: AiService }) {
  const { t } = useTranslation();
  const intent = ctaIntentFor(service.availability);
  const href =
    intent === 'request_access' && service.salesInterest
      ? `/contact/sales?interest=${service.salesInterest}`
      : intent === 'join_waitlist'
        ? '/newsroom'
        : service.href;
  const icon = service.key === 'codea' ? '/images/apps/codea.png' : BRAND_MARKS[service.key];
  const title = (
    <>
      {icon && <img src={icon} width={46} height={46} alt="" className="rounded-xl" />}
      <span>{service.name}</span>
      <RiArrowRightLine aria-hidden width={22} height={22} fill="currentColor" />
    </>
  );

  return (
    <article id={service.key} className="py-7">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="text-heading-responsive-sm">
          <Link to={intent === 'request_access' ? service.href : href} className="ai-link">
            {title}
          </Link>
        </h3>
        <AvailabilityBadge availability={service.availability} />
      </div>
      <p className="mt-3 max-w-xl text-pretty text-base leading-body text-muted-foreground md:text-lg">
        {service.key === 'alia'
          ? t('one.aliaBody')
          : service.key === 'codea'
            ? t('codea.heroTitle')
            : service.summary}
      </p>
      {intent === 'request_access' && (
        <Link className="ai-link mt-2" to={href}>
          {t('ai.cta.requestAccess')}
          <span className="sr-only">{` · ${service.name}`}</span>
        </Link>
      )}
    </article>
  );
}
