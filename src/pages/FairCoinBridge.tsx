import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import BridgeContent from '../components/faircoin/bridge/BridgeContent';
import { useFairCoinCopy } from '../components/faircoin/copy';

export default function FairCoinBridgePage() {
  const { seo } = useFairCoinCopy();
  return (
    <BridgeLayout
      editorial
      title={seo.bridgeTitle}
      description={seo.bridgeDescription}
      canonicalPath="/faircoin/bridge"
    >
      <BridgeContent />
    </BridgeLayout>
  );
}
