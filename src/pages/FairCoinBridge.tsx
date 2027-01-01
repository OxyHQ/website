import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import BridgeContent from '../components/faircoin/bridge/BridgeContent';
import { FAIRCOIN_APP_SEO } from '../lib/faircoin-app-seo';

export default function FairCoinBridgePage() {
  return (
    <BridgeLayout editorial {...FAIRCOIN_APP_SEO.bridge}>
      <BridgeContent />
    </BridgeLayout>
  );
}
