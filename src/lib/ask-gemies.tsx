import { Suspense, lazy, useCallback, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@oxy.so/services/ui/client';
import { AskGemiesContext } from './ask-gemies-context';
import { useTranslation } from './i18n';

const AskGemiesSheet = lazy(() => import('../components/ai/AskGemiesSheet'));

/**
 * Owns the one `GemieChatSheet` and the way to open it. The sheet mounts after the first press, so
 * the Gemies SDK stays out of the entry chunk. Must sit inside `OxyProvider` (auth), the router and
 * the locale provider.
 */
export function AskGemiesProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { isAuthenticated, signIn } = useAuth();
  const [askId, setAskId] = useState(0);

  const open = useCallback(() => {
    if (isAuthenticated) setAskId((id) => id + 1);
    else void signIn().catch(() => undefined);
  }, [isAuthenticated, signIn]);

  const value = useMemo(() => ({ open }), [open]);
  const welcomeSuggestions = useMemo(
    () => [
      { id: 'products', text: t('askGemies.suggestions.products') },
      { id: 'developers', text: t('askGemies.suggestions.developers') },
      { id: 'apps', text: t('askGemies.suggestions.apps') },
    ],
    [t],
  );
  const clientContext = `${t('askGemies.clientContext')} ${pathname}`;

  return (
    <AskGemiesContext.Provider value={value}>
      {children}
      {isAuthenticated && askId > 0 ? (
        <Suspense fallback={null}>
          <AskGemiesSheet
            askId={askId}
            clientContext={clientContext}
            welcomeSuggestions={welcomeSuggestions}
          />
        </Suspense>
      ) : null}
    </AskGemiesContext.Provider>
  );
}
