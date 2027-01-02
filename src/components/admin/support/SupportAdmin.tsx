import { use, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@oxy.so/services/ui/client';
import { useAdminAccess } from '../../../hooks/useAdminAccess';
import { LocaleProvider, useCurrentLocale } from '../../../lib/i18n';
import {
  createSupportStaffClient,
  EMPTY_FILTERS,
  oxySupportSession,
  supportErrorKind,
  type StaffMe,
  type SupportTenant,
} from '../../../lib/support-staff/client';
import {
  SupportDeskContext,
  SupportTextContext,
  supportKeys,
  useSupportText,
} from '../../../lib/support-staff/context';
import { supportGate } from '../../../lib/support-staff/gate';
import { createSupportText, loadSupportStrings } from '../../../lib/support-staff/strings';
import AdminLayout from '../AdminLayout';
import SupportGateNotice from './SupportGateNotice';
import SupportInbox from './SupportInbox';
import SupportTicket from './SupportTicket';

/**
 * `/admin/support`: the inbox where a person takes over from the AI.
 *
 * It sits in the admin area but not behind its gate. Everything else here needs
 * this site's own key; answering customers needs Gemies' `support.operate`,
 * which Gemies checks. So the section asks Gemies, and somebody who holds only
 * that key gets this section and no link to the others.
 */
export default function SupportAdmin() {
  // The rest of the admin area is in English and sets no language of its own,
  // so it must not inherit this section's language or direction.
  useLayoutEffect(
    () => () => {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    },
    [],
  );
  return (
    <LocaleProvider>
      <LocalizedSupport />
    </LocaleProvider>
  );
}

function LocalizedSupport() {
  const locale = useCurrentLocale();
  const strings = use(loadSupportStrings(locale));
  const text = useMemo(() => createSupportText(locale, strings), [locale, strings]);
  const { isAdmin } = useAdminAccess();

  return (
    <SupportTextContext.Provider value={text}>
      <AdminLayout supportOnly={!isAdmin} supportLabel={text.t('nav')}>
        <SupportGated />
      </AdminLayout>
    </SupportTextContext.Provider>
  );
}

function SupportGated() {
  const { user, oxyServices, isPrivateApiPending, signIn } = useAuth();
  const client = useMemo(
    () => createSupportStaffClient(oxySupportSession(oxyServices.http, oxyServices.baseURL)),
    [oxyServices],
  );
  const query = useQuery({
    // Keyed on the person: the session can land after the first render, and its
    // answer must replace the anonymous one.
    queryKey: supportKeys.me(user?.id ?? null),
    queryFn: ({ signal }) => client.me(signal),
    enabled: !isPrivateApiPending,
    staleTime: 5 * 60_000,
    retry: (failures, error) => supportErrorKind(error) === 'unavailable' && failures < 2,
  });
  const gate = supportGate({
    me: query.data,
    error: query.error,
    isPending: query.isPending || (query.isFetching && !query.data),
  });

  if (gate.state !== 'staff')
    return (
      <SupportGateNotice
        gate={gate}
        onSignIn={() => void signIn().catch(() => undefined)}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <Desk client={client} me={gate.me} tenants={gate.tenants}>
      {(filters) => (
        <Routes>
          <Route path="support/:ticketId" element={<SupportTicket />} />
          <Route path="support" element={<SupportInbox {...filters} />} />
        </Routes>
      )}
    </Desk>
  );
}

type InboxProps = Parameters<typeof SupportInbox>[0];

/** The chosen inbox and filters live above the routes, so opening a ticket and coming back keeps them. */
function Desk({
  client,
  me,
  tenants,
  children,
}: {
  client: ReturnType<typeof createSupportStaffClient>;
  me: StaffMe;
  tenants: [SupportTenant, ...SupportTenant[]];
  children: (inbox: InboxProps) => ReactNode;
}) {
  const [tenantId, setTenantId] = useState(tenants[0].id);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const tenant = tenants.find((candidate) => candidate.id === tenantId) ?? tenants[0];
  const staffId = me.userId ?? '';
  const desk = useMemo(() => ({ client, tenant, staffId }), [client, tenant, staffId]);
  const { t } = useSupportText();

  return (
    <SupportDeskContext.Provider value={desk}>
      <h2 className="text-xl font-semibold text-foreground">{t('title')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('intro')}</p>
      <div className="mt-6">
        {children({
          filters,
          onFiltersChange: setFilters,
          tenants,
          onTenantChange: setTenantId,
        })}
      </div>
    </SupportDeskContext.Provider>
  );
}
