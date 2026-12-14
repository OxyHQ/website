/**
 * The Oxy plan price schedule published on `/one/` (`#price-schedule`).
 *
 * Section 25.2.1 of the Terms says the standard price of each plan, its billing
 * period and what it includes are published on oxy.so/one, so this is the text
 * the Terms point at. Every figure is written as published, in each language's
 * own number format ("US$5.99" in English, "5,99 US$" in Spanish and Catalan);
 * nothing here is computed. `scripts/price-schedule.test.ts` pins the figures.
 *
 * The text is long-form legal-adjacent prose with a table per plan family, so
 * it lives here, per language, rather than in the 15 UI dictionaries: a locale
 * with no entry shows the English schedule (see `priceScheduleFor`).
 *
 * Inline markup in a paragraph: `**bold**` and `[label](linkKey)`, where
 * `linkKey` is a key of `SCHEDULE_LINKS`.
 */

import { localizeLegalHref } from '../lib/transparency';

export type ScheduleLanguage = 'en' | 'es' | 'ca';

export interface ScheduleTable {
  /** Accessible name of the table (the plan family's bold lead-in). */
  label: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}

export type ScheduleBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'table'; table: ScheduleTable };

export interface ScheduleSection {
  title: string;
  blocks: readonly ScheduleBlock[];
}

export interface PriceSchedule {
  title: string;
  sections: readonly ScheduleSection[];
}

/** Where a `[label](key)` link in a paragraph goes. Paths are the English URLs. */
export const SCHEDULE_LINKS = {
  /** Terms, section 23.6 (Boost, paid promotion): the 6th sub-heading of the 24th section. */
  termsBoost: '/transparency/legal/terms/#section-24-heading-6',
} as const;

export type ScheduleLinkKey = keyof typeof SCHEDULE_LINKS;

export type ScheduleSegment =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'link'; text: string; href: string };

const INLINE = /\*\*(.+?)\*\*|\[(.+?)\]\((\w+)\)/g;

/**
 * A paragraph's inline markup as segments. A link points at the Terms in the
 * paragraph's own language, so the Spanish schedule links the Spanish Terms.
 */
export function scheduleSegments(text: string, language: ScheduleLanguage): ScheduleSegment[] {
  const segments: ScheduleSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) segments.push({ kind: 'text', text: text.slice(last, match.index) });
    const [, strong, label = '', key = ''] = match;
    segments.push(
      strong !== undefined
        ? { kind: 'strong', text: strong }
        : {
            kind: 'link',
            text: label,
            href: localizeLegalHref(SCHEDULE_LINKS[key as ScheduleLinkKey], language),
          },
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ kind: 'text', text: text.slice(last) });
  return segments;
}

const p = (text: string): ScheduleBlock => ({ kind: 'paragraph', text });
const h = (text: string): ScheduleBlock => ({ kind: 'heading', text });
const table = (label: string, columns: string[], rows: string[][]): ScheduleBlock => ({
  kind: 'table',
  table: { label, columns, rows },
});

