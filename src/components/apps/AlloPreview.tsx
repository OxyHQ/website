import { ListItem } from '@oxy.so/bloom/list';
import { MessageBubble } from '@oxy.so/bloom/message-bubble';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiLockLine } from '@oxy.so/bloom/icons/RiLockLine';
import { BloomColorScope } from '@oxy.so/bloom/theme';
import { AppRail } from './AppRail';

const chats = [
  { name: 'Sam', preview: { text: 'See you there!' }, time: '10:20', unreadCount: 1 },
  { name: 'Lena', preview: { text: 'The prints are ready.' }, time: '09:45' },
  { name: 'Max', preview: { text: 'Thanks for the photos!' }, time: 'Mon' },
  { name: 'Noah', preview: { text: 'How was the hike?' }, time: 'Mon' },
];

// Compose the preview from the Bloom controls used for messages and conversation
// lists, with local examples only. These are not screenshots of a real account.
export default function AlloPreview() {
  return (
    <BloomColorScope colorPreset="green" style={{ display: 'contents' }}>
      <AppRail
        title="App preview"
        className="xs:auto-cols-[21rem] lg:auto-cols-[calc((100%-2.5rem)/3)]"
      >
        <li className="rounded-3xl bg-surface px-4 pt-7 text-foreground sm:px-6">
          <h3 className="mb-6 text-center text-xl font-semibold tracking-tight">
            Your conversations
          </h3>

          <div className="rounded-t-3xl bg-card pt-5 pb-6 text-card-foreground">
            <p className="px-5 pb-3 text-xl font-bold">Chats</p>
            {chats.map((chat) => (
              <ListItem key={chat.name} conversation={chat} />
            ))}
          </div>
        </li>
        <li className="flex flex-col rounded-3xl bg-muted px-4 pt-7 text-foreground sm:px-6">
          <h3 className="mb-6 text-center text-xl font-semibold tracking-tight">
            Private messages
          </h3>

          <div className="flex-1 space-y-3 rounded-t-3xl bg-card px-3 pt-5 pb-6">
            <p className="text-center font-semibold">Sam</p>
            <p className="mb-6 flex items-center justify-center gap-1 text-center text-xs text-muted-foreground">
              <RiLockLine width={14} height={14} fill="currentColor" aria-hidden /> End-to-end
              encrypted
            </p>
            <MessageBubble direction="incoming" text="Want to go for a walk?" time="10:15" />
            <MessageBubble
              direction="outgoing"
              text="Let’s meet by the river at eleven."
              time="10:18"
              status="read"
            />
            <MessageBubble direction="incoming" text="See you there!" time="10:20" />
          </div>
        </li>
        <li className="flex flex-col rounded-3xl bg-surface px-4 pt-7 text-foreground sm:px-6">
          <h3 className="mb-6 text-center text-xl font-semibold tracking-tight">
            Choose who can write
          </h3>
          <div className="flex-1 rounded-t-3xl bg-card px-5 pt-5 pb-6">
            <p className="pb-3 text-lg font-semibold">Who can message you</p>
            <ul className="divide-y divide-border text-sm">
              <li className="py-4">Everyone</li>
              <li className="flex items-center justify-between gap-2 py-4 font-medium text-primary-text">
                People you follow{' '}
                <RiCheckLine width={20} height={20} fill="currentColor" aria-hidden />
                <span className="sr-only">Selected</span>
              </li>
              <li className="py-4">Nobody</li>
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">
              Only people you follow can start a chat with you.
            </p>
          </div>
        </li>
      </AppRail>
    </BloomColorScope>
  );
}
