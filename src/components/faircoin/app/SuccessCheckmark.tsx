import { RiCheckboxCircleFill } from '@oxy.so/bloom/icons/RiCheckboxCircleFill';

export default function SuccessCheckmark() {
  return (
    <div className="relative flex h-16 w-16 items-center justify-center sm:h-20 sm:w-20">
      <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 sm:h-20 sm:w-20">
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 text-primary sm:h-10 sm:w-10 [&_svg]:size-full"
        >
          <RiCheckboxCircleFill width={32} height={32} fill="currentColor" />
        </span>
      </span>
    </div>
  );
}
