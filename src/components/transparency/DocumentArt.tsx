import ContourArt, { ContourCover } from '../brand/ContourArt';
import { documentDesign } from './documentDesign';
import './DocumentArt.css';

export default function DocumentArt({ path, cover = false }: { path: string; cover?: boolean }) {
  const art = documentDesign(path);
  if (!art) return null;
  if (cover) return <ContourCover {...art} />;
  return (
    <div className={`${art.theme} document-emblem`} aria-hidden="true">
      <ContourArt key={art.shape} shape={art.shape} compact />
    </div>
  );
}
