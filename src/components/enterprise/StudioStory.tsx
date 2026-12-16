import { ListItem } from '@oxy.so/bloom/list';
import { MessageBubble } from '@oxy.so/bloom/message-bubble';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { BRAND_MARKS } from '../../data/brand-assets';
import { Link } from '../../lib/navigation';
import { BrandScope } from '../../theme/BrandScope';
import MentionPostCard from '../mention/MentionPostCard';
import ScrollChapters from '../sections/ScrollChapters';

// The print that the example team works on reappears with the invitation.
export function StudioPrint() {
  return (
    <div className="studio-print" aria-hidden="true" dir="ltr">
      <div>
        <span>Paper Works</span>
        <span>
          Saturday
          <br />
          12 – 5 pm
        </span>
      </div>
      <svg viewBox="0 0 320 200" aria-hidden="true" fill="currentColor">
        {Array.from({ length: 17 }, (_, index) => {
          const x = 28 + index * 16.5;
          return (
            <ellipse
              key={x}
              cx={x}
              cy="100"
              rx="8"
              ry="95"
              transform={`rotate(${(index - 8) * 1.6} ${x} 100)`}
            />
          );
        })}
        <circle cx="160" cy="100" r="67" fill="var(--studio-paper)" />
      </svg>
      <span>Open studio</span>
    </div>
  );
}

const scenes = [
  {
    title: 'Check the delivery',
    name: 'Inbosh',
    href: '/inbox',
    mark: BRAND_MARKS.inbox,
    description:
      'The paper mill confirms a Thursday delivery. Forward the email from Inbosh so everyone on the print run knows when to start.',
    theme: 'inbox-theme',
    example: (
      <>
        <p className="px-4 pt-4 pb-2 text-lg font-semibold">Inbox</p>
        <ListItem
          mail={{
            sender: { name: 'Riverside Mill' },
            subject: 'Your paper is on its way',
            snippet: 'See you Thursday at ten.',
            time: '09:15',
            unread: true,
          }}
        />
        <ListItem
          mail={{
            sender: { name: 'Lena' },
            subject: 'Open studio',
            snippet: 'I’ve attached the proofs.',
            time: '08:49',
          }}
        />
      </>
    ),
  },
  {
    title: 'Agree on a time',
    name: 'Allo',
    href: '/apps/allo',
    mark: BRAND_MARKS.allo,
    description:
      'Lena can run the first print demonstration. Check the time with her privately in Allo before adding it to the invitation.',
    theme: 'allo-theme',
    example: (
      <div className="space-y-3 p-4">
        <p className="text-center font-semibold">Lena</p>
        <MessageBubble
          direction="outgoing"
          text="Can you run the press at noon?"
          time="09:28"
          status="read"
        />
        <MessageBubble direction="incoming" text="Yes! I’ll bring the blue ink." time="09:31" />
      </div>
    ),
  },
  {
    title: 'Invite the neighborhood',
    name: 'Mention',
    href: '/mention',
    mark: BRAND_MARKS.mention,
    description:
      'Share the opening hours on Mention. Neighbors can reply to the post and pass the invitation on to friends.',
    theme: 'mention-theme',
    example: (
      <MentionPostCard
        post={{
          name: 'Paper Works',
          handle: 'paperworks',
          time: '1m',
          text: 'Open studio this Saturday from 12 to 5. Come pull a print with Lena at noon!',
        }}
      />
    ),
  },
];

export default function StudioStory() {
  return (
    <section id="open-studio" className="ai-band bg-card">
      <div className="container">
        <header className="mb-10 md:mb-16">
          <h2 className="ai-title">Behind an open studio</h2>
          <p className="ai-lead">
            Imagine a small print shop opening its doors on Saturday. Here’s how the team could plan
            the day with one Oxy account per person.
          </p>
        </header>
        <ScrollChapters
          chapters={scenes.map((scene) => ({
            title: scene.title,
            body: (
              <>
                <p>{scene.description}</p>
                <Link to={scene.href} className="ai-link mt-4">
                  <img src={scene.mark} alt="" width={32} height={32} className="rounded-lg" />
                  {scene.name}{' '}
                  <RiArrowRightLine aria-hidden width={20} height={20} fill="currentColor" />
                </Link>
              </>
            ),
            artwork: (
              <div className={`studio-scene ${scene.theme}`} inert dir="ltr">
                <StudioPrint />
                <BrandScope className={scene.theme}>
                  <div className="studio-sample">{scene.example}</div>
                </BrandScope>
              </div>
            ),
          }))}
        />
      </div>
    </section>
  );
}