const en: PriceSchedule = {
  title: 'Plan prices and features',
  sections: [
    {
      title: 'Mention Plus',
      blocks: [
        p(
          '**What it is.** Mention Plus ("**Plus**") is a paid subscription for Mention. Everything else in Mention, including your profile, federation, multilingual posts and Deck, and the public counters on each post (likes, replies and boosts), stays free.',
        ),
        p(
          '**Price.** At the date of these Terms the standard price is **US$5.99 per month or US$57.50 per year**, including VAT and other taxes that apply, as section 11.2 explains.',
        ),
        p(
          '**What Plus includes.** Plus includes: (a) advanced insights, the detailed statistics about your posts and audience; (b) scheduled posts; (c) editing posts, with the time window shown in the app; and (d) longer videos, up to the limit shown in the app. What each plan includes is shown in the app before you buy. We may add features to Plus. We may also move a feature from Free to Plus, and we will announce that publicly. Moving a feature never changes what you have already paid for during your current paid period.',
        ),
      ],
    },
    {
      title: 'Allo Plus',
      blocks: [
        p(
          '**What it is.** Allo Plus lets you upload photos and videos in original quality. Standard and HD upload quality stay free for everyone. Everything else in Allo stays free.',
        ),
        p(
          '**Price.** At the date of these Terms the price is **US$2.99 per month**, including VAT and other taxes that apply, as section 11.2 explains.',
        ),
      ],
    },
    {
      title: 'Oxy One',
      blocks: [
        p(
          '**Free.** You can use Oxy and the free features of each app without a paid Oxy One plan. The Free row is not a paid contract: it has 2 GB of shared storage, no monthly Oxy One credit allowance, and you can buy extra credits at the standard price.',
        ),
        h('Plans and prices'),
        p(
          '**Price and tax.** At the date of these Terms the standard prices below are in US dollars and **include VAT and other taxes that apply**, as section 11.2 explains. The amount that applies to you is the total shown at checkout. There is no free trial. You can pay monthly or annually. Annual billing is 20% less than twelve monthly payments, rounded to the nearest cent.',
        ),
        p(
          '**Personal (individual).** Go includes Alia Go, Mention Plus, Noted+ and Homiio Plus. Pro, Max and Ultra also include Inbosh Plus and Clarity Plus, and include Alia Pro, Alia Max or Alia Ultra respectively. Free includes none of those subscriptions.',
        ),
        table(
          'Personal (individual)',
          ['Plan', 'Monthly', 'Annual', 'Storage', 'Credits a month', 'Extra-credit discount'],
          [
            ['Free', 'US$0', '—', '2 GB', '—', '0%'],
            ['Go', 'US$15', 'US$144', '20 GB', '4,000', '5%'],
            ['Pro', 'US$29.99', 'US$287.90', '100 GB', '10,000', '10%'],
            ['Max', 'US$99', 'US$950.40', '500 GB', '50,000', '15%'],
            ['Ultra', 'US$400', 'US$3,840', '2 TB', '200,000', '20%'],
          ],
        ),
        p(
          '**Personal (Family).** A Family plan is for up to 6 people. Each person keeps their own account. The credit allowance and the storage pool are shared. The app subscriptions are the same as the individual Personal plan of the same name. The prices below are the family total, not a price per person. The person who bought the plan is the contracting party and can cancel or withdraw for the whole plan.',
        ),
        table(
          'Personal (Family)',
          ['Plan', 'Monthly', 'Annual', 'Storage', 'Credits a month', 'Extra-credit discount'],
          [
            ['Go', 'US$25', 'US$240', '40 GB', '8,000', '5%'],
            ['Pro', 'US$49', 'US$470.40', '200 GB', '20,000', '10%'],
            ['Max', 'US$169', 'US$1,622.40', '1 TB', '100,000', '15%'],
            ['Ultra', 'US$599', 'US$5,750.40', '4 TB', '300,000', '20%'],
          ],
        ),
        p(
          '**Creator.** Creator plans include Alia (Go, Pro, Max or Ultra, matching the plan name), Mention Plus, Noted+ and Mercaria Creator. Pro, Max and Ultra also include Inbosh Plus and Clarity Plus. They do not include Homiio Plus.',
        ),
        table(
          'Creator',
          ['Plan', 'Monthly', 'Annual', 'Storage', 'Credits a month', 'Extra-credit discount'],
          [
            ['Go', 'US$29', 'US$278.40', '20 GB', '10,000', '10%'],
            ['Pro', 'US$69', 'US$662.40', '100 GB', '25,000', '15%'],
            ['Max', 'US$149', 'US$1,430.40', '500 GB', '60,000', '20%'],
            ['Ultra', 'US$499', 'US$4,790.40', '2 TB', '250,000', '25%'],
          ],
        ),
        p(
          '**Business.** A Business plan is billed to an organisation: one base fee plus a paid seat for each member (at least one). Storage and the monthly credit allowance are a team pool (the base amount plus the per-seat amount for each paid seat). Included app subscriptions are Alia (matching the plan name), Mention Plus, Noted+, and, on Pro, Max and Ultra, Inbosh Plus and Clarity Plus. The organisation also chooses one of Mercaria or Homiio Plus. On Go the Mercaria option is Mercaria Go; on Pro and Max it is Mercaria Plus; on Ultra it is Mercaria Ultra. Homiio Plus is offered on every paid Business plan.',
        ),
        table(
          'Business',
          [
            'Plan',
            'Base a month',
            'Per seat a month',
            'Base storage + per seat',
            'Base credits + per seat a month',
            'Extra-credit discount',
          ],
          [
            ['Go', 'US$39', 'US$9', '20 GB + 5 GB', '8,000 + 2,000', '15%'],
            ['Pro', 'US$99.99', 'US$19', '100 GB + 10 GB', '25,000 + 5,000', '25%'],
            ['Max', 'US$199', 'US$29', '500 GB + 25 GB', '60,000 + 8,000', '30%'],
            ['Ultra', 'US$599', 'US$49', '2 TB + 50 GB', '200,000 + 15,000', '35%'],
          ],
        ),
        p(
          'Annual billing is 20% off both the base and the per-seat price: Go US$374.40 plus US$86.40 a seat a year; Pro US$959.90 plus US$182.40; Max US$1,910.40 plus US$278.40; Ultra US$5,750.40 plus US$470.40.',
        ),
        p(
          "**Business Boost allowance.** Each paid Business plan includes Boost worth US$50 a month (or the equivalent shown at checkout in your currency), which the organisation's Mention accounts can spend on the posts they choose. It renews every month, including on annual billing, does not roll over, has no cash value, cannot be transferred or exchanged for money, and is not refunded when the plan ends, other than for withdrawal and your legal rights. Boosts paid with it follow [section 23.6](termsBoost). Mention does not add a label to boosted posts. Where a post promotes the organisation's own goods, services or brand, the organisation must make clear in the post itself that it is advertising, as advertising and consumer law requires, and is responsible for doing so.",
        ),
      ],
    },
  ],
};

