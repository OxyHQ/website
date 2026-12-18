import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Checkbox } from '@oxy.so/bloom/checkbox';
import { Field } from '@oxy.so/bloom/field';
import { TextField, TextFieldInput } from '@oxy.so/bloom/text-field';
import { Textarea } from '@oxy.so/bloom/textarea';
import OptionSelect from '../../ui/OptionSelect';
import { API_BASE } from '../../../api/client';
import { useTranslation } from '../../../lib/i18n';
import {
  faircoinApplicationSchema,
  faircoinApplicationReceiptSchema,
  faircoinParticipationStatusSchema,
  type FaircoinApplicationReceipt,
} from '../../../../server/contracts/faircoinApplication';
import { BrandScope } from '../../../theme/BrandScope';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiLockLine } from '@oxy.so/bloom/icons/RiLockLine';
import { Link } from '../../../lib/navigation';
import { useFairCoinHref } from '../copy';
import './participate.css';

type FormState = {
  projectName: string;
  website: string;
  contactName: string;
  contactEmail: string;
  offering: string;
  needs: string;
  capacity: string;
  availability: string;
  modality: 'remote' | 'local' | 'both';
  location: string;
  conditions: string;
  contactConsent: boolean;
  updatesConsent: boolean;
  website_confirm: string;
};

const FIELD_HEIGHT = { height: 48 } as const;
const FIELD_CHROME = { borderWidth: 0, backgroundColor: 'var(--primary-foreground)' } as const;
const TEXTAREA_CHROME = {
  ...FIELD_CHROME,
  borderRadius: 12,
} as const;
const TEXTAREA_INPUT = { padding: 12 } as const;

const EMPTY_FORM: FormState = {
  projectName: '',
  website: '',
  contactName: '',
  contactEmail: '',
  offering: '',
  needs: '',
  capacity: '',
  availability: '',
  modality: 'remote',
  location: '',
  conditions: '',
  contactConsent: false,
  updatesConsent: false,
  website_confirm: '',
};

/**
 * State stays in memory only. Failed requests leave every field mounted and
 * reuse the same key for the same normalized submission, including lost receipts.
 * No authenticated client or wallet connection is needed to express interest.
 */
