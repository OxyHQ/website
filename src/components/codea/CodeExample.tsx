import { useState } from 'react';
import Button from '../ui/Button';
import { useHighlightedLines } from './codeTokens';

// The local preview and the suggested change demonstrate the same operation.
// No code is evaluated and no workspace or model is contacted.
const examples = {
  badge: {
    file: 'notifications.ts',
    request: 'Show 99+ when there are more than 99 unread messages.',
    signature: 'function badge(n: number) {',
    original: 'return String(n)',
    suggestion: "return n > 99 ? '99+' : String(n)",
    label: 'Unread messages',
    value: 128,
    max: 150,
    preview: (n: number, applied: boolean) => (applied && n > 99 ? '99+' : String(n)),
  },
  clock: {
    file: 'player.ts',
    request: 'Show two digits for the seconds on the player clock.',
    signature: 'function seconds(n: number) {',
    original: 'return String(n)',
    suggestion: "return String(n).padStart(2, '0')",
    label: 'Seconds',
    value: 7,
    max: 59,
    preview: (n: number, applied: boolean) => `1:${applied ? String(n).padStart(2, '0') : n}`,
  },
};

export default function CodeExample({ kind }: { kind: keyof typeof examples }) {
  const example = examples[kind];
  const [applied, setApplied] = useState(false);
  const [value, setValue] = useState(example.value);
  const [signature, original, suggestion, end] = useHighlightedLines(
    [example.signature, example.original, example.suggestion, '}'].join('\n'),
  );
  return (
    <div className="codea-stage" data-sample-content>
      <figure className="codea-editor">
        <figcaption className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm">{example.file}</span>
          <span className="text-sm text-muted-foreground">Interactive example</span>
        </figcaption>
        <div className="codea-request">
          <img src="/images/apps/codea.png" width={32} height={32} alt="" />
          <p>{example.request}</p>
        </div>
        <pre className="codea-change" dir="ltr" key={applied ? 'after' : 'before'}>
          <code>
            <span>{signature}</span>
            {!applied && (
              <span className="codea-removed">
                <span className="sr-only">Original line </span>− {original}
              </span>
            )}
            <span className="codea-added">
              <span className="sr-only">{applied ? 'Applied line ' : 'Suggested line '}</span>
              {applied ? '  ' : '+ '}
              {suggestion}
            </span>
            <span>{end}</span>
          </code>
        </pre>
        <div className="codea-preview">
          <label>
            {example.label} · {value}
            <input
              aria-label={example.label}
              type="range"
              min="0"
              max={example.max}
              value={value}
              onChange={(event) => setValue(event.currentTarget.valueAsNumber)}
            />
          </label>
          <output className="codea-result">
            <span className="sr-only">Preview</span>
            <span key={applied ? 'after' : 'before'}>{example.preview(value, applied)}</span>
          </output>
        </div>
        <Button
          type="button"
          responsive
          variant={applied ? 'outline' : 'primary'}
          onClick={() => setApplied(!applied)}
        >
          {applied ? 'Undo change' : 'Apply suggestion'}
        </Button>
      </figure>
    </div>
  );
}
