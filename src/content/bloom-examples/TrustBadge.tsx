import { TrustBadge } from '@oxy.so/bloom/trust-badge';

export default function TrustBadgeExample() {
  return (
    <div className="flex items-center gap-6 text-foreground">
      {[20, 60, 100].map((score) => (
        <span key={score} className="flex items-center gap-2">
          {score}%
          <TrustBadge score={score} size="lg" />
        </span>
      ))}
    </div>
  );
}
