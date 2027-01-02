import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth, useOxy } from '@oxy.so/services/ui/client';
import { isFairCoinHost } from '../../lib/host';
import { resolveInitialLocale } from '../../lib/i18n/locale-preference';
import { OXY_API } from '../../lib/oxyApi';
import { ensureSupportReady, isSupportDisabledPath, setSupportSettings } from '../../lib/support';

const ACTIVATION_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'keydown',
  'scroll',
  'touchstart',
];

/**
 * Mounts the Gemies Support widget (`src/lib/support.ts` owns the script).
 * Never on the FairCoin host or under /admin. A signed-in person gets it at
 * once; a visitor gets it after the first sign of intent (or when the /help
 * composer asks for it), so a reader who only looks pays nothing for it.
 */
export default function SupportMessenger() {
  const { pathname } = useLocation();
  const { isAuthenticated, signIn } = useAuth();
  const { oxyServices } = useOxy();
  const disabled = isSupportDisabledPath(pathname, isFairCoinHost());
  const [activated, setActivated] = useState(false);
  const ready = activated || isAuthenticated;
  const locale = resolveInitialLocale(pathname);

  // The widget outlives a render, so it reads the latest of these through refs.
  const signInRef = useRef(signIn);
  const servicesRef = useRef(oxyServices);
  useEffect(() => {
    signInRef.current = signIn;
    servicesRef.current = oxyServices;
  }, [signIn, oxyServices]);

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

  // Who and where: pushed on every change, so language and route stay in sync
  // without a second widget. A disabled route and unmount pass `null`, which
  // destroys it.
  useEffect(() => {
    if (disabled) {
      setSupportSettings(null);
      return;
    }
    setSupportSettings({
      locale,
      clientContext: pathname,
      getAuthToken: async () => {
        try {
          return await servicesRef.current.http.getAuthenticatedAccessToken(OXY_API);
        } catch {
          return null; // signed out, or the session moved: the widget asks to sign in
        }
      },
      onRequestSignIn: () => void signInRef.current().catch(() => undefined),
    });
  }, [disabled, locale, pathname]);

  useEffect(() => () => setSupportSettings(null), []);

  useEffect(() => {
    if (disabled || !ready) return;
    void ensureSupportReady();
  }, [disabled, ready]);

  return null;
}
