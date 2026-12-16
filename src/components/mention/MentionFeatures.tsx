import { useSceneAnchor } from '../../hooks/useSceneAnchor';
import BeyondMention from './BeyondMention';
import PinnedFeeds from './PinnedFeeds';
import './MentionFeatures.css';

export default function MentionFeatures() {
  const section = useSceneAnchor<HTMLDivElement>();
  return (
    <div ref={section} dir="ltr" lang="en">
      <PinnedFeeds />
      <BeyondMention />
    </div>
  );
}
