import FaqSection from '../sections/FaqSection';
import StructuredData from '../StructuredData';
import { faqPage } from '../../lib/structuredData';
import { MENTION_SENTENCE } from './copy';

const MENTION_FAQ_GROUPS = [
  {
    title: 'About Mention',
    items: [
      {
        question: 'What is Mention?',
        answer: `${MENTION_SENTENCE}. You can follow people, share posts, photos, videos and polls, and join conversations on the web and on Android.`,
      },
      {
        question: 'How is Mention different from other social networks?',
        answer:
          'Mention is a social network connected to the Fediverse and Bluesky, so your conversations reach beyond Mention itself. You sign in with your Oxy account, and your feed shows the people and topics you choose.',
      },
      {
        question: "Is Mention's code public?",
        answer:
          "Yes. Mention's code is public under the Breathe License 1.0, a source-available license.",
      },
    ],
  },
  {
    title: 'Identity and control',
    items: [
      {
        question: 'Do I own my Mention identity?',
        answer:
          'Yes. Mention uses Oxy identity so your account belongs to you and can connect across the ecosystem without being locked to one platform.',
      },
      {
        question: 'Can I choose my own Mention link?',
        answer:
          'Yes. Claim a unique mention.org link and use it as a portable address for your public presence.',
      },
      {
        question: 'Can I leave Mention with my data?',
        answer:
          'Oxy favours open protocols and portability, so leaving should not mean losing the identity and relationships you built.',
      },
    ],
  },
  {
    title: 'Community and access',
    items: [
      {
        question: 'How do I join Mention?',
        answer:
          'Create or use your Oxy account and start from the Mention experience. You can join conversations, follow people and share your own posts.',
      },
      {
        question: 'How does Mention handle moderation?',
        answer:
          'Mention is built for community-led participation with clear rules and tools that help people shape the spaces they share.',
      },
      {
        question: 'Can I connect Mention with other services?',
        answer:
          'Yes. Mention is connected to the Fediverse over ActivityPub, so you can follow and reply to people on Mastodon and other Fediverse servers, and Bluesky posts and profiles are bridged in too.',
      },
    ],
  },
] as const;

export default function MentionFAQ() {
  return (
    <>
      <StructuredData data={faqPage(MENTION_FAQ_GROUPS)} />
      <FaqSection
        title="Frequently asked questions"
        groups={MENTION_FAQ_GROUPS}
        className="mention-theme flex min-h-[100svh] items-center bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
      />
    </>
  );
}
