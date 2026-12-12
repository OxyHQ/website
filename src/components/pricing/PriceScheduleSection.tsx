import { Fragment } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '@oxy.so/bloom/table';
import {
  priceScheduleFor,
  scheduleSegments,
  type ScheduleBlock,
  type ScheduleLanguage,
  type ScheduleTable,
} from '../../data/priceSchedule';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';

function Inline({ text, language }: { text: string; language: ScheduleLanguage }) {
  return scheduleSegments(text, language).map((segment) =>
    segment.kind === 'strong' ? (
      <strong key={`strong:${segment.text}`}>{segment.text}</strong>
    ) : segment.kind === 'link' ? (
      <Link
        key={`link:${segment.href}`}
        to={segment.href}
        className="text-primary-text underline underline-offset-2"
      >
        {segment.text}
      </Link>
    ) : (
      <Fragment key={`text:${segment.text}`}>{segment.text}</Fragment>
    ),
  );
}

/** Bloom truncates a header that does not fit: give a long one a larger share. */
function columnFlex(header: string, index: number): number {
  return index === 0 ? 0.6 : Math.min(3.4, Math.max(1, header.length / 9));
}

function ScheduleTableView({ table }: { table: ScheduleTable }) {
  return (
    <div
      data-price-schedule-table={table.label}
      className="mt-5 overflow-x-auto rounded-2xl border border-border bg-surface"
    >
      <Table accessibilityLabel={table.label} minWidth={960}>
        <TableHeader>
          {table.columns.map((column, index) => (
            <TableColumn key={column} flex={columnFlex(column, index)}>
              {column}
            </TableColumn>
          ))}
        </TableHeader>
        <TableBody>
          {table.rows.map((row) => (
            <TableRow key={row[0]}>
              {table.columns.map((column, index) => (
                <TableCell key={column}>{row[index]}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ScheduleBlockView({
  block,
  language,
}: {
  block: ScheduleBlock;
  language: ScheduleLanguage;
}) {
  if (block.kind === 'table') return <ScheduleTableView table={block.table} />;
  if (block.kind === 'heading')
    return <h4 className="mt-8 text-xl font-medium leading-snug">{block.text}</h4>;
  return (
    <p className="mt-5 max-w-3xl text-pretty text-base leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
      <Inline text={block.text} language={language} />
    </p>
  );
}

/**
 * The plan price schedule the Terms (section 25.2.1) say is published here.
 * Every table is always rendered, whatever audience tab is selected above, so
 * the whole schedule is visible and in the prerendered HTML.
 */
export default function PriceScheduleSection() {
  const { locale } = useTranslation();
  const { language, schedule } = priceScheduleFor(locale);
  return (
    <section
      id="price-schedule"
      aria-labelledby="price-schedule-title"
      // The schedule is English where the page chrome is in a language we have not translated it into.
      lang={language === locale ? undefined : language}
      className="scroll-mt-[var(--site-header-occlusion-bottom)] bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))] py-16 text-foreground sm:py-24"
    >
      <div className="container">
        <h2 id="price-schedule-title" className="max-w-3xl text-heading-responsive-md">
          {schedule.title}
        </h2>
        {schedule.sections.map((section) => (
          <div key={section.title} className="mt-12 max-w-4xl">
            <h3 className="text-2xl font-medium leading-snug">{section.title}</h3>
            {section.blocks.map((block) => (
              <ScheduleBlockView
                key={`${block.kind}:${block.kind === 'table' ? block.table.label : block.text}`}
                block={block}
                language={language}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
