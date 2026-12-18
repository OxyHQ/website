import { useState, type ReactNode } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@oxy.so/bloom/accordion';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import { BrandScope } from '../../theme/BrandScope';

/**
 * A question-and-answer band: the heading holds its own column on the left, the
 * questions stack down the right, and the rules between them carry the
 * structure instead of cards. Reusable — it takes its questions, so any page
 * can put its own set in it.
 *
 * `slices/FaqAccordion` is the same list in the `slice-theme` type system (the
 * ramp that only exists on pages opting in with the class on their root). Both
 * render through `FaqList` below, so the site has one FAQ accordion.
 */

export interface FaqEntry {
  /** Stable key for callers that coordinate an open row with external content. */
  value?: string;
  question: string;
  answer: ReactNode;
}

export type FaqGroup = {
  id?: string;
  title?: string;
} & ({ items: readonly FaqEntry[]; content?: never } | { content: ReactNode; items?: never });

export type FaqOpenValue = string | string[] | undefined;

interface FaqSectionProps {
  id?: string;
  /** The heading over the set. */
  title: string;
  /** Optional supporting copy or action shown with the heading. */
  description?: ReactNode;
  items?: readonly FaqEntry[];
  groups?: readonly FaqGroup[];
  /** Heading level. One `h1` per page, so a section defaults to `h2`. */
  as?: 'h2' | 'h3';
  staticTitle?: boolean;
  className?: string;
}

/**
 * The question list, on Bloom's `Accordion` — Bloom paints the rows, the rule
 * between them and the chevron; the caller sets only the type.
 *
 * A closed answer stays MOUNTED: Bloom collapses it to zero height rather than
 * unmounting it, so every answer is in the prerendered HTML for search engines
 * and find-in-page. The collapse alone would leave a closed answer's links in
 * the tab order and its text in the accessibility tree, which is what `inert`
 * on it is for.
 *
 * Controlled when `onValueChange` is passed (so several lists can share one
 * open row), otherwise it keeps its own.
 */
export function FaqList({
  items,
  idPrefix,
  type = 'single',
  value: controlledValue,
  onValueChange,
  questionClassName = 'text-lg font-medium leading-label text-primary-text md:text-xl',
  answerClassName = 'max-w-2xl pb-3 pe-6 text-base leading-prose text-foreground/75 md:pb-4 md:text-lg',
  itemStyle,
}: {
  items: readonly FaqEntry[];
  /** Makes the row values unique when several lists share one `value`. */
  idPrefix: string;
  type?: 'single' | 'multiple';
  value?: FaqOpenValue;
  onValueChange?: (next: FaqOpenValue) => void;
  questionClassName?: string;
  answerClassName?: string;
  /** Layout only (padding): Bloom paints the rows. */
  itemStyle?: { paddingLeft?: number; paddingRight?: number };
}) {
  const [ownValue, setOwnValue] = useState<FaqOpenValue>(type === 'multiple' ? [] : undefined);
  const value = onValueChange ? controlledValue : ownValue;
  const setValue = onValueChange ?? setOwnValue;
  const isOpen = (rowId: string) =>
    Array.isArray(value) ? value.includes(rowId) : value === rowId;

  return (
    <Accordion type={type} value={value} onValueChange={setValue}>
      {items.map((item, index) => {
        const rowId = item.value ?? `${idPrefix}-${index}`;
        return (
          <AccordionItem
            key={rowId}
            value={rowId}
            style={[itemStyle, index === items.length - 1 && { borderBottomWidth: 0 }]}
          >
            <AccordionTrigger>
              <span className={`block text-start ${questionClassName}`}>{item.question}</span>
            </AccordionTrigger>
            <AccordionContent>
              <div inert={!isOpen(rowId)} className={answerClassName}>
                {item.answer}
              </div>
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

export const FAQ_SURFACE =
  'scroll-mt-[var(--site-header-occlusion-bottom)] bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]';

/** The rows keep the gutter the band's rounded corners need. */
const FAQ_ROW_STYLE = { paddingLeft: 16, paddingRight: 16 };
const PANEL_CLASS =
  'overflow-hidden rounded-[2rem] bg-[color-mix(in_srgb,var(--background)_84%,var(--primary))]';

export default function FaqSection({
  id,
  title,
  description,
  items,
  groups: groupsProp,
  as = 'h2',
  staticTitle,
  className = '',
}: FaqSectionProps) {
  const groups = groupsProp ?? [{ items: items ?? [] }];
  // One open answer across every group, as before: each group's list is handed
  // the same value, and a list naming none of its own rows shows none open.
  const [openId, setOpenId] = useState<FaqOpenValue>(undefined);

  return (
    <BrandScope className={className}>
      <section id={id} className={`w-full ${className}`}>
        <div className="container">
          <div className="faq-layout grid w-full gap-10 py-16 md:py-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-x-(--layout-column-gap)">
            <div className="faq-intro min-w-0 self-start lg:pt-2 motion-safe:lg:sticky motion-safe:lg:top-[max(var(--site-header-occlusion-bottom),28svh)]">
              <AnimatedTitle
                as={as}
                static={staticTitle}
                className="text-heading-responsive-lg text-balance [overflow-wrap:anywhere] font-medium text-tertiary-text [&>p]:font-medium"
              >
                {title}
              </AnimatedTitle>
              {description && (
                <div className="mt-5 max-w-lg text-base leading-prose text-foreground/75 md:text-lg">
                  {description}
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-8">
              {groups.map((group, groupIndex) => (
                <div
                  id={group.id}
                  className="scroll-mt-[calc(var(--site-header-occlusion-bottom)+1.5rem)]"
                  key={group.title ?? `faq-group-${groupIndex}`}
                >
                  {group.title && (
                    <h3 className="mb-3 px-1 text-base font-medium leading-label tracking-normal text-foreground">
                      {group.title}
                    </h3>
                  )}
                  <div className={PANEL_CLASS}>
                    {group.items ? (
                      <FaqList
                        items={group.items}
                        idPrefix={`faq-${groupIndex}`}
                        value={openId}
                        onValueChange={setOpenId}
                        itemStyle={FAQ_ROW_STYLE}
                      />
                    ) : (
                      group.content
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </BrandScope>
  );
}
