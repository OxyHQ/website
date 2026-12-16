import type { FaqGroup } from '../sections/FaqSection';
import UnderlineLink from '../slices/UnderlineLink';
import { COMMONS_PLAY_URL } from './commonsData';

export const commonsFaqGroups = [
  {
    title: 'Getting started',
    items: [
      {
        question: 'What is Commons?',
        answer:
          'Commons is the app that holds your Oxy ID. It uses a private key on your phone to sign in to Oxy apps and lets you review requests before you approve them.',
      },
      {
        question: 'Do I need Commons to use Oxy apps?',
        answer:
          'No. You can use an Oxy account without Commons. Choose Commons if you want to manage your identity key on your phone.',
      },
      {
        question: 'Where can I get Commons?',
        answer: (
          <>
            Download Commons for Android from{' '}
            <UnderlineLink href={COMMONS_PLAY_URL} external>
              Google Play
            </UnderlineLink>
            . Commons isn’t on the App Store yet.
          </>
        ),
      },
    ],
  },
  {
    title: 'Signing in',
    items: [
      {
        question: 'How do I sign in on another device?',
        answer:
          'Choose the Commons option in the sign-in flow. Scan the QR code with Commons or enter the sign-in code in the app. Check the request, then tap “Confirm identity” and use your phone’s biometrics or passcode.',
      },
      {
        question: 'What if I didn’t ask to sign in?',
        answer:
          'Tap “This wasn’t me” to stop the request and report it. Only confirm a request you just started yourself on a device you trust.',
      },
      {
        question: 'Can I add Oxy sign-in to my app?',
        answer: (
          <>
            Yes. The <UnderlineLink href="/developers/docs/">developer documentation</UnderlineLink>{' '}
            covers registering an app and setting up Sign in with Oxy.
          </>
        ),
      },
    ],
  },
  {
    title: 'Keys and recovery',
    items: [
      {
        question: 'What does self-custody mean?',
        answer: (
          <>
            You hold the private key that proves you control your identity. Your phone signs
            requests with that key. The requesting app doesn’t need the key itself. Read more in the{' '}
            <UnderlineLink href="/transparency/legal/privacy/">privacy policy</UnderlineLink>.
          </>
        ),
      },
      {
        question: 'What is the recovery phrase for?',
        answer:
          'The 12 words let you restore the identity you created in Commons on another device. Anyone with those words can restore it too. Keep them somewhere safe offline and never enter them on this website.',
      },
      {
        question: 'Can I make an encrypted backup?',
        answer:
          'Open Backup & recovery in Commons settings to see the options for your identity. If you imported a private key directly, it has no recovery phrase and the encrypted backup option is unavailable.',
      },
    ],
  },
] satisfies FaqGroup[];

// The site-wide FAQ directory shows Commons as one group.
export const commonsFaqItems = commonsFaqGroups.flatMap((group) => group.items);
