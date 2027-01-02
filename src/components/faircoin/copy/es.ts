import type { FairCoinCopy } from './en';

const es: FairCoinCopy = {
  formatLocale: 'es-ES',
  seo: {
    landingTitle: 'FairCoin (Fair Coin): moneda ética gestionada por la comunidad',
    landingDescription:
      'Una moneda ética para el intercambio diario, las comunidades locales y los proyectos compartidos. Descubre FairCoin y gestiona tus propias monedas con FAIRWallet.',
    walletTitle: 'FAIRWallet, tu monedero de FairCoin',
    walletDescription:
      'FAIRWallet es el monedero oficial sin custodia de FairCoin. Envía, recibe y gestiona FairCoin con tus propias claves en Android, macOS, Windows y Linux.',
  },
  motion: {
    play: 'Reproducir animaciones',
    pause: 'Pausar animaciones',
    scenes: {
      send: 'envío',
      pockets: 'bolsillos',
      review: 'revisión del pago',
      unlock: 'desbloqueo',
      bridge: 'conexión con Base',
    },
  },
  intro: {
    label: 'Te damos la bienvenida a FairCoin',
    skip: 'Saltar la introducción →',
    left: ['Una moneda', 'FairCoin'],
    right: ['compartida', 'para el día a día'],
  },
  landing: {
    heroTitle: ['Paga con', 'FairCoin.'],
    heroBody:
      'FairCoin es una moneda gestionada por la comunidad. Envía FAIR a un amigo, paga en un comercio local o contribuye a un proyecto compartido.',
    getStarted: 'Descarga FAIRWallet',
    wallet: {
      title: 'Tú controlas tu monedero',
      body: 'FAIRWallet guarda tus claves en tu dispositivo. Consulta tu saldo, recibe FAIR y comprueba el destino de cada pago.',
      cta: 'Conoce FAIRWallet',
    },
    values: {
      title: 'Recibe FAIR.',
      body: 'Muestra tu código QR en FAIRWallet. Otra persona puede escanearlo y enviarte FAIR directamente al monedero.',
      cta: 'Consigue FairCoin',
    },
    meaning: {
      title: 'Paga en tu barrio.',
      body: 'Busca un comercio en el mapa de FAIRWallet. Acordad el precio, escanea su código y revisa el importe antes de enviar.',
    },
    pockets: {
      title: 'Un bolsillo para cada plan',
      body: 'Reserva FAIR para tu próximo viaje en un bolsillo aparte. Vuelve al bolsillo principal para pagar la compra.',
    },
    send: {
      title: 'Antes de enviar',
      body: 'Elige un contacto o escanea una dirección de FairCoin. Comprueba el destinatario, el importe en FAIR y la comisión de red antes de confirmar.',
    },
    security: {
      title: 'Protege tu monedero',
      body: 'Un PIN bloquea la app en tu dispositivo. La frase de recuperación te permite restaurar el monedero en uno nuevo. Guárdala en privado.',
    },
    pilot: {
      title: '¿Qué podrías ofrecer?',
      body: 'Lo que ofrece tu proyecto puede ser justo lo que otro necesita. El piloto pondrá en contacto a proyectos independientes para probar pequeños intercambios en FAIR.',
    },
    community: {
      title: 'Código abierto.',
      body: 'La comunidad crea y mantiene el software de FairCoin. Explora el código, informa de un error o propón una mejora.',
      cta: 'FairCoin en GitHub',
    },
    numbersTitle: 'FairCoin en cifras',
  },
  closingTitle: ['FairCoin da', 'sentido al dinero.'],
  stats: {
    price: 'Precio de WFAIR · USD',
    unavailable: 'No disponible',
    lastQuote: 'Última cotización disponible',
    marketPrice: 'Mercado en Base',
    circulation: 'FAIR en circulación',
    lastSnapshot: 'Últimos datos disponibles',
    nativeSupply: 'Suministro nativo de FairCoin',
    latestBlock: 'Último bloque',
    mainnet: 'Red principal de FairCoin',
    cta: 'Empezar',
    source: 'Precio de mercado de WFAIR en Base.',
    lastQuoteAt: 'Última cotización:',
    quoteUpdated: 'Cotización actualizada:',
  },
  walletPage: {
    tagline: 'Envía y recibe FairCoin con tus propias claves.',
    quickTitle: 'Tu monedero, en tu dispositivo.',
    keys: 'Tus claves se quedan en tu dispositivo. Guarda la frase de recuperación donde solo tú puedas acceder a ella.',
    note: 'Usa FAIRWallet hoy en tu navegador. Las aplicaciones para Android, macOS, Windows y Linux aún no están publicadas, y el código fuente es público en GitHub. Se aplican comisiones de red. Las pantallas y los saldos son ejemplos.',
    features: {
      send: {
        title: 'Envía directamente',
        body: 'Envía FairCoin directamente a otro monedero. Revisa los detalles y envía.',
      },
      activity: {
        title: 'Consulta tu actividad',
        body: 'Lleva la cuenta exacta del FairCoin que has enviado y recibido, todo en un solo lugar.',
      },
      receive: {
        title: 'Recibe con un código QR',
        body: 'Comparte la dirección de tu monedero o el código QR para recibir FairCoin de familiares y amistades.',
      },
      pockets: {
        title: 'Organiza tus bolsillos',
        body: 'Separa el dinero del día a día y tus planes de futuro en bolsillos, dentro de tu monedero.',
      },
      lock: {
        title: 'Bloquea tu monedero',
        body: 'Protege tu monedero con un PIN y activa el desbloqueo biométrico en los dispositivos compatibles.',
      },
    },
    securityTitle: 'Protege tu monedero',
    learnSecurity: 'Más sobre la seguridad',
    review: 'Revisa cada pago',
    recovery: 'Tus claves se quedan contigo',
    unlock: 'Desbloqueo con PIN y biometría',
    faqTitle: 'Preguntas frecuentes',
    faq: [
      [
        '¿Cómo envío FairCoin con FAIRWallet?',
        'Abre tu monedero y elige Enviar. Introduce la dirección de FairCoin de la otra persona o escanea su código QR, elige el importe y revisa la dirección y la comisión de red antes de confirmar.',
      ],
      [
        '¿Cuánto FairCoin puedo enviar?',
        'Puedes enviar hasta tu saldo disponible, dejando lo suficiente para la comisión de red. Las transacciones pendientes y los fondos destinados a staking pueden afectar al importe disponible.',
      ],
      [
        '¿Necesito saldo antes de poder enviar FairCoin?',
        'Sí. Tu monedero necesita FAIR nativo suficiente para cubrir el importe que quieres enviar y la comisión de red. Primero puedes recibir FAIR en la dirección de tu monedero.',
      ],
      [
        '¿Enviar FairCoin tiene comisión?',
        'Las transacciones en la cadena tienen una comisión de red. Revisa la comisión que muestra FAIRWallet antes de confirmar el pago.',
      ],
      [
        '¿Dónde puedo usar FAIRWallet?',
        'Abre el monedero web en wallet.fairco.in con el botón de esta página. Las aplicaciones para Android, macOS, Windows y Linux aún no tienen una versión publicada, así que hoy no hay nada que descargar de GitHub ni de una tienda de aplicaciones. El código fuente es público si quieres compilarlo tú mismo.',
      ],
      [
        '¿Puedo enviar FairCoin a alguien que no usa FAIRWallet?',
        'Sí, si tiene un monedero compatible con FairCoin nativo. Pídele su dirección de la red principal de FairCoin. El FAIR envuelto en Base usa otra red y no debe enviarse directamente a una dirección de FairCoin nativo.',
      ],
      [
        '¿Cómo protege FAIRWallet mi monedero?',
        'FAIRWallet es un monedero de autocustodia: las claves las controlas tú. Usa un PIN robusto, activa la biometría donde sea posible y mantén tu frase de recuperación en privado y bien guardada fuera de línea. Cualquiera que tenga esa frase puede acceder a tus monedas.',
      ],
    ],
    exploreTitle: 'Descubre más',
    explore: {
      home: { label: 'Dinero ético para el día a día', cta: 'Descubre FairCoin' },
      buy: { label: 'Consigue FairCoin para tu próximo pago', cta: 'Consigue FairCoin' },
      bridge: { label: 'Muévete entre FairCoin y Base', cta: 'Explora el puente' },
    },
    getWallet: 'Abre FAIRWallet',
    download: 'Abre FAIRWallet',
  },
  chrome: {
    homeLabel: 'Página principal de FairCoin',
    brandDescription:
      'Una criptomoneda gestionada por la comunidad. Descentralizada, justa y sin especulación. Mantenida por personas voluntarias desde 2014.',
    getFair: 'Consigue FAIR',
    network: 'Red',
    developers: 'Desarrolladores',
    community: 'Comunidad',
    explore: 'Explorar',
    run: 'Ejecutar',
    advanced: 'Avanzado',
    buy: 'Comprar',
    buyFairCoin: 'Comprar FairCoin',
    getWallet: 'Consigue un monedero',
    runMasternode: 'Monta un masternode',
    about: 'Acerca de',
    explorer: 'Explorador',
    source: 'Código fuente',
    bridge: 'Puente WFAIR',
    bridgeSource: 'Código del puente',
    tokenList: 'Lista de tokens',
    copyright:
      'fairco.in, mantenido por la comunidad. WFAIR es experimental. No es asesoramiento de inversión.',
    items: {
      buyUsdc: {
        title: 'Comprar con USDC',
        body: 'Paga USDC en Base y recibe FAIR en la cadena de FairCoin.',
      },
      redeem: { title: 'Canjear WFAIR', body: 'Quema WFAIR en Base a cambio de FAIR nativo.' },
      wallet: { title: 'Consigue un monedero', body: 'Envía y recibe FAIR con FAIRWallet.' },
      masternode: {
        title: 'Monta un masternode',
        body: 'Bloquea 5.000 FAIR en staking y gana recompensas por bloque.',
      },
      blockExplorer: {
        title: 'Explorador de bloques',
        body: 'Consulta bloques, transacciones y direcciones.',
      },
      liveStats: { title: 'Estadísticas en vivo', body: 'Hashrate, suministro, mempool y nodos.' },
      masternodes: { title: 'Masternodes', body: 'Lista de masternodes activos y recompensas.' },
      contract: { title: 'Contrato WFAIR', body: 'Verificado en la red principal de Base.' },
      fairwallet: {
        title: 'FAIRWallet',
        body: 'Un monedero que guarda tus claves en tu dispositivo.',
      },
      fairnode: { title: 'FAIRNode', body: 'Nodo completo de escritorio, instalado con un clic.' },
      core: { title: 'FairCoin Core', body: 'El daemon de referencia, compílalo desde el código.' },
      pool: { title: 'Pool de Uniswap', body: 'Pool v3 WFAIR/USDC en Base.' },
      github: {
        title: 'Organización en GitHub',
        body: 'Todo el código de FairCoin: cadena, monederos y puente.',
      },
      bridgeApi: { title: 'Puente WFAIR', body: 'Referencia de la API y panel de reservas.' },
      bridgeSource: {
        title: 'Código del puente',
        body: 'Servicio faircoin-bridge y contratos inteligentes.',
      },
      tokenList: {
        title: 'Lista de tokens',
        body: 'Lista estándar de tokens para importar WFAIR en monederos.',
      },
      coreSource: { title: 'FairCoin Core', body: 'Código del daemon de referencia.' },
      reddit: { title: 'Reddit', body: 'r/FairCoinOfficial: debates y sesiones de preguntas.' },
      telegram: { title: 'Telegram', body: 'Conversación diaria con quienes lo mantienen.' },
      twitter: { title: 'Twitter', body: 'Anuncios y novedades breves.' },
    },
  },
};

export default es;
