import { useRef, useState } from 'react';
import { useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import Navbar from '../components/layout/Navbar';
import PageShell from '../components/layout/PageShell';
import HomiioContent from '../components/homiio/HomiioContent';
import { APP_CARD_IMAGES } from '../data/appCardImages';

export default function HomiioPage() {
  const scenes = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scenes, offset: ['start start', 'end 48px'] });
  // Follow the landing's sky-to-cream gradient. At the FAQ the global theme resumes.
  const surface = useTransform(scrollYProgress, (progress) =>
    progress >= 1 ? 'page' : progress < 0.18 ? 'sky' : 'cream',
  );
  const fade = useTransform(scrollYProgress, [0.18, 0.32], [0, 1]);
  const [header, setHeader] = useState(surface.get());
  useMotionValueEvent(surface, 'change', setHeader);

  return (
    <PageShell
      seo={{
        title: 'Homiio, renting made transparent',
        description:
          'Transparent listings, values-based matching, an Oxy-powered trust signal and an assistant that knows tenant rights.',
        canonicalPath: '/homiio',
        ogImage: APP_CARD_IMAGES['/homiio'],
      }}
      navbar={
        <Navbar
          transparent={header !== 'page'}
          transparentOnScroll
          transparentOn={header === 'cream' ? 'light' : 'dark'}
          transparentNavClassName={header === 'cream' ? 'force-light' : undefined}
        />
      }
      mainClassName="flex-1"
    >
      <HomiioContent scenesRef={scenes} fade={fade} />
    </PageShell>
  );
}
