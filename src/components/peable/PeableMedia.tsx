import { RiBankCardLine } from '@oxy.so/bloom/icons/RiBankCardLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiLink } from '@oxy.so/bloom/icons/RiLink';
import { peableImages as images } from './assets';
import type { checkoutScenes } from './checkoutScenes';

type PreviewKind = (typeof checkoutScenes)[number]['kind'];

function Preview({ kind }: { kind: PreviewKind }) {
  if (kind === 'reader') {
    return (
      <div className="peable-reader">
        <div className="flex flex-col items-center gap-[3cqw] rounded-[4cqw] bg-card py-[9cqw]">
          <img src={images.icon} alt="" className="size-[9cqw] rounded-[2cqw]" />
          <span className="font-medium">Front counter</span>
          <strong className="peable-amount">$25.00</strong>
          <span className="mt-[4cqw] inline-flex items-center gap-[1cqw]">
            <RiBankCardLine size={18} /> Tap card
          </span>
        </div>
        <div className="mx-auto my-[4cqw] h-[1cqw] w-1/3 rounded-full bg-card/30" />
      </div>
    );
  }

  if (kind === 'link') {
    return (
      <div className="peable-sheet w-[74%]">
        <div className="flex items-center gap-[3cqw]">
          <img src={images.icon} className="size-[9cqw] rounded-[2cqw]" alt="" />
          <span className="font-medium">Peable</span>
        </div>
        <img
          src={images.tile9}
          alt=""
          loading="lazy"
          className="my-[4cqw] h-[30cqw] w-full rounded-[3cqw] object-cover"
        />
        <div className="flex justify-between gap-[2cqw] font-medium">
          <span>Clay workshop</span>
          <span>$25.00</span>
        </div>
        <div className="mt-[5cqw] flex items-center gap-[2cqw] rounded-full bg-(--success-subtle) p-[3cqw] text-(--success-text)">
          <RiLink size={16} /> Link copied
        </div>
      </div>
    );
  }

  return (
    <div className="peable-sheet w-[83%]">
      <div className="flex items-center gap-[2cqw] border-b border-border pb-[4cqw] font-medium">
        <img src={images.icon} alt="" className="size-[7cqw] rounded-[2cqw]" />
        {kind === 'checkout' ? 'Pay with Peable' : 'Orbit by Peable'}
      </div>
      <div className="mt-[5cqw]">Clay workshop</div>
      <div className="mt-[1cqw] flex flex-wrap items-center justify-between gap-[2cqw]">
        <strong className="peable-amount">$25.00</strong>
        {kind === 'orbit' && (
          <span className="flex items-center gap-1 rounded-full bg-(--success-subtle) px-[2cqw] py-[1cqw] text-(--success-text)">
            <RiCheckLine size={16} /> Paid
          </span>
        )}
      </div>
      {kind === 'checkout' ? (
        <div className="mt-[7cqw] space-y-[2cqw]">
          <div className="flex items-center gap-[2cqw] rounded-[2cqw] border border-primary p-[3cqw]">
            <RiBankCardLine size={18} /> Card
          </div>
          <div className="rounded-[2cqw] border border-border p-[3cqw]">FairCoin</div>
        </div>
      ) : (
        <div className="mt-[5cqw]">
          {['Order', 'Method', 'Mode'].map((label, i) => (
            <div key={label} className="flex justify-between border-t border-border py-[2cqw]">
              <span className="text-muted-foreground">{label}</span>
              <span>{['#1042', 'Card', 'Test'][i]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PeableProductPreview({ kind }: { kind: PreviewKind }) {
  return (
    <div className="peable-preview" data-kind={kind} aria-hidden="true">
      <Preview kind={kind} />
    </div>
  );
}
