import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@oxy.so/services/ui/client';
import { Fab } from '@oxy.so/bloom/fab';
import { openHref } from '@oxy.so/bloom/hooks';
import { RiChat3Line } from '@oxy.so/bloom/icons/RiChat3Line';
import { isFairCoinHost } from '../../lib/host';
import { useTranslation } from '../../lib/i18n';
import { SUPPORT_EMAIL, SUPPORT_GEMIE, isSupportDisabledPath } from '../../lib/support';
import { SupportContext } from '../../lib/support-context';
import { type SupportConversation, ensureVisitorSession } from '../../lib/support-visitor';
import SupportChallengeHost from './SupportChallengeHost';
import type { SupportOpening } from './SupportSheet';

const loadSheet = () => import('./SupportSheet');
const loadPersonDialog = () => import('./SupportPersonDialog');
const SupportSheet = lazy(loadSheet);
const SupportPersonDialog = lazy(loadPersonDialog);

/** How long an opening waits for the page to know who is signed in. */
const AUTH_TIMEOUT_MS = 20_000;
const ACTIVATION_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'keydown',
  'scroll',
  'touchstart',
];

/**
 * Support on every page: the launcher, the Gemies dialog opened on Oxana, and `useSupport` for the
 * /help composer. Never on the FairCoin host or under /admin. A signed-in person sees the launcher
 * at once; a visitor after the first sign of intent. The SDK, Cloudflare's check and the visitor's
 * session are asked for only when somebody opens the chat.
 */
export default function SupportMessenger({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { t, locale } = useTranslation();
  const { isAuthenticated, isAuthResolved } = useAuth();
  const disabled = isSupportDisabledPath(pathname, isFairCoinHost());
  const [activated, setActivated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState<SupportOpening | null>(null);
  /** The form for a person: asked for in the chat, or offered because the chat could not open. */
  const [asking, setAsking] = useState<{
    draft?: string;
    conversation?: SupportConversation;
  } | null>(null);
  const ready = activated || isAuthenticated;

  // An opening outlives the render it began in: it reads who is here through this.
  const person = useRef({ isAuthenticated, isAuthResolved, locale, disabled });
  const onAuthResolved = useRef<(() => void)[]>([]);
  useEffect(() => {
    person.current = { isAuthenticated, isAuthResolved, locale, disabled };
    if (isAuthResolved) for (const resume of onAuthResolved.current.splice(0)) resume();
  }, [isAuthenticated, isAuthResolved, locale, disabled]);

  useEffect(() => {
    if (disabled || ready) return;
    const activate = () => setActivated(true);
    for (const event of ACTIVATION_EVENTS) {
      window.addEventListener(event, activate, { once: true, passive: true });
    }
    return () => {
      for (const event of ACTIVATION_EVENTS) window.removeEventListener(event, activate);
    };
  }, [disabled, ready]);

  const inFlight = useRef<Promise<boolean> | null>(null);
  const open = useCallback(async (draft?: string): Promise<boolean> => {
    const authResolved = () =>
      new Promise<void>((resolve, reject) => {
        if (person.current.isAuthResolved) return resolve();
        onAuthResolved.current.push(resolve);
        window.setTimeout(() => reject(new Error('Nobody knows who is here')), AUTH_TIMEOUT_MS);
      });
    const attempt = async (): Promise<boolean> => {
      setBusy(true);
      try {
        await authResolved();
        const visitor = !person.current.isAuthenticated;
        const [session] = await Promise.all([
          visitor ? ensureVisitorSession(person.current.locale) : null,
          loadSheet(),
        ]);
        // Signed in or out while it was checked: open as who they are now.
        if (person.current.isAuthenticated === visitor) return await attempt();
        setOpening((last) => ({
          id: (last?.id ?? 0) + 1,
          visitorSession: session?.generation ?? null,
          draft,
        }));
        return true;
      } catch {
        try {
          await loadPersonDialog();
          setAsking({ draft });
        } catch {
          openHref(`mailto:${SUPPORT_EMAIL}`); // the site's own files do not load either
        }
        return false;
      } finally {
        setBusy(false);
      }
    };
    if (person.current.disabled) return false;
    // One at a time; a second request keeps its own draft.
    while (inFlight.current) await inFlight.current;
    inFlight.current = attempt().finally(() => {
      inFlight.current = null;
    });
    return inFlight.current;
  }, []);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <SupportContext.Provider value={value}>
      {children}
      {!disabled && ready ? (
        <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3">
          <SupportChallengeHost />
          <Fab
            testID="support-launcher"
            size="sm"
            shape="circle"
            tone="accent"
            icon={RiChat3Line}
            accessibilityLabel={t('supportChat.launcher', { name: SUPPORT_GEMIE.name })}
            loading={busy}
            onPress={() => void open()}
          />
        </div>
      ) : null}
      {/* A chat belongs to who opened it: signing in or out closes it. */}
      {!disabled && opening && (opening.visitorSession === null) === isAuthenticated ? (
        <Suspense fallback={null}>
          <SupportSheet
            opening={opening}
            onRequestPerson={(conversation) => setAsking({ conversation })}
          />
        </Suspense>
      ) : null}
      {!disabled && asking ? (
        <Suspense fallback={null}>
          <SupportPersonDialog {...asking} onClose={() => setAsking(null)} />
        </Suspense>
      ) : null}
    </SupportContext.Provider>
  );
}
