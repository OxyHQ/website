import { useState } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import { markBrand } from '../../lib/trademark';
import ContourArt, { type ContourShape } from '../brand/ContourArt';
import './company.css';

type Action = { label: string; to: string; shape: ContourShape };

/** The paths used on the destination documents also preview them here. */
export function CompanyOpening({
  title,
  introduction,
  shape,
  links,
}: {
  title: string;
  introduction: string;
  shape: ContourShape;
  links: [Action, Action];
}) {
  const [hovered, setHovered] = useState<ContourShape>();
  const [focused, setFocused] = useState<ContourShape>();
  const [heading, lead] = markBrand('Oxy', title, introduction);

  return (
    <section className="container company-opening">
      <div>
        <h1 className="oxy-display">{heading}</h1>
        <p className="oxy-copy mt-(--oxy-heading-gap) text-pretty text-muted-foreground">{lead}</p>
        <div className="oxy-actions">
          {links.map((link, index) => (
            <Link
              key={link.to}
              to={link.to}
              onPointerEnter={() => setHovered(link.shape)}
              onPointerLeave={() => setHovered(undefined)}
              onFocus={() => setFocused(link.shape)}
              onBlur={() => setFocused(undefined)}
              className={index === 0 ? 'company-primary' : 'company-link'}
            >
              {link.label}
              {index === 1 && (
                <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
              )}
            </Link>
          ))}
        </div>
      </div>
      <ContourArt shape={hovered ?? focused ?? shape} className="company-emblem" />
    </section>
  );
}

/** The same photograph and interview excerpt as the founder's profile on Company. */
export function FounderQuote({ team = false }: { team?: boolean }) {
  const { t } = useTranslation();
  return (
    <figure id="quote" className="container company-founder">
      <img
        src="/images/landing/founder-quote.jpg"
        alt="Nate Isern Álvarez"
        width={2752}
        height={1536}
        className="w-full rounded-3xl"
        loading="lazy"
        decoding="async"
      />
      <figcaption className="oxy-reveal">
        <blockquote lang="en" className="text-subtitle text-pretty font-medium tracking-tight">
          “I built a lot of infrastructure. Now I need to build the human structure around it.”
        </blockquote>
        <p className="mt-(--oxy-heading-gap) font-medium">Nate Isern Álvarez</p>
        <p className="text-muted-foreground">Creator and founder of Oxy</p>
        <Link className="company-link mt-3" to={team ? '/company/#history' : '/company/team/'}>
          {team ? t('home.faqGroupAbout') : t('home.buildLinkTeam')}
          <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
        </Link>
      </figcaption>
    </figure>
  );
}
