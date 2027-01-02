import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Dialog } from '@oxy.so/bloom/dialog';
import { Field } from '@oxy.so/bloom/field';
import { TextFieldInput } from '@oxy.so/bloom/text-field';
import { Textarea } from '@oxy.so/bloom/textarea';
import { useOxy } from '@oxy.so/services/ui/client';
import { useTranslation } from '../../lib/i18n';
import { OXY_API } from '../../lib/oxyApi';
import { SUPPORT_EMAIL } from '../../lib/support';
import {
  HANDOFF_REASON_MAX,
  type SupportConversation,
  requestPerson,
} from '../../lib/support-visitor';
import Button from '../ui/Button';

interface SupportPersonDialogProps {
  /** What the person was about to ask when the chat could not open. */
  draft?: string;
  /** The chat they asked from; omitted, the chat could not open. */
  conversation?: SupportConversation;
  onClose: () => void;
}

/** The human path: a request for a person, and the support address. */
export default function SupportPersonDialog({
  draft = '',
  conversation,
  onClose,
}: SupportPersonDialogProps) {
  const { t, locale } = useTranslation();
  const { pathname } = useLocation();
  const { oxyServices, isAuthenticated } = useOxy();
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState(draft.slice(0, HANDOFF_REASON_MAX));
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const title = t(conversation ? 'supportChat.personTitle' : 'supportChat.unavailableTitle');
  // A signed-in person is answered through their account; anybody else leaves an address.
  const body = isAuthenticated
    ? 'supportChat.personBodySignedIn'
    : conversation
      ? 'supportChat.personBody'
      : 'supportChat.unavailableBody';

  async function send(address: string): Promise<boolean> {
    const request = { reason: reason.trim(), locale, clientContext: pathname, conversation };
    if (!isAuthenticated) return requestPerson({ ...request, email: address });
    const accountToken = await oxyServices.http
      .getAuthenticatedAccessToken(OXY_API)
      .catch(() => null);
    return accountToken ? requestPerson({ ...request, accountToken }) : false;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === 'sending') return;
    const address = email.trim();
    if (!isAuthenticated && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setEmailInvalid(true);
      return;
    }
    setState('sending');
    setState((await send(address)) ? 'sent' : 'failed');
  }

  return (
    <Dialog open onClose={onClose} label={title} maxWidth={480}>
      <div data-support-person className="flex w-full flex-col gap-4 p-5 text-start">
        <h2 className="text-subheading-2">{title}</h2>
        {state === 'sent' ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t('supportChat.sent')}
          </p>
        ) : (
          <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <p className="text-sm text-muted-foreground">{t(body)}</p>
            {isAuthenticated ? null : (
              <Field
                label={t('supportChat.emailLabel')}
                error={emailInvalid ? t('supportChat.emailInvalid') : undefined}
                required
              >
                <TextFieldInput
                  label={t('supportChat.emailLabel')}
                  autoComplete="email"
                  keyboardType="email-address"
                  value={email}
                  onValueChange={(value) => {
                    setEmail(value);
                    setEmailInvalid(false);
                  }}
                />
              </Field>
            )}
            <Field label={t('supportChat.message')}>
              <Textarea
                value={reason}
                onValueChange={setReason}
                maxLength={HANDOFF_REASON_MAX}
                rows={4}
              />
            </Field>
            {state === 'failed' && (
              <p role="alert" className="text-sm text-error-text">
                {t('supportChat.failed')}
              </p>
            )}
            <Button type="submit" disabled={state === 'sending'}>
              {t(state === 'sending' ? 'supportChat.submitting' : 'supportChat.submit')}
            </Button>
          </form>
        )}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-sm text-muted-foreground underline underline-offset-4"
        >
          {t('supportChat.emailUs', { email: SUPPORT_EMAIL })}
        </a>
      </div>
    </Dialog>
  );
}
