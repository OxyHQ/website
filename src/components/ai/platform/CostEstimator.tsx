import { useState } from 'react';
import { Link } from '../../../lib/navigation';
import { useTranslation } from '../../../lib/i18n';
import OptionSelect from '../../ui/OptionSelect';
import { modelPath } from '../../../lib/ai/modelId';
import {
  estimateMonthlyCost,
  formatNanoUsd,
  parseQuantity,
  priceUnitLabelKey,
} from '../../../lib/ai/estimator';
import type { PriceUnit, PublicCatalog } from '../../../lib/ai/catalog';

const TOKEN_FIELDS = [
  { unit: 'input_token', label: 'estimatorInput', initial: '1000', color: 'var(--primary)' },
  { unit: 'output_token', label: 'estimatorOutput', initial: '500', color: 'var(--chart-5)' },
  {
    unit: 'cached_input_token',
    label: 'estimatorCachedInput',
    initial: '0',
    color: 'var(--chart-4)',
  },
  { unit: 'reasoning_token', label: 'estimatorReasoning', initial: '0', color: 'var(--chart-6)' },
] as const satisfies ReadonlyArray<{
  unit: PriceUnit;
  label: string;
  initial: string;
  color: string;
}>;

// This form estimates token workloads only. A deployment-specific or multimodal
// rate needs more information than these inputs collect. Keep it in the table.
function hasTokenRate(entry: PublicCatalog['entries'][number]) {
  return (
    entry.prices.length > 0 &&
    entry.prices.every(
      (price) => !price.deploymentId && TOKEN_FIELDS.some((field) => field.unit === price.unit),
    )
  );
}

function Quantity({
  label,
  value,
  onChange,
  color,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  color?: string;
}) {
  return (
    <label className="ai-quantity">
      <span className="flex items-center gap-2">
        {color && (
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full"
            style={{ background: color }}
          />
        )}
        {label}
      </span>
      <input
        inputMode="numeric"
        value={value}
        onChange={(event) => {
          const raw = event.currentTarget.value;
          if (/^[0-9]{0,12}$/.test(raw) && (!raw || BigInt(raw) <= 100_000_000_000n)) onChange(raw);
        }}
      />
    </label>
  );
}

/** Before rates are published a workload has a size, but no dollar amount. */
export default function CostEstimator({ catalog }: { catalog: PublicCatalog }) {
  const { t, locale } = useTranslation();
  const priced = catalog.entries.filter(hasTokenRate);
  const [selectedId, setSelectedId] = useState('');
  const [requests, setRequests] = useState('100000');
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries(TOKEN_FIELDS.map((field) => [field.unit, field.initial])),
  );

  // Refresh can replace the catalogue while this form is mounted.
  const entry = priced.find((candidate) => candidate.id === selectedId) ?? priced[0];
  const href = entry && modelPath(entry.id);
  const fields = entry ? TOKEN_FIELDS : TOKEN_FIELDS.slice(0, 2);
  const lines = fields.map(({ unit, color }) => ({
    unit,
    color,
    quantityPerRequest: parseQuantity(quantities[unit]),
  }));
  const monthlyRequests = parseQuantity(requests);
  const tokens = lines.reduce((sum, line) => sum + line.quantityPerRequest, 0n);
  const result =
    entry &&
    estimateMonthlyCost({
      entry,
      lines: lines.filter((line) => line.quantityPerRequest > 0n),
      monthlyRequests,
    });

  return (
    <section id="estimator" aria-labelledby="usage-title" className="ai-estimator">
      <div aria-live="polite" aria-atomic="true">
        <h2 id="usage-title" className="text-base font-medium">
          {t('ai.pricing.monthlyTokens')}
        </h2>
        <p className="ai-total">{(tokens * monthlyRequests).toLocaleString(locale)}</p>
      </div>

      <div className="ai-usage-bar" aria-hidden="true">
        {tokens > 0n &&
          monthlyRequests > 0n &&
          lines.map(({ unit, color, quantityPerRequest }) => (
            <span key={unit} style={{ background: color, flexGrow: Number(quantityPerRequest) }} />
          ))}
      </div>
      {entry && (
        <div className="mb-4 grid min-w-0 gap-2">
          <span className="text-sm">{t('ai.pricing.estimatorModel')}</span>
          <OptionSelect
            label={t('ai.pricing.estimatorModel')}
            value={entry.id}
            onValueChange={setSelectedId}
            options={priced.map((candidate) => ({
              value: candidate.id,
              label: `${candidate.name} · ${candidate.id}`,
            }))}
          />
        </div>
      )}
      <Quantity label={t('ai.pricing.estimatorRequests')} value={requests} onChange={setRequests} />
      {fields.map(({ unit, label, color }) => (
        <Quantity
          key={unit}
          label={t(`ai.pricing.${label}`)}
          color={color}
          value={quantities[unit]}
          onChange={(next) => setQuantities((current) => ({ ...current, [unit]: next }))}
        />
      ))}

      {result && (
        <div className="mt-5 space-y-2 text-sm" aria-live="polite">
          <p>{t('ai.pricing.estimatorTotal')}</p>
          {result.unpricedUnits.length ? (
            <p className="text-warning-text">
              {t('ai.pricing.estimatorUnpriced', {
                units: result.unpricedUnits.map((unit) => t(priceUnitLabelKey(unit))).join(', '),
              })}
            </p>
          ) : (
            <p className="ai-total">
              <bdi>
                {result.totalNanoUsd > 0n && result.totalNanoUsd < 10_000_000n
                  ? '< $0.01'
                  : `$${formatNanoUsd(result.totalNanoUsd, 2)}`}
              </bdi>
            </p>
          )}
          <p className="text-muted-foreground">{t('ai.pricing.estimatorLead')}</p>
          {href && (
            <Link to={href} className="ai-link">
              {entry.name}
            </Link>
          )}
          <p className="text-muted-foreground">
            {t('ai.models.priceVersion', {
              version: catalog.priceVersion,
              date: catalog.generatedAt.slice(0, 10),
            })}
          </p>
        </div>
      )}
    </section>
  );
}
