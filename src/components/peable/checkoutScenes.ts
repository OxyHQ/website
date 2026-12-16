// Each scene illustrates one part of Peable's documented test flow. No
// credential, live QR code, customer identity or payment action is embedded.
export const checkoutScenes = [
  {
    kind: 'reader',
    name: 'At the counter',
    copy: 'Send the amount to a reader registered to your shop. In test mode you can simulate a tap before you connect hardware.',
    guide: '/developers/docs/peable/terminal/',
    label: 'Explore Terminal',
  },
  {
    kind: 'link',
    name: 'In a message',
    copy: 'Share a payment link by text or email. Customers can open the order on their own phone.',
    guide: '/developers/docs/peable/payment-links/',
    label: 'Explore payment links',
  },
  {
    kind: 'checkout',
    name: 'On your website',
    copy: 'Bring checkout into your site or open a page hosted by Peable. Customers review the order and choose a payment method.',
    guide: '/developers/docs/peable/checkout/',
    label: 'Explore checkout',
  },
  {
    kind: 'orbit',
    name: 'After the sale',
    copy: 'Check the payment status in Orbit, the merchant workspace. Your app can also listen for a signed payment event before it fulfills the order.',
    guide: '/developers/docs/peable/webhooks/',
    label: 'Learn about payment events',
  },
] as const;
