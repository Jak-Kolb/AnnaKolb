import React from 'react';
import { useArt } from '../art/ArtProvider';
import { useViewer } from '../art/ViewerProvider';
import ArtImage from './ArtImage';
import './Gallery.css';

const BATCH = 12;

// `art` is what the pages passed before CollectionPage. It goes once they use that.
function Gallery({ collection: given, art }) {
  const { ready, byKey } = useArt();
  const collection = given || (art && art.length ? byKey[art[0].category] : null);
  const { open } = useViewer();
  if (!collection || !ready) return null;
  if (!collection.works.length) return <p>Coming soon.</p>;
  return (
    <ul className="gallery">
      {collection.works.slice(0, BATCH).map((work) => (
        <li key={work.key}>
          <button type="button" data-work={work.key} onClick={(event) => open(work, event.currentTarget)}>
            <ArtImage work={work} sizes="(min-width: 700px) 50vw, 100vw" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export default Gallery;
