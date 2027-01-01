import { useEffect, useRef } from 'react';
import { GemieChatSheet, type GemieChatSheetRef } from '@gemies/sdk/text';

interface AskGemiesSheetProps {
  /** Bumped on every press of Ask Gemies; each change presents the sheet. */
  askId: number;
  clientContext: string;
  welcomeSuggestions: { id: string; text: string }[];
}

/**
 * The Gemies chat sheet, in its own module so the provider can load the SDK lazily
 * instead of shipping it in the entry chunk. It mounts on the first press, so the
 * first `present()` runs as soon as the sheet is ready.
 * Text only: `@gemies/sdk/text` is the same sheet without the voice call, and
 * without bundling it (the root entry offers a call by default).
 */
export default function AskGemiesSheet({
  askId,
  clientContext,
  welcomeSuggestions,
}: AskGemiesSheetProps) {
  const ref = useRef<GemieChatSheetRef>(null);

  useEffect(() => {
    if (askId > 0) ref.current?.present();
  }, [askId]);

  return (
    <GemieChatSheet
      ref={ref}
      clientContext={clientContext}
      welcomeSuggestions={welcomeSuggestions}
    />
  );
}
