import { createContext, useContext } from 'react';
import type { SupportStaffClient, SupportTenant } from './client';
import type { SupportText } from './strings';

export const SupportTextContext = createContext<SupportText | null>(null);

export function useSupportText(): SupportText {
  const text = useContext(SupportTextContext);
  if (!text) throw new Error('useSupportText needs the support section around it');
  return text;
}

/** Who is answering, on which inbox, through which client. */
export interface SupportDesk {
  client: SupportStaffClient;
  tenant: SupportTenant;
  staffId: string;
}

export const SupportDeskContext = createContext<SupportDesk | null>(null);

export function useSupportDesk(): SupportDesk {
  const desk = useContext(SupportDeskContext);
  if (!desk) throw new Error('useSupportDesk needs a verified member of the support team');
  return desk;
}

/** Every query of the section starts with this, so one call refreshes them all. */
export const SUPPORT_QUERY_ROOT = 'support-staff';

/** Per person and per inbox: one account's tickets are never shown to the next. */
export const supportKeys = {
  me: (userId: string | null) => [SUPPORT_QUERY_ROOT, 'me', userId] as const,
  tickets: (desk: Pick<SupportDesk, 'staffId' | 'tenant'>) =>
    [SUPPORT_QUERY_ROOT, 'tickets', desk.staffId, desk.tenant.id] as const,
  thread: (desk: Pick<SupportDesk, 'staffId' | 'tenant'>, ticketId: string) =>
    [SUPPORT_QUERY_ROOT, 'thread', desk.staffId, desk.tenant.id, ticketId] as const,
};