const es: PriceSchedule = {
  title: 'Precios y funciones de los planes',
  sections: [
    {
      title: 'Mention Plus',
      blocks: [
        p(
          '**Qué es.** Mention Plus («**Plus**») es una suscripción de pago de Mention. Todo lo demás en Mention, incluidos tu perfil, la federación, las publicaciones multilingües y Deck, y los contadores públicos de cada publicación (me gusta, respuestas y boosts), sigue siendo gratuito.',
        ),
        p(
          '**Precio.** En la fecha de estos Términos el precio estándar es de **5,99 US$ al mes o 57,50 US$ al año**, con el IVA y los demás impuestos que correspondan, como explica la sección 11.2.',
        ),
        p(
          '**Qué incluye Plus.** Plus incluye: (a) estadísticas avanzadas, es decir, las estadísticas detalladas sobre tus publicaciones y tu audiencia; (b) publicaciones programadas; (c) la edición de publicaciones, con el plazo que se muestra en la aplicación; y (d) vídeos más largos, hasta el límite que se muestra en la aplicación. Lo que incluye cada plan se muestra en la aplicación antes de comprar. Podemos añadir funciones a Plus. También podemos pasar una función de Free a Plus, y lo anunciaremos públicamente. Cambiar de plan una función nunca modifica lo que ya has pagado durante tu periodo de pago en curso.',
        ),
      ],
    },
    {
      title: 'Allo Plus',
      blocks: [
        p(
          '**Qué es.** Allo Plus te permite subir fotos y vídeos en calidad original. La calidad de subida Estándar y HD sigue siendo gratuita para todo el mundo. Todo lo demás en Allo sigue siendo gratuito.',
        ),
        p(
          '**Precio.** En la fecha de estos Términos el precio es de **2,99 US$ al mes**, con el IVA y los demás impuestos que correspondan, como explica la sección 11.2.',
        ),
      ],
    },
    {
      title: 'Oxy One',
      blocks: [
        p(
          '**Free.** Puedes usar Oxy y las funciones gratuitas de cada aplicación sin un plan de pago de Oxy One. La fila Free no es un contrato de pago: tiene 2 GB de almacenamiento compartido, no tiene asignación mensual de créditos de Oxy One, y puedes comprar créditos extra al precio estándar.',
        ),
        h('Planes y precios'),
        p(
          '**Precio e impuestos.** En la fecha de estos Términos, los precios estándar que figuran a continuación están en dólares estadounidenses e **incluyen el IVA y los demás impuestos que correspondan**, como explica la sección 11.2. El importe que se te aplica es el total que se muestra al pagar. No hay prueba gratuita. Puedes pagar mensual o anualmente. La facturación anual cuesta un 20 % menos que doce pagos mensuales, redondeado al céntimo más próximo.',
        ),
        p(
          '**Personal (individual).** Go incluye Alia Go, Mention Plus, Noted+ y Homiio Plus. Pro, Max y Ultra incluyen además Inbosh Plus y Clarity Plus, e incluyen Alia Pro, Alia Max o Alia Ultra respectivamente. Free no incluye ninguna de esas suscripciones.',
        ),
        table(
          'Personal (individual)',
          [
            'Plan',
            'Mensual',
            'Anual',
            'Almacenamiento',
            'Créditos al mes',
            'Descuento en créditos extra',
          ],
          [
            ['Free', '0 US$', '—', '2 GB', '—', '0 %'],
            ['Go', '15 US$', '144 US$', '20 GB', '4.000', '5 %'],
            ['Pro', '29,99 US$', '287,90 US$', '100 GB', '10.000', '10 %'],
            ['Max', '99 US$', '950,40 US$', '500 GB', '50.000', '15 %'],
            ['Ultra', '400 US$', '3.840 US$', '2 TB', '200.000', '20 %'],
          ],
        ),
        p(
          '**Personal (Family).** Un plan Family es para un máximo de 6 personas. Cada persona conserva su propia cuenta. La asignación de créditos y el fondo de almacenamiento se comparten. Las suscripciones de aplicaciones son las mismas que las del plan Personal individual del mismo nombre. Los precios siguientes son el total de la familia, no un precio por persona. La persona que compró el plan es la parte contratante y puede cancelar o desistir respecto de todo el plan.',
        ),
        table(
          'Personal (Family)',
          [
            'Plan',
            'Mensual',
            'Anual',
            'Almacenamiento',
            'Créditos al mes',
            'Descuento en créditos extra',
          ],
          [
            ['Go', '25 US$', '240 US$', '40 GB', '8.000', '5 %'],
            ['Pro', '49 US$', '470,40 US$', '200 GB', '20.000', '10 %'],
            ['Max', '169 US$', '1.622,40 US$', '1 TB', '100.000', '15 %'],
            ['Ultra', '599 US$', '5.750,40 US$', '4 TB', '300.000', '20 %'],
          ],
        ),
        p(
          '**Creator.** Los planes Creator incluyen Alia (Go, Pro, Max o Ultra, según el nombre del plan), Mention Plus, Noted+ y Mercaria Creator. Pro, Max y Ultra incluyen además Inbosh Plus y Clarity Plus. No incluyen Homiio Plus.',
        ),
        table(
          'Creator',
          [
            'Plan',
            'Mensual',
            'Anual',
            'Almacenamiento',
            'Créditos al mes',
            'Descuento en créditos extra',
          ],
          [
            ['Go', '29 US$', '278,40 US$', '20 GB', '10.000', '10 %'],
            ['Pro', '69 US$', '662,40 US$', '100 GB', '25.000', '15 %'],
            ['Max', '149 US$', '1.430,40 US$', '500 GB', '60.000', '20 %'],
            ['Ultra', '499 US$', '4.790,40 US$', '2 TB', '250.000', '25 %'],
          ],
        ),
        p(
          '**Business.** Un plan Business se factura a una organización: una cuota base más un puesto de pago por cada miembro (al menos uno). El almacenamiento y la asignación mensual de créditos son un fondo del equipo (la cantidad base más la cantidad por puesto por cada puesto de pago). Las suscripciones de aplicaciones incluidas son Alia (según el nombre del plan), Mention Plus, Noted+ y, en Pro, Max y Ultra, Inbosh Plus y Clarity Plus. La organización elige además una de las dos opciones, Mercaria o Homiio Plus. En Go, la opción de Mercaria es Mercaria Go; en Pro y Max es Mercaria Plus; en Ultra es Mercaria Ultra. Homiio Plus se ofrece en todos los planes Business de pago.',
        ),
        table(
          'Business',
          [
            'Plan',
            'Base al mes',
            'Por puesto al mes',
            'Almacenamiento base + por puesto',
            'Créditos base + por puesto al mes',
            'Descuento en créditos extra',
          ],
          [
            ['Go', '39 US$', '9 US$', '20 GB + 5 GB', '8.000 + 2.000', '15 %'],
            ['Pro', '99,99 US$', '19 US$', '100 GB + 10 GB', '25.000 + 5.000', '25 %'],
            ['Max', '199 US$', '29 US$', '500 GB + 25 GB', '60.000 + 8.000', '30 %'],
            ['Ultra', '599 US$', '49 US$', '2 TB + 50 GB', '200.000 + 15.000', '35 %'],
          ],
        ),
        p(
          'La facturación anual tiene un 20 % de descuento tanto en el precio base como en el precio por puesto: Go 374,40 US$ más 86,40 US$ por puesto al año; Pro 959,90 US$ más 182,40 US$; Max 1.910,40 US$ más 278,40 US$; Ultra 5.750,40 US$ más 470,40 US$.',
        ),
        p(
          '**Asignación de Boost de Business.** Cada plan Business de pago incluye Boost por valor de 50 US$ al mes (o el equivalente que se muestre al pagar en tu divisa), que las cuentas de Mention de la organización pueden gastar en las publicaciones que elijan. Se renueva cada mes, también con facturación anual, no se acumula, no tiene valor en efectivo, no se puede transferir ni canjear por dinero, y no se reembolsa cuando termina el plan, salvo el desistimiento y tus derechos legales. Los Boosts pagados con ella se rigen por [la sección 23.6](termsBoost). Mention no añade una etiqueta a las publicaciones impulsadas con Boost. Cuando una publicación promocione los bienes, servicios o marca propios de la organización, la organización debe dejar claro en la propia publicación que se trata de publicidad, como exige la normativa de publicidad y de consumo, y es responsable de hacerlo.',
        ),
      ],
    },
  ],
};

