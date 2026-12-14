import FaqSection from '../sections/FaqSection';
import StructuredData from '../StructuredData';
import { faqPage } from '../../lib/structuredData';
import { useTranslation } from '../../lib/i18n';

/** The nine questions, three to a group, as the `mentionPage.faq{n}…` keys number them. */
const GROUPS = [
  { titleKey: 'faqAboutTitle', questions: [1, 2, 3] },
  { titleKey: 'faqIdentityTitle', questions: [4, 5, 6] },
  { titleKey: 'faqCommunityTitle', questions: [7, 8, 9] },
] as const;

export default function MentionFAQ() {
  const { t } = useTranslation();
  const groups = GROUPS.map(({ titleKey, questions }) => ({
    title: t(`mentionPage.${titleKey}`),
    items: questions.map((n) => ({
      question: t(`mentionPage.faq${n}Question`),
      answer: t(`mentionPage.faq${n}Answer`),
    })),
  }));
  return (
    <>
      <StructuredData data={faqPage(groups)} />
      <FaqSection
        title={t('mentionPage.faqTitle')}
        groups={groups}
        className="mention-theme flex min-h-[100svh] items-center bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
      />
    </>
  );
}
