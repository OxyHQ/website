import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { GemieChatSheet, type GemieChatSheetRef } from '@gemies/sdk/text';
import { useComposerDraftStore } from '@gemies/sdk/runtime';
import { useTranslation } from '../../lib/i18n';
import { SUPPORT_API_URL, SUPPORT_EMAIL, SUPPORT_GEMIE } from '../../lib/support';
import { type SupportConversation, visitorCredential } from '../../lib/support-visitor';
import SupportChallengeHost from './SupportChallengeHost';

/** One press of a support entry point. */
export interface SupportOpening {
  id: number;
  /** The visitor's session it opens on, or `null` for the page's signed-in Oxy session. */
  visitorSession: number | null;
  draft?: string;
}

/** The composer of an empty support chat (the SDK's `useNewChatDraftTarget`). */
const DRAFT_TARGET = `surface:support:${SUPPORT_GEMIE.agentId}`;

/** Leaves `text` in the chat's composer, after anything the person had already written there. */
function leaveDraft(text: string) {
  const store = useComposerDraftStore.getState();
  const written = store.drafts[DRAFT_TARGET]?.text.trim() ?? '';
  if (written.endsWith(text.trim())) return;
  store.setText(store.address(DRAFT_TARGET), written ? `${written}\n\n${text}` : text);
}

/**
 * The Gemies dialog as Oxy's support desk. In its own module so the SDK stays out of the entry
 * chunk, like Ask Gemies. Text only: `@gemies/sdk/text`.
 */
export default function SupportSheet({
  opening,
  onRequestPerson,
}: {
  opening: SupportOpening;
  onRequestPerson: (conversation: SupportConversation) => void;
}) {
  const { t, locale } = useTranslation();
  const { pathname } = useLocation();
  const ref = useRef<GemieChatSheetRef>(null);

  useEffect(() => {
    if (opening.draft) leaveDraft(opening.draft);
    ref.current?.present();
  }, [opening]);

  const { name } = SUPPORT_GEMIE;
  return (
    <GemieChatSheet
      // Another session is another visitor to the server: nothing of the last one carries over.
      key={opening.visitorSession}
      ref={ref}
      apiUrl={SUPPORT_API_URL}
      clientContext={pathname}
      support={{
        ...SUPPORT_GEMIE,
        onRequestHuman: onRequestPerson,
        footer: (
          <div className="flex flex-col items-center gap-2 text-center text-sm">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-muted-foreground underline underline-offset-4"
            >
              {t('supportChat.emailUs', { email: SUPPORT_EMAIL })}
            </a>
            <SupportChallengeHost />
          </div>
        ),
        ...(opening.visitorSession === null ? {} : { credential: visitorCredential(locale) }),
      }}
      welcomeGreeting={t('supportChat.greeting', { name })}
      labels={{
        locale,
        placeholder: () => t('supportChat.placeholder'),
        composerMessage: t('supportChat.message'),
        composerSend: t('supportChat.send'),
      }}
    />
  );
}
