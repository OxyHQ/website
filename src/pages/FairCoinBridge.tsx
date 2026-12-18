import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import BridgeContent from '../components/faircoin/bridge/BridgeContent';

const SEO_TITLE = 'FairCoin Bridge, FAIR and WFAIR on Base';
const SEO_DESCRIPTION =
  'See how the custodial bridge moves FAIR between FairCoin and Base. Check the latest reserve snapshot, the WFAIR contract and the bridge API.';

export default function FairCoinBridgePage() {
  return (
    <BridgeLayout
      editorial
      title={SEO_TITLE}
      description={SEO_DESCRIPTION}
      canonicalPath="/faircoin/bridge"
    >
      <BridgeContent />
    </BridgeLayout>
  );
}
