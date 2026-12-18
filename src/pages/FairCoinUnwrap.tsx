import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import WagmiAppProvider from '../components/faircoin/WagmiAppProvider';
import UnwrapApp from '../components/faircoin/unwrap/UnwrapApp';

const SEO_TITLE = 'Redeem WFAIR back to FairCoin';
const SEO_DESCRIPTION =
  'Burn WFAIR on Base and receive native FAIR on the FairCoin chain. 1:1 redemption through the official FairCoin bridge.';

export default function FairCoinUnwrapPage() {
  return (
    <BridgeLayout title={SEO_TITLE} description={SEO_DESCRIPTION} canonicalPath="/faircoin/unwrap">
      <WagmiAppProvider>
        <UnwrapApp />
      </WagmiAppProvider>
    </BridgeLayout>
  );
}
