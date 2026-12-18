import { useState } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import ContourArt from '../brand/ContourArt';
import FaqSection, { FAQ_SURFACE, FaqList } from '../sections/FaqSection';

const principles = [
  { key: 'Human', shape: 'heart' },
  { key: 'Data', shape: 'shield' },
  { key: 'Open', shape: 'book' },
] as const;

export default function HomePrinciples() {
  const { t } = useTranslation();
  const [active, setActive] = useState<(typeof principles)[number]>(principles[0]);
  const [open, setOpen] = useState(true);

  return (
    <FaqSection
      id="principles"
      title={t('home.valuesHeading')}
      className={`partnership-theme ${FAQ_SURFACE}`}
      description={
        <ContourArt className="mx-auto w-44 sm:w-52 lg:ms-0 lg:w-60" shape={active.shape} />
      }
      groups={[
        {
          content: (
            <div className="px-5 py-2">
              <FaqList
                idPrefix="principle"
                items={principles.map(({ key }) => ({
                  value: key,
                  question: t(`home.value${key}Title`),
                  answer: t(`home.value${key}Description`),
                }))}
                value={open ? active.key : undefined}
                onValueChange={(value) => {
                  const next = principles.find(({ key }) => key === value);
                  setOpen(Boolean(next));
                  // Collapsing a row leaves its illustration in place.
                  if (next) setActive(next);
                }}
              />
              <div className="border-t border-input px-1 py-2">
                <Link to="/transparency/manifesto/" className="home-story-link">
                  {t('home.readManifesto')}
                  <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
                </Link>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
