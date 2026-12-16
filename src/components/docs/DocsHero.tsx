import type { ReactNode } from 'react';
import ContourArt, { type ContourShape } from '../brand/ContourArt';
import './DocsIntroPage.css';

export default function DocsHero({
  shape,
  children,
}: {
  shape: ContourShape;
  children: ReactNode;
}) {
  return (
    <header className="docs-intro-hero">
      <div className="docs-intro-backdrop build-theme" data-docs-hero-animation aria-hidden>
        <ContourArt shape={shape} compact />
      </div>
      <div className="container">{children}</div>
    </header>
  );
}
