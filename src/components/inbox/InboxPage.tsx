import { useRef, useState } from 'react';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiCalendarLine } from '@oxy.so/bloom/icons/RiCalendarLine';
import { RiPriceTag3Line } from '@oxy.so/bloom/icons/RiPriceTag3Line';
import { RiTimeLine } from '@oxy.so/bloom/icons/RiTimeLine';
import { ListItem } from '@oxy.so/bloom/list';
import { TextField, TextFieldIcon, TextFieldInput } from '@oxy.so/bloom/text-field';
import { Textarea } from '@oxy.so/bloom/textarea';
import { BRAND_MARKS } from '../../data/brand-assets';
import PageSection from '../layout/PageSection';
import FaqSection from '../sections/FaqSection';
import Button from '../ui/Button';
import './inbosh.css';
import { markBrand } from '../../lib/trademark';

const APP_URL = 'https://inbo.sh/';
const SOURCE_URL = 'https://github.com/OxyHQ/Inbox';

const messages = [
  {
    id: 'weekend',
    name: 'Sam',
    subject: 'See you on Saturday?',
    time: '10:42',
    label: 'Personal',
    body: 'There’s a new café by the river. Want to meet there around ten on Saturday and walk to the market afterwards?',
  },
  {
    id: 'studio',
    name: 'Lena Ortiz',
    subject: 'First print proofs',
    time: '09:15',
    label: 'Work',
    body: 'The proofs are ready. I’ve left both paper samples on your desk. I think the portraits look best on the warmer one.',
  },
  {
    id: 'garden',
    name: 'Community garden',
    subject: 'Seed swap',
    time: 'Mon',
    label: 'Personal',
    body: 'Bring any spare seeds to the greenhouse this Sunday. We have plenty of basil and tomatoes, but we’re still looking for sunflowers.',
  },
  {
    id: 'plans',
    name: 'Alex Kim',
    subject: 'Workshop dates',
    time: 'Mon',
    label: 'Work',
    body: 'I’ve booked the studio for the first two Wednesdays in May. Can you check whether the projector is still there?',
  },
];

const features = [
  {
    title: 'Sort incoming mail',
    text: 'Set a filter to label every receipt as it arrives. Save the search so you can find them all at the end of the month.',
    icon: RiPriceTag3Line,
  },
  {
    title: 'Bring a message back',
    text: 'Snooze a booking confirmation until the day of your trip, or set a reminder to reply after a meeting.',
    icon: RiTimeLine,
  },
  {
    title: 'Choose when to send',
    text: 'Write a reply tonight and schedule it for the start of your colleague’s morning.',
    icon: RiCalendarLine,
  },
];

function focusSubject(node: HTMLHeadingElement | null) {
  node?.focus();
}