export default function ParticipationForm() {
  const { t } = useTranslation();
  const href = useFairCoinHref();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const {
    data: status,
    isError: statusError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['faircoin-participation-status'],
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(`${API_BASE}/faircoin/applications/status`, {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      });
      if (!response.ok) throw new Error('Unavailable');
      return faircoinParticipationStatusSchema.parse(await response.json());
    },
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<FaircoinApplicationReceipt | null>(null);
  const busy = useRef(false);
  const pending = useRef<{ body: string; key: string } | null>(null);
  const summary = useRef<HTMLDivElement>(null);
  const received = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (receipt) {
      received.current?.focus({ preventScroll: true });
      received.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [receipt]);

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => current.filter((name) => name !== field));
  }

  function focusSummary() {
    requestAnimationFrame(() => {
      summary.current?.focus({ preventScroll: true });
      summary.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  function showFailure(key: string) {
    setFailure(key);
    focusSummary();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !status?.acceptingApplications) return;
    setFailure(null);
    const parsed = faircoinApplicationSchema.safeParse(form);
    if (!parsed.success) {
      setErrors([...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))]);
      focusSummary();
      return;
    }
    setErrors([]);
    busy.current = true;
    setSubmitting(true);
    try {
      const body = JSON.stringify(parsed.data);
      if (pending.current?.body !== body) {
        pending.current = { body, key: crypto.randomUUID() };
      }
      const response = await fetch(`${API_BASE}/faircoin/applications`, {
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': pending.current.key,
        },
        body,
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) {
        const errorBody: unknown = await response.json().catch(() => null);
        const code =
          typeof errorBody === 'object' && errorBody !== null && 'code' in errorBody
            ? errorBody.code
            : undefined;
        // A confirmed conflict means this key belongs to a different payload;
        // an explicit retry may use a new key. Ambiguous failures keep it.
        if (response.status === 409) pending.current = null;
        const key =
          response.status === 429
            ? 'rateLimited'
            : response.status === 409
              ? 'conflict'
              : response.status === 503 && code === 'APPLICATIONS_CLOSED'
                ? 'disabled'
                : response.status === 400
                  ? 'validationError'
                  : 'serverError';
        showFailure(key);
        return;
      }
      const confirmed = faircoinApplicationReceiptSchema.parse(await response.json());
      setReceipt(confirmed);
      setForm(EMPTY_FORM);
      pending.current = null;
    } catch {
      // Never render arbitrary server text or log a payload containing contact data.
      showFailure('serverError');
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  const fieldError = (field: string) =>
    errors.includes(field) ? t('faircoinParticipation.validationError') : undefined;
  const fieldId = (field: string) => `${id}-${field}`;

  function shortField(
    field: 'projectName' | 'website' | 'contactName' | 'contactEmail' | 'location',
    maxLength: number,
    optional = false,
  ) {
    const label = `${t(`faircoinParticipation.${field}`)}${optional ? ` (${t('faircoinParticipation.optional')})` : ''}`;
    return (
      <div className="min-w-0">
        <Field
          nativeID={fieldId(field)}
          label={label}
          error={fieldError(field)}
          required={!optional}
        >
          <div className="application-control">
            <TextField style={FIELD_HEIGHT} chromeStyle={FIELD_CHROME} radius={12}>
              <TextFieldInput
                label={label}
                placeholder={null}
                value={form[field]}
                maxLength={maxLength}
                onValueChange={(value) => update(field, value)}
                disabled={submitting}
                keyboardType={
                  field === 'contactEmail'
                    ? 'email-address'
                    : field === 'website'
                      ? 'url'
                      : 'default'
                }
                autoComplete={
                  field === 'contactName'
                    ? 'name'
                    : field === 'contactEmail'
                      ? 'email'
                      : field === 'projectName'
                        ? 'organization'
                        : 'off'
                }
              />
            </TextField>
          </div>
        </Field>
      </div>
    );
  }

  function longField(
    field: 'offering' | 'needs' | 'capacity' | 'availability' | 'conditions',
    maxLength: number,
  ) {
    const label = t(`faircoinParticipation.${field}`);
    return (
      <div className="min-w-0">
        <Field nativeID={fieldId(field)} label={label} error={fieldError(field)} required>
          <div className="application-control">
            <Textarea
              bare
              accessibilityLabel={label}
              value={form[field]}
              onValueChange={(value) => update(field, value)}
              maxLength={maxLength}
              rows={4}
              fieldStyle={TEXTAREA_CHROME}
              inputStyle={TEXTAREA_INPUT}
              disabled={submitting}
            />
          </div>
        </Field>
      </div>
    );
  }

  const accepting = status?.acceptingApplications;
  return (
    <div className="application-page layout-px-large">
      <div className="application-intro">
        <h1 className="text-heading-lg-fluid">{t('faircoinParticipation.participateTitle')}</h1>
        <p className="text-intro">{t('faircoinParticipation.participateDescription')}</p>
        <Link to={href('/pilot/')}>
          {t('faircoinParticipation.how')}
          <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
        </Link>
        {!accepting && (
          <p role="status">
            {t(
              `faircoinParticipation.${statusError ? 'configError' : status ? 'disabled' : 'loading'}`,
            )}
          </p>
        )}
        {statusError && (
          <button
            type="button"
            className="application-cta"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {t('faircoinParticipation.retry')}
          </button>
        )}
      </div>
      <noscript>
        <p>{t('faircoinParticipation.noScript')}</p>
      </noscript>
      {(accepting || receipt) && (
        <BrandScope className="faircoin-editorial">
          <section
            id="application"
            tabIndex={-1}
            aria-label={t('faircoinParticipation.propose')}
            className="faircoin-editorial application-layout text-foreground outline-none"
          >
            <div className="min-w-0">
              {receipt ? (
                <div
                  ref={received}
                  tabIndex={-1}
                  role="status"
                  className="grid scroll-mt-28 gap-4 py-8 outline-none"
                  data-nosnippet
                  data-pagefind-ignore
                >
                  <h2 className="text-subtitle">{t('faircoinParticipation.received')}</h2>
                  <p className="text-lg leading-relaxed">
                    {t('faircoinParticipation.receivedBody')}
                  </p>
                  <p className="break-all font-mono text-sm">
                    {t('faircoinParticipation.receipt', { reference: receipt.id })}
                  </p>
                </div>
              ) : (
                <div data-nosnippet data-pagefind-ignore>
                  <div
                    ref={summary}
                    data-application-summary
                    tabIndex={-1}
                    role={failure || errors.length > 0 ? 'alert' : undefined}
                    className="scroll-mt-28 outline-none"
                  >
                    {(failure || errors.length > 0) && (
                      <div className="mb-8 rounded-xl bg-error-subtle p-5 text-error-text">
                        <p>{t(`faircoinParticipation.${failure ?? 'validationError'}`)}</p>
                        {errors.length > 0 && (
                          <ul className="mt-3 list-disc space-y-2 ps-5">
                            {errors.map((field) => (
                              <li key={field}>
                                <a
                                  href={`#${fieldId(field)}`}
                                  className="underline underline-offset-4"
                                  onClick={(event) => {
                                    event.preventDefault();
                                    const input = document.getElementById(fieldId(field));
                                    input?.focus({ preventScroll: true });
                                    input?.scrollIntoView({
                                      block: 'center',
                                      behavior: 'instant',
                                    });
                                  }}
                                >
                                  {t(`faircoinParticipation.${field}`)}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                  <form
                    onSubmit={submit}
                    noValidate
                    aria-busy={submitting}
                    className="grid gap-10 lg:gap-12"
                  >
                    <fieldset className="min-w-0">
                      <legend>
                        <span aria-hidden>01</span>
                        {t('faircoinParticipation.projectGroup')}
                      </legend>
                      <div className="grid gap-6 sm:grid-cols-2">
                        {shortField('projectName', 160)}
                        {shortField('website', 500, true)}
                        {shortField('contactName', 120)}
                        {shortField('contactEmail', 254)}
                      </div>
                    </fieldset>
                    <fieldset className="min-w-0">
                      <legend>
                        <span aria-hidden>02</span>
                        {t('faircoinParticipation.offerGroup')}
                      </legend>
                      <div className="grid gap-6 sm:grid-cols-2">
                        {longField('offering', 2000)}
                        {longField('needs', 2000)}
                        {longField('capacity', 1000)}
                        {longField('availability', 1000)}
                      </div>
                    </fieldset>
                    <fieldset className="min-w-0">
                      <legend>
                        <span aria-hidden>03</span>
                        {t('faircoinParticipation.logisticsGroup')}
                      </legend>
                      <div className="grid gap-6 sm:grid-cols-2">
                        <div className="min-w-0">
                          <Field
                            nativeID={fieldId('modality')}
                            label={t('faircoinParticipation.modality')}
                            error={fieldError('modality')}
                          >
                            <OptionSelect
                              className="application-control [&_[data-bloom-select-field]]:!min-h-12 [&_[data-bloom-select-field]]:!rounded-xl [&_[data-bloom-select-field]]:!border-0 [&_[data-bloom-select-field]]:![--bloom-select-paint:var(--primary-foreground)] [&_[data-bloom-select-field]]:![--bloom-select-shadow:0_0_transparent]"
                              label={t('faircoinParticipation.modality')}
                              value={form.modality}
                              onValueChange={(value) =>
                                update('modality', value as FormState['modality'])
                              }
                              disabled={submitting}
                              options={(['remote', 'local', 'both'] as const).map((value) => ({
                                value,
                                label: t(`faircoinParticipation.${value}`),
                              }))}
                            />
                          </Field>
                        </div>
                        {shortField('location', 160, form.modality === 'remote')}
                        <div className="sm:col-span-2">{longField('conditions', 2000)}</div>
                      </div>
                    </fieldset>
                    <div className="application-consent grid gap-6">
                      <div className="application-privacy">
                        <h2 className="flex items-center gap-2 text-2xl">
                          <RiLockLine aria-hidden width={21} height={21} fill="currentColor" />
                          {t('faircoinParticipation.privacyTitle')}
                        </h2>
                        <p>{t('faircoinParticipation.noApproval')}</p>
                        <p>{t('faircoinParticipation.privacyBody')}</p>
                        {status?.acceptingApplications && (
                          <div>
                            <p>
                              {t('faircoinParticipation.retention', {
                                days: status.retentionDays ?? '',
                              })}
                            </p>
                            <p className="wrap-anywhere">
                              {t('faircoinParticipation.deletion', {
                                email: status.privacyContact ?? '',
                              })}
                            </p>
                          </div>
                        )}
                        <p>{t('faircoinParticipation.privacyWarning')}</p>
                      </div>
                      <Field
                        nativeID={fieldId('contactConsent')}
                        error={fieldError('contactConsent')}
                      >
                        <Checkbox
                          checked={form.contactConsent}
                          onCheckedChange={(value) => update('contactConsent', value)}
                          label={t('faircoinParticipation.contactConsent')}
                          disabled={submitting}
                        />
                      </Field>
                      <Checkbox
                        checked={form.updatesConsent}
                        onCheckedChange={(value) => update('updatesConsent', value)}
                        label={t('faircoinParticipation.updatesConsent')}
                        disabled={submitting}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -left-[9999px] opacity-0"
                      >
                        <label htmlFor={fieldId('website_confirm')}>
                          {t('faircoinParticipation.website')}
                        </label>
                        <input
                          id={fieldId('website_confirm')}
                          name="website_confirm"
                          tabIndex={-1}
                          autoComplete="off"
                          value={form.website_confirm}
                          onChange={(event) => update('website_confirm', event.target.value)}
                        />
                      </div>
                      <p className="text-sm leading-body text-muted-foreground">
                        {t('faircoinParticipation.publicationNotice')}
                      </p>
                      <div className="pt-2">
                        <button className="application-cta" type="submit" disabled={submitting}>
                          {t(`faircoinParticipation.${submitting ? 'submitting' : 'submit'}`)}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </section>
        </BrandScope>
      )}
    </div>
  );
}
