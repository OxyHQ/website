import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import WagmiAppProvider from '../components/faircoin/WagmiAppProvider';
import UnwrapApp from '../components/faircoin/unwrap/UnwrapApp';
import { FAIRCOIN_APP_SEO } from '../lib/faircoin-app-seo';

export default function FairCoinUnwrapPage() {
  return (
    <BridgeLayout {...FAIRCOIN_APP_SEO.unwrap}>
      <WagmiAppProvider>
        <UnwrapApp />
      </WagmiAppProvider>
    </BridgeLayout>
  );
}
