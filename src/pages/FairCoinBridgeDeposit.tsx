import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import DepositApp from '../components/faircoin/bridge/DepositApp';
import { useFairCoinCopy } from '../components/faircoin/copy';

/** Request a FairCoin deposit address and follow a FAIR → WFAIR deposit. */
export default function FairCoinBridgeDepositPage() {
  const { seo } = useFairCoinCopy();
  return (
    <BridgeLayout
      title={seo.depositTitle}
      description={seo.depositDescription}
      canonicalPath="/faircoin/bridge/deposit"
    >
      <DepositApp />
    </BridgeLayout>
  );
}
