import type { ReactNode } from 'react';
import { RiAlertLine } from '@oxy.so/bloom/icons/RiAlertLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiInformationLine } from '@oxy.so/bloom/icons/RiInformationLine';
import { RiLoader4Line } from '@oxy.so/bloom/icons/RiLoader4Line';
import type { PayCurrency } from '../../../lib/swap/config';
import { PAY_CURRENCIES } from '../../../lib/swap/config';
import type { StepState } from '../../../lib/swap/progress';
import Button from '../../ui/Button';

/** Bloom keeps interaction semantics; scoped tokens keep every state in FairCoin's palette. */
export const PRIMARY_ACTION_CLASS =
  '!min-h-14 w-full !rounded-full !bg-primary !text-primary-foreground !text-base !font-normal !shadow-none ![font-family:inherit] [&::before]:!hidden [&::after]:!bg-primary hover:[&::after]:!bg-primary/90 disabled:!bg-muted disabled:!text-muted-foreground disabled:[&::after]:!bg-muted';

export const SECONDARY_ACTION_CLASS =
  '!min-h-12 w-full !rounded-full !border !border-border !bg-transparent !text-foreground !text-sm !font-normal !shadow-none ![font-family:inherit] [&::before]:!hidden [&::after]:!bg-transparent';

export function PrimaryButton({
  busy = false,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { busy?: boolean }) {
  return (
    <Button aria-busy={busy} className={PRIMARY_ACTION_CLASS} {...props}>
      {busy ? <Spinner /> : null}
      {children}
    </Button>
  );
}

export function SecondaryButton(props: React.ComponentProps<typeof Button>) {
  return <Button variant="outline" className={SECONDARY_ACTION_CLASS} {...props} />;
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex motion-safe:animate-spin">
      <RiLoader4Line width={size} height={size} fill="currentColor" />
    </span>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[16px] bg-background p-4 sm:p-5 ${className}`}>{children}</div>;
}

const NOTICE_TONES = {
  info: 'border-border bg-background text-foreground',
  warning: 'border-warning/30 bg-warning-subtle text-warning-text',
  error: 'border-error/40 bg-error-subtle text-error-text',
} as const;

export function Notice({
  tone = 'info',
  title,
  children,
  role,
}: {
  tone?: keyof typeof NOTICE_TONES;
  title?: string;
  children?: ReactNode;
  role?: 'alert' | 'status';
}) {
  const Icon = tone === 'info' ? RiInformationLine : RiAlertLine;
  return (
    <div
      role={role ?? (tone === 'error' ? 'alert' : undefined)}
      className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-sm leading-relaxed ${NOTICE_TONES[tone]}`}
    >
      <span aria-hidden="true" className="mt-0.5 inline-flex shrink-0">
        <Icon width={16} height={16} fill="currentColor" />
      </span>
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className={title ? 'mt-1 opacity-90' : ''}>{children}</div> : null}
      </div>
    </div>
  );
}

/** A two-way choice rendered as pills: the page's Buy / Sell switch and the currency pickers. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`inline-flex rounded-full bg-muted p-1 ${size === 'md' ? 'w-full' : ''}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={[
              'rounded-full transition-colors',
              size === 'md' ? 'min-h-11 flex-1 px-4 text-base' : 'min-h-9 px-3.5 text-sm',
              active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            ].join(' ')}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function CurrencyPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: PayCurrency;
  onChange: (value: PayCurrency) => void;
}) {
  return (
    <Segmented
      size="sm"
      label={label}
      value={value}
      onChange={onChange}
      options={PAY_CURRENCIES.map((currency) => ({ value: currency, label: currency }))}
    />
  );
}

/** A vertical list of the steps ahead, each marked done, in progress or waiting. */
export function StepList({
  steps,
  label,
}: {
  label: string;
  steps: readonly { id: string; state: StepState; title: string; hint?: ReactNode }[];
}) {
  return (
    <ol aria-label={label} className="flex flex-col gap-4">
      {steps.map((step) => (
        <li
          key={step.id}
          aria-current={step.state === 'active' ? 'step' : undefined}
          className={`flex items-start gap-3 ${step.state === 'todo' ? 'text-muted-foreground' : 'text-foreground'}`}
        >
          <span
            aria-hidden="true"
            className={[
              'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm',
              step.state === 'done'
                ? 'bg-primary text-primary-foreground'
                : step.state === 'active'
                  ? 'border border-primary text-primary'
                  : 'border border-border',
            ].join(' ')}
          >
            {step.state === 'done' ? (
              <RiCheckLine width={16} height={16} fill="currentColor" />
            ) : step.state === 'active' ? (
              <Spinner size={14} />
            ) : null}
          </span>
          <div className="min-w-0">
            <p className="text-base leading-snug">{step.title}</p>
            {step.hint ? (
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{step.hint}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A big borderless number field with its unit, the centre of each half of the screen. */
export function AmountField({
  id,
  label,
  value,
  onChange,
  unit,
  unitPicker,
  disabled,
  readOnly,
  invalid,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange?: (value: string) => void;
  unit: string;
  unitPicker?: ReactNode;
  disabled?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={value}
        readOnly={readOnly}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className="min-w-0 w-full bg-transparent text-[44px] font-normal leading-[1.08] tracking-[-.03em] text-foreground placeholder:text-muted-foreground/40 focus:outline-none disabled:opacity-60 sm:text-[52px]"
      />
      {unitPicker ?? (
        <span className="shrink-0 rounded-full border border-border bg-popover/80 px-3.5 py-1.5 text-sm font-semibold text-foreground">
          {unit}
        </span>
      )}
    </div>
  );
}