function InboxExample() {
  const [query, setQuery] = useState('');
  const [label, setLabel] = useState('All');
  const [selected, setSelected] = useState<(typeof messages)[number] | null>(null);
  const [reply, setReply] = useState('');
  const [preview, setPreview] = useState(false);
  const messageList = useRef<HTMLDivElement>(null);
  const filtered = messages.filter(
    (message) =>
      (label === 'All' || message.label === label) &&
      `${message.name} ${message.subject} ${message.body}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  return (
    <div className="inbosh-sheets relative isolate min-w-0">
      <div className="relative min-h-[27rem] rounded-3xl bg-card p-4 text-card-foreground sm:p-7">
        {selected ? (
          <div>
            <Button
              variant="ghost"
              onClick={() => {
                setSelected(null);
                setReply('');
                setPreview(false);
                requestAnimationFrame(() => {
                  messageList.current
                    ?.querySelector<HTMLElement>(
                      `[data-message="${selected.id}"] :is([role="button"],button)`,
                    )
                    ?.focus();
                });
              }}
            >
              <RiArrowLeftLine width={18} height={18} fill="currentColor" aria-hidden /> Back to
              messages
            </Button>
            <p className="mt-7 text-sm text-muted-foreground">{selected.name} · Sample message</p>
            <h2
              className="mt-2 scroll-mt-44 text-2xl font-semibold tracking-tight"
              tabIndex={-1}
              ref={focusSubject}
            >
              {selected.subject}
            </h2>
            <p className="mt-4 leading-relaxed">{selected.body}</p>
            <form
              className="mt-5 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (reply.trim()) setPreview(true);
              }}
            >
              <Textarea
                label="Try a reply"
                value={reply}
                onValueChange={(next) => {
                  setReply(next);
                  setPreview(false);
                }}
                placeholder="Write an example reply…"
                rows={3}
              />
              <Button type="submit" disabled={!reply.trim()}>
                Preview reply
              </Button>
              {preview && (
                <div className="rounded-xl bg-surface p-4">
                  <p className="mb-1 text-sm font-semibold">You</p>
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{reply}</p>
                </div>
              )}
              <p className="text-sm text-muted-foreground" role="status">
                {preview
                  ? 'Example reply added. No message was sent.'
                  : 'This demo doesn’t send email.'}
              </p>
            </form>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">Inbox</h2>
              <span className="text-sm text-muted-foreground">Interactive demo</span>
            </div>
            <TextField>
              <TextFieldIcon icon={RiSearchLine} />
              <TextFieldInput
                label="Search example messages"
                placeholder="Search sample mail"
                value={query}
                onValueChange={setQuery}
              />
            </TextField>
            <fieldset className="mt-4 mb-2 flex flex-wrap gap-1">
              <legend className="sr-only">Filter sample messages</legend>
              {['All', 'Personal', 'Work'].map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={name === label}
                  onClick={() => setLabel(name)}
                  className="min-h-10 rounded-full px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {name}
                </button>
              ))}
            </fieldset>
            <div className="divide-y divide-border/50" ref={messageList}>
              {filtered.map((message) => (
                <div key={message.id} data-message={message.id}>
                  <ListItem
                    mail={{
                      sender: { name: message.name },
                      subject: message.subject,
                      snippet: message.body,
                      time: message.time,
                      unread: message.id === 'weekend' || message.id === 'studio',
                    }}
                    onPress={() => setSelected(message)}
                  />
                </div>
              ))}
            </div>
            <p
              role="status"
              className={filtered.length ? 'sr-only' : 'py-10 text-muted-foreground'}
            >
              {filtered.length
                ? `${filtered.length} matching messages`
                : 'No matches. Try another search or label.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default function InboxPageContent() {
  return (
    <>
      <PageSection
        className="inbox-theme bg-background text-foreground"
        innerClassName="grid items-center gap-16 lg:grid-cols-2 lg:gap-20"
      >
        <div className="max-lg:mx-auto max-lg:text-center">
          <p className="mb-7 flex items-center gap-3 text-lg font-medium max-lg:justify-center">
            <img src={BRAND_MARKS.inbox} alt="" width={40} height={40} className="rounded-xl" />
            Inbosh by Oxy
          </p>
          <h1 className="font-display text-page tracking-[-0.04em]">
            Email.
            <br />
            Room to think.
          </h1>
          <p className="mt-6 max-w-md text-pretty text-lg leading-relaxed text-muted-foreground max-lg:mx-auto md:text-xl">
            {
              markBrand(
                'Oxy',
                'Read and reply from your Oxy address. Organise your mail across the web and Android.',
              )[0]
            }
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 max-lg:justify-center">
            <Button href={APP_URL} responsive className="shadow-sm">
              Open Inbosh{' '}
              <RiArrowRightUpLine width={17} height={17} fill="currentColor" aria-hidden />
            </Button>
            <a className="oxy-link" href="#inbox-story">
              Explore features
            </a>
          </div>
        </div>
        <InboxExample />
      </PageSection>
      <PageSection
        id="inbox-story"
        className="inbox-theme oxy-anchor bg-card text-card-foreground"
        innerClassName="grid gap-10 md:grid-cols-2 md:items-center md:gap-16"
      >
        <div>
          <h2 className="oxy-title max-w-[14ch]">Mail on your schedule.</h2>
          <div className="inbosh-envelope" aria-hidden="true">
            <div className="inbosh-letter">
              <span className="block h-1/3 w-1/4 bg-primary [mask:url(/images/apps/inbox.svg)_left_center/contain_no-repeat]" />
              <span className="mt-[8%] block h-[4%] w-4/5 rounded-full bg-accent" />
              <span className="mt-[4%] block h-[4%] w-3/5 rounded-full bg-accent" />
            </div>
          </div>
        </div>
        <div className="divide-y divide-border">
          {features.map(({ title, text, icon: Icon }) => (
            <div
              key={title}
              className="oxy-reveal flex gap-4 py-7 first:pt-0 last:pb-0 md:gap-6 md:py-10"
            >
              <span className="mt-1 shrink-0 text-primary-text" aria-hidden="true">
                <Icon width={28} height={28} fill="currentColor" />
              </span>
              <div>
                <h3 className="text-2xl font-medium tracking-tight md:text-3xl">{title}</h3>
                <p className="mt-3 max-w-lg leading-relaxed text-muted-foreground md:text-lg">
                  {text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </PageSection>
      <FaqSection
        title="A few things to know."
        groups={[
          {
            title: 'Inbosh',
            items: [
              {
                question: 'How do I sign in?',
                answer: (
                  <>
                    Open{' '}
                    <a href={APP_URL} className="underline">
                      inbo.sh
                    </a>{' '}
                    and sign in with your Oxy account. Your email address is your Oxy username
                    followed by @oxy.so.
                  </>
                ),
              },
              {
                question: 'Is the example connected to my email?',
                answer:
                  'No. The demo uses sample messages. You can search, open a conversation and preview a reply without sending anything.',
              },
              {
                question: 'What can AI help me with?',
                answer:
                  'Inbosh can summarise a thread, suggest replies or prepare a daily brief. These features send email content to Oxy to generate an answer.',
              },
              {
                question: 'Where can I find the Android app?',
                answer: (
                  <>
                    Download the signed Android APK from{' '}
                    <a href={`${SOURCE_URL}/releases`} className="underline">
                      Inbosh releases on GitHub
                    </a>
                    .
                  </>
                ),
              },
              {
                question: 'Where can I follow development?',
                answer: (
                  <>
                    Read the code for the web and Android apps in the{' '}
                    <a href={SOURCE_URL} className="underline">
                      Inbox repository on GitHub
                    </a>
                    .
                  </>
                ),
              },
            ],
          },
        ]}
        className="inbox-theme bg-background py-12 md:py-20"
      />
      <PageSection
        className="inbox-theme bg-primary text-primary-foreground"
        innerClassName="flex flex-wrap items-center justify-between gap-6"
      >
        <h2 className="oxy-title">Back to your mail.</h2>
        <a
          href={APP_URL}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary-foreground px-6 py-3 font-medium text-primary shadow-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-foreground"
        >
          Open Inbosh <RiArrowRightUpLine width={20} height={20} fill="currentColor" aria-hidden />
        </a>
      </PageSection>
    </>
  );
}
