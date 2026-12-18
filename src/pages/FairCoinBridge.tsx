import BridgeLayout from '../components/faircoin/bridge/BridgeLayout';
import BridgeContent from '../components/faircoin/bridge/BridgeContent';

const SEO_TITLE = 'FairCoin bridge (WFAIR on Base) — fairco.in';
const SEO_DESCRIPTION =
  'Technical reference for the WFAIR bridge — 1:1 wrapped FairCoin on Base. Contract, source, status, reserves, API endpoints.';

export default function FairCoinBridgePage() {
  return (
    <BridgeLayout title={SEO_TITLE} description={SEO_DESCRIPTION} canonicalPath="/faircoin/bridge">
      <BridgeContent />
    </BridgeLayout>
  );
}
