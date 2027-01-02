/** The last text someone tried to send, and the id that makes sending it again harmless. */
export interface SendAttempt {
  text: string;
  clientRequestId: string;
}

/**
 * The attempt to send `text` with. The same text keeps its id, so a reply whose
 * answer was lost on the way is not posted twice; different text is another
 * message. Forget the attempt once a send succeeds.
 */
export function nextAttempt(previous: SendAttempt | null, text: string): SendAttempt {
  return previous?.text === text ? previous : { text, clientRequestId: crypto.randomUUID() };
}
