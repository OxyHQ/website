/**
 * Copy of the support inbox (`/admin/support`), one file per site locale.
 *
 * It lives beside the site dictionaries but outside them: those load on every
 * public page, and these strings are only ever read by support staff, so they
 * load with the section. English is the source of the shape; the other locales
 * are typed by it, so a missing key does not compile, and
 * `scripts/admin-support-i18n.test.ts` refuses one left in English.
 */
const en = {
  nav: 'Support',
  title: 'Support',
  intro: 'Customer conversations that need a person.',
  gate: {
    checking: 'Checking your access to support…',
    signedOutTitle: 'Sign in to continue',
    signedOutBody: 'The support inbox needs an Oxy account that may answer customers.',
    signIn: 'Sign in',
    notStaffTitle: 'This account cannot answer customers',
    notStaffBody:
      'Answering customers needs the {permission} permission, held by the owners and admins of the organization that runs Gemies. Ask an owner for one of those roles.',
    unavailableTitle: 'Your access could not be verified',
    unavailableBody:
      'The support service is not answering right now. This says nothing about your permissions. Try again in a moment.',
    retry: 'Try again',
    noTenants: 'There is no support inbox for this account.',
  },
  filters: {
    heading: 'Filters',
    tenant: 'Inbox',
    status: 'Status',
    active: 'Active',
    all: 'All',
    category: 'Category',
    anyCategory: 'Any category',
    channel: 'Channel',
    anyChannel: 'Any channel',
    assignee: 'Assigned to',
    anyAssignee: 'Anyone',
    me: 'Me',
    unassigned: 'Nobody',
    awaitingStaff: 'Only those waiting for our reply',
    search: 'Search tickets',
    searchPlaceholder: 'Subject, name, email or text',
    searchAction: 'Search',
    clear: 'Clear filters',
  },
  status: {
    open: 'Open',
    pending: 'Waiting for the customer',
    resolved: 'Resolved',
    closed: 'Closed',
  },
  category: {
    general: 'General',
    billing: 'Billing',
    refund: 'Refund',
    account_deletion: 'Account deletion',
    security: 'Security',
    other: 'Other',
  },
  channel: {
    widget: 'Chat',
    email: 'Email',
  },
  identity: {
    account: 'Signed-in account',
    unverified: 'Identity not verified',
  },
  list: {
    label: 'Tickets',
    loading: 'Loading tickets…',
    empty: 'No tickets match these filters.',
    loadMore: 'Show more',
    noSubject: 'No subject',
    unknownCustomer: 'Unknown customer',
    awaiting: 'Waiting for our reply',
    assignedTo: 'Assigned to {name}',
    unassigned: 'Unassigned',
    lastMessage: 'Last message: {date}',
  },
  messageCount: {
    one: '{count} message',
    other: '{count} messages',
  },
  ticket: {
    back: 'Back to tickets',
    loading: 'Loading the conversation…',
    details: 'Ticket details',
    name: 'Name',
    email: 'Email',
    noEmail: 'No email given',
    account: 'Oxy account',
    language: 'Language',
    opened: 'Opened',
    resolvedAt: 'Resolved',
    reason: 'Why it was handed to a person',
    context: 'Where it was opened',
    aiNotice: 'AI notice version',
  },
  manage: {
    heading: 'Manage ticket',
    status: 'Ticket status',
    statusChanged: 'Status changed: {status}.',
    assignToMe: 'Assign to me',
    unassign: 'Unassign',
    username: 'Oxy username',
    assign: 'Assign',
    assigned: 'Ticket assigned.',
    unassignedDone: 'Ticket unassigned.',
  },
  transcript: {
    heading: 'Conversation',
    empty: 'There are no messages yet.',
    customer: 'Customer',
    ai: 'AI assistant',
    staff: 'Support team',
    system: 'System',
    internal: 'Internal: never sent to the customer',
    viaEmail: 'By email',
    attachments: 'Attachments (names only)',
  },
  delivery: {
    pending: 'Email: sending',
    sent: 'Email: sent',
    failed: 'Email: not delivered',
  },
  reply: {
    heading: 'Reply to the customer',
    label: 'Your reply',
    toEmail: 'It will be emailed to {email}.',
    toWidget: 'It will appear in the customer’s chat.',
    toBoth: 'It will appear in the customer’s chat and be emailed to {email}.',
    unreachable: 'This ticket has no email address, so the customer may not receive the reply.',
    send: 'Send reply',
    sending: 'Sending…',
    sent: 'Reply sent.',
  },
  note: {
    heading: 'Internal note',
    label: 'Your note',
    hint: 'Only the support team sees it. It is never sent to the customer.',
    add: 'Add note',
    adding: 'Adding…',
    added: 'Note added.',
  },
  decisions: {
    heading: 'Refund and account deletion decisions',
    notExecuted:
      'This only records the decision. It does not refund any money or delete any account: someone has to do that separately.',
    unverified:
      'Identity not verified. This person did not write from a signed-in account. Confirm who they are before you decide.',
    earlier: 'Earlier decisions',
    none: 'No decision has been recorded.',
    by: 'Decided by {name}',
    form: 'Record a decision',
    kind: 'Type of request',
    kinds: {
      refund: 'Refund',
      account_deletion: 'Account deletion',
    },
    outcome: 'Decision',
    outcomes: {
      approved: 'Approved',
      denied: 'Denied',
    },
    amount: 'Amount to refund',
    currency: 'Currency',
    amountInvalid: 'Enter an amount above zero, without thousands separators.',
    amountPreview: 'Amount that will be recorded: {amount}',
    note: 'Reason for the decision',
    record: 'Record decision',
    recording: 'Recording…',
    recorded: 'Decision recorded.',
    checkFirst:
      'The decision may already have been recorded. Check the earlier decisions before you try again.',
  },
  errors: {
    signed_out: 'Your session has ended. Sign in again.',
    not_found: 'It was not found, or this account may no longer see it.',
    invalid: 'The support service did not accept this. Check it and try again.',
    conflict: 'The ticket changed in the meantime. Check it and try again.',
    rate_limited: 'Too many requests. Wait a moment and try again.',
    unavailable: 'The support service is not answering. Try again in a moment.',
    unexpected: 'Something went wrong. Try again.',
    draftKept: 'Your text is still here.',
  },
};

export default en;

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** One form per plural category the language has (`Intl.PluralRules`); `other` always. */
export type PluralForms = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

export type AdminSupportStrings = Omit<Widen<typeof en>, 'messageCount'> & {
  messageCount: PluralForms;
};
