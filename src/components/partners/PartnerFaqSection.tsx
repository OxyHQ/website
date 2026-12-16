import FaqSection, { type FaqGroup } from '../sections/FaqSection';

const PARTNER_FAQ_GROUPS: readonly FaqGroup[] = [
  {
    title: 'Partner programs',
    items: [
      {
        question: 'What if my project fits more than one program?',
        answer:
          'Send one email to partners@oxy.so and mention the programs that interest you. For example, a coding club could include both its community events and its plans for a course.',
      },
      {
        question: 'What should I include in my proposal?',
        answer:
          'Share a short description, who will use the project and where you need help. A link to a working demo, repository or lesson plan can help us understand the idea.',
      },
      {
        question: 'Can I ask about a technical integration?',
        answer:
          'Yes. Include the Oxy product or SDK, what you want the integration to do and any questions you have about the API.',
      },
    ],
  },
  {
    title: 'Startup Program',
    items: [
      {
        question: 'Who can apply?',
        answer:
          'Early-stage teams can apply. Explain what you are building, who it will serve and how you plan to use Oxy.',
      },
      {
        question: 'How do I send my application?',
        answer:
          'Choose “Apply to the Startup Program” in the program list. The form prepares an email for you to review and send. If your email app does not open, send the details to partners@oxy.so.',
      },
    ],
  },
];

export default function PartnerFaqSection() {
  return (
    <FaqSection
      title="Partner questions"
      groups={PARTNER_FAQ_GROUPS}
      className="partners-theme bg-background py-12 md:py-20"
    />
  );
}