const ca: PriceSchedule = {
  title: 'Preus i funcions dels plans',
  sections: [
    {
      title: 'Mention Plus',
      blocks: [
        p(
          '**Què és.** Mention Plus ("**Plus**") és una subscripció de pagament per a Mention. Tota la resta de Mention, inclosos el teu perfil, la federació, les publicacions multilingües i Deck, i els comptadors públics de cada publicació (m\'agrada, respostes i boosts), continua sent gratuïta.',
        ),
        p(
          "**Preu.** A la data d'aquests Termes, el preu estàndard és de **5,99 US$ al mes o 57,50 US$ a l'any**, amb l'IVA i altres impostos aplicables inclosos, tal com explica la secció 11.2.",
        ),
        p(
          "**Què inclou Plus.** Plus inclou: (a) estadístiques avançades, és a dir, les estadístiques detallades sobre les teves publicacions i la teva audiència; (b) publicacions programades; (c) edició de publicacions, amb el termini que es mostra a l'aplicació; i (d) vídeos més llargs, fins al límit que es mostra a l'aplicació. El que inclou cada pla es mostra a l'aplicació abans que compris. Podem afegir funcions a Plus. També podem passar una funció de Free a Plus, i ho anunciarem públicament. Passar una funció d'un pla a un altre no canvia mai allò que ja has pagat per al teu període de pagament en curs.",
        ),
      ],
    },
    {
      title: 'Allo Plus',
      blocks: [
        p(
          "**Què és.** Allo Plus et permet pujar fotos i vídeos en qualitat original. La qualitat de pujada Estàndard i HD continua sent gratuïta per a tothom. Tota la resta d'Allo continua sent gratuïta.",
        ),
        p(
          "**Preu.** A la data d'aquests Termes, el preu és de **2,99 US$ al mes**, amb l'IVA i altres impostos aplicables inclosos, tal com explica la secció 11.2.",
        ),
      ],
    },
    {
      title: 'Oxy One',
      blocks: [
        p(
          "**Free.** Pots utilitzar Oxy i les funcions gratuïtes de cada aplicació sense un pla Oxy One de pagament. La fila Free no és un contracte de pagament: té 2 GB d'emmagatzematge compartit, cap assignació mensual de crèdits d'Oxy One, i pots comprar crèdits addicionals al preu estàndard.",
        ),
        h('Plans i preus'),
        p(
          "**Preu i impostos.** En la data d'aquests Termes, els preus estàndard següents són en dòlars dels Estats Units i **inclouen l'IVA i els altres impostos que s'apliquin**, tal com explica la secció 11.2. L'import que se t'aplica és el total que es mostra en el moment del pagament. No hi ha prova gratuïta. Pots pagar mensualment o anualment. La facturació anual és un 20% inferior a dotze pagaments mensuals, arrodonida al cèntim més proper.",
        ),
        p(
          "**Personal (individual).** Go inclou Alia Go, Mention Plus, Noted+ i Homiio Plus. Pro, Max i Ultra també inclouen Inbosh Plus i Clarity Plus, i inclouen Alia Pro, Alia Max o Alia Ultra respectivament. Free no inclou cap d'aquestes subscripcions.",
        ),
        table(
          'Personal (individual)',
          [
            'Pla',
            'Mensual',
            'Anual',
            'Emmagatzematge',
            'Crèdits al mes',
            'Descompte en crèdits addicionals',
          ],
          [
            ['Free', '0 US$', '—', '2 GB', '—', '0%'],
            ['Go', '15 US$', '144 US$', '20 GB', '4.000', '5%'],
            ['Pro', '29,99 US$', '287,90 US$', '100 GB', '10.000', '10%'],
            ['Max', '99 US$', '950,40 US$', '500 GB', '50.000', '15%'],
            ['Ultra', '400 US$', '3.840 US$', '2 TB', '200.000', '20%'],
          ],
        ),
        p(
          "**Personal (Family).** Un pla Family és per a un màxim de 6 persones. Cada persona conserva el seu propi compte. L'assignació de crèdits i l'espai d'emmagatzematge són compartits. Les subscripcions a aplicacions són les mateixes que les del pla Personal individual del mateix nom. Els preus següents són el total de la família, no un preu per persona. La persona que ha comprat el pla és la part contractant i pot cancel·lar o desistir per a tot el pla.",
        ),
        table(
          'Personal (Family)',
          [
            'Pla',
            'Mensual',
            'Anual',
            'Emmagatzematge',
            'Crèdits al mes',
            'Descompte en crèdits addicionals',
          ],
          [
            ['Go', '25 US$', '240 US$', '40 GB', '8.000', '5%'],
            ['Pro', '49 US$', '470,40 US$', '200 GB', '20.000', '10%'],
            ['Max', '169 US$', '1.622,40 US$', '1 TB', '100.000', '15%'],
            ['Ultra', '599 US$', '5.750,40 US$', '4 TB', '300.000', '20%'],
          ],
        ),
        p(
          '**Creator.** Els plans Creator inclouen Alia (Go, Pro, Max o Ultra, segons el nom del pla), Mention Plus, Noted+ i Mercaria Creator. Pro, Max i Ultra també inclouen Inbosh Plus i Clarity Plus. No inclouen Homiio Plus.',
        ),
        table(
          'Creator',
          [
            'Pla',
            'Mensual',
            'Anual',
            'Emmagatzematge',
            'Crèdits al mes',
            'Descompte en crèdits addicionals',
          ],
          [
            ['Go', '29 US$', '278,40 US$', '20 GB', '10.000', '10%'],
            ['Pro', '69 US$', '662,40 US$', '100 GB', '25.000', '15%'],
            ['Max', '149 US$', '1.430,40 US$', '500 GB', '60.000', '20%'],
            ['Ultra', '499 US$', '4.790,40 US$', '2 TB', '250.000', '25%'],
          ],
        ),
        p(
          "**Business.** Un pla Business es factura a una organització: una quota base més una plaça de pagament per a cada membre (com a mínim una). L'emmagatzematge i l'assignació mensual de crèdits són un fons de l'equip (l'import base més l'import per plaça per cada plaça de pagament). Les subscripcions a aplicacions incloses són Alia (segons el nom del pla), Mention Plus, Noted+ i, a Pro, Max i Ultra, Inbosh Plus i Clarity Plus. L'organització també tria una de les dues opcions, Mercaria o Homiio Plus. A Go, l'opció de Mercaria és Mercaria Go; a Pro i Max és Mercaria Plus; a Ultra és Mercaria Ultra. Homiio Plus s'ofereix en tots els plans Business de pagament.",
        ),
        table(
          'Business',
          [
            'Pla',
            'Base al mes',
            'Per plaça al mes',
            'Emmagatzematge base + per plaça',
            'Crèdits base + per plaça al mes',
            'Descompte en crèdits addicionals',
          ],
          [
            ['Go', '39 US$', '9 US$', '20 GB + 5 GB', '8.000 + 2.000', '15%'],
            ['Pro', '99,99 US$', '19 US$', '100 GB + 10 GB', '25.000 + 5.000', '25%'],
            ['Max', '199 US$', '29 US$', '500 GB + 25 GB', '60.000 + 8.000', '30%'],
            ['Ultra', '599 US$', '49 US$', '2 TB + 50 GB', '200.000 + 15.000', '35%'],
          ],
        ),
        p(
          "La facturació anual té un 20% de descompte tant sobre el preu base com sobre el preu per plaça: Go 374,40 US$ més 86,40 US$ per plaça a l'any; Pro 959,90 US$ més 182,40 US$; Max 1.910,40 US$ més 278,40 US$; Ultra 5.750,40 US$ més 470,40 US$.",
        ),
        p(
          "**Assignació Business Boost.** Cada pla Business de pagament inclou Boost per un valor de 50 US$ al mes (o l'equivalent que es mostri en el moment del pagament en la teva moneda), que els comptes de Mention de l'organització poden gastar en les publicacions que triïn. Es renova cada mes, també amb facturació anual, no s'acumula, no té valor en efectiu, no es pot transferir ni bescanviar per diners, i no es reemborsa quan el pla s'acaba, fora del desistiment i dels teus drets legals. Els Boost que es paguen amb ella segueixen [la secció 23.6](termsBoost). Mention no afegeix cap etiqueta a les publicacions impulsades amb Boost. Quan una publicació promocioni els béns, els serveis o la marca de la mateixa organització, l'organització ha de deixar clar a la mateixa publicació que és publicitat, tal com exigeix la normativa de publicitat i de consum, i és responsable de fer-ho.",
        ),
      ],
    },
  ],
};

export const PRICE_SCHEDULES: Record<ScheduleLanguage, PriceSchedule> = { en, es, ca };

/** The schedule in the reader's language, or the English one where there is no translation. */
export function priceScheduleFor(locale: string): {
  language: ScheduleLanguage;
  schedule: PriceSchedule;
} {
  const language: ScheduleLanguage = locale === 'es' || locale === 'ca' ? locale : 'en';
  return { language, schedule: PRICE_SCHEDULES[language] };
}
