import type { ReactNode } from 'react';
import { fc } from '../../../lib/faircoin-links';
import { useFairCoinCopy } from '../copy';
import Button from '../cash/FairCoinButton';

/** Editorial FairCoin framing around the one-screen Buy / Sell card. */
export default function TradeShell({
  children,
  footnote,
}: {
  children: ReactNode;
  footnote?: ReactNode;
}) {
  const { trade } = useFairCoinCopy();
  return (
    <div
      data-faircoin-buy
      className="faircoin-editorial bg-card text-foreground [--buy-banner-height:0px] [body:has(.site-banner)_&]:[--buy-banner-height:var(--site-header-banner-visible-height)] pt-[calc(var(--site-header-height)+var(--buy-banner-height)+32px)] min-[760px]:pt-[calc(var(--site-header-height)+var(--buy-banner-height)+48px)] lg:pt-[calc(var(--site-header-height)+var(--buy-banner-height)+64px)] [&_.bloom-btn]:!bg-none [&_.bloom-btn::after]:!bg-none [&_.bloom-btn::after]:!shadow-none"
    >
      <section aria-labelledby="buy-title" className="container">
        <div className="mx-auto mb-7 max-w-[820px] text-center lg:mb-10">
          <h1 id="buy-title" className="text-balance text-page font-normal tracking-[-.015em]">
            {trade.title}
          </h1>
          <p className="mx-auto mt-4 max-w-[540px] text-balance text-body-xl leading-body text-muted-foreground">
            {trade.subtitle}
          </p>
        </div>
        <div className="faircoin-editorial-green relative isolate overflow-hidden rounded-[12px] bg-ring px-3 py-5 text-primary-foreground sm:px-6 sm:py-8 lg:rounded-[20px] lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[8%] top-[14%] hidden size-[36%] -rotate-12 bg-primary-foreground/5 [mask-image:url('/images/apps/faircoin.svg')] [mask-size:contain] [mask-repeat:no-repeat] lg:block"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-[9%] bottom-[5%] hidden size-[38%] rotate-12 bg-primary-foreground/5 [mask-image:url('/images/apps/faircoin.svg')] [mask-size:contain] [mask-repeat:no-repeat] lg:block"
          />
          <div className="relative mx-auto max-w-[540px]">
            <div className="faircoin-editorial overflow-hidden rounded-[20px] bg-card p-4 text-foreground sm:p-7 lg:p-8">
              {children}
            </div>
            {footnote ? (
              <p className="mx-auto mt-5 max-w-[460px] px-2 text-center text-xs leading-relaxed">
                {footnote}
              </p>
            ) : null}
          </div>
        </div>
      </section>
      <section aria-labelledby="buy-how-title" className="container py-14 lg:py-24">
        <h2
          id="buy-how-title"
          className="mb-8 text-balance text-subtitle tracking-[-.02em] lg:mb-12"
        >
          {trade.howTitle}
        </h2>
        <div className="grid gap-8 md:grid-cols-3 md:gap-10">
          {trade.how.map(([number, heading, copy]) => (
            <div key={number}>
              <span className="mb-4 block text-sm text-muted-foreground">{number}</span>
              <h3 className="mb-3 text-2xl leading-heading tracking-[-.02em]">{heading}</h3>
              <p className="max-w-[330px] text-base leading-relaxed text-muted-foreground">
                {copy}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-6 border-t border-border pt-8 md:flex-row md:items-center lg:mt-16">
          <p className="text-xl leading-tight">{trade.closing}</p>
          <div className="flex flex-wrap gap-3">
            <Button href={fc('/wallet/')}>{trade.closingWallet}</Button>
            <Button href={fc('/bridge/')}>{trade.closingBridge}</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
