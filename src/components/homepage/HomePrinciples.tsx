import { useId, useState } from 'react';
import ContourArt from '../brand/ContourArt';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import PageSection from '../layout/PageSection';

const principles = [
  { key: 'Human', shape: 'heart' },
  { key: 'Data', shape: 'shield' },
  { key: 'Open', shape: 'book' },
] as const;

export default function HomePrinciples() {
  const { t } = useTranslation();
  const id = useId();
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(true);

  return (
    <PageSection
      id="principles"
      className="home-principles partnership-theme text-foreground"
      innerClassName="principle-layout"
      spacing="none"
    >
      <h2 className="oxy-title">{t('home.valuesHeading')}</h2>
      <ContourArt className="principle-art" shape={principles[active].shape} />
      <div className="principle-copy">
        {principles.map(({ key }, index) => {
          const expanded = open && active === index;
          const panelId = `${id}-${key}`;
          return (
            <div className="principle" key={key}>
              <h3>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => {
                    setOpen(!expanded);
                    setActive(index);
                  }}
                >
                  {t(`home.value${key}Title`)}
                  <span aria-hidden="true" />
                </button>
              </h3>
              <div
                id={panelId}
                className="principle-detail"
                inert={!expanded}
                aria-hidden={!expanded}
              >
                <div>
                  <p>{t(`home.value${key}Description`)}</p>
                </div>
              </div>
            </div>
          );
        })}
        <Link to="/transparency/manifesto/" className="home-story-link">
          {t('home.readManifesto')}
          <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
        </Link>
      </div>
    </PageSection>
  );
}
