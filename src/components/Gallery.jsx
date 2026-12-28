import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useArt } from '../art/ArtProvider';
import { useViewer } from '../art/ViewerProvider';
import ArtImage, { openLabel } from './ArtImage';
import PetWall from './PetWall';
import './Gallery.css';

const BATCH = 12;

// How many of each collection are showing, kept for a visitor who leaves and comes back.
const shownCounts = new Map();

const SIZES = {
  cars: '(min-width: 700px) min(48vw, 744px), 100vw',
  mixed: '(min-width: 700px) min(54vw, 860px), 100vw',
  abstract: '(min-width: 700px) min(48vw, 744px), 100vw',
  canvas: '(min-width: 1024px) min(62vw, 1000px), 100vw',
};

function Grid({ collection, works, onOpen }) {
  const captioned = collection.layout === 'abstract' || collection.layout === 'canvas';
  return (
    <ul className={`gallery is-${collection.layout}`}>
      {works.map((work) => (
        <li key={work.key}>
          <button
            type="button"
            className="gallery-picture"
            data-work={work.key}
            aria-label={openLabel(work)}
            onClick={(event) => onOpen(work, event.currentTarget)}
          >
            <ArtImage work={work} sizes={SIZES[collection.layout]} alt="" />
          </button>
          {captioned && <p>{work.description || 'Description forthcoming.'}</p>}
        </li>
      ))}
    </ul>
  );
}

// Pictures this site could not prepare. Some browsers can still show the original files.
function MoreFiles({ collection }) {
  const [trying, setTrying] = useState(false);
  if (!trying) {
    return (
      <button type="button" className="text-link" onClick={() => setTrying(true)}>
        Try additional images
      </button>
    );
  }
  return (
    <ul className="gallery is-mixed">
      {collection.unsupported.map((work) => (
        <li key={work.key}>
          <ArtImage work={work} />
        </li>
      ))}
    </ul>
  );
}

// Everything in one collection, twelve works at a time.
// `art` is what the pages passed before CollectionPage. It goes once they use that.
function Gallery({ collection: given, art }) {
  const { ready, byKey } = useArt();
  const { open, currentKey } = useViewer();
  const collection = given || (art && art.length ? byKey[art[0].category] : null);
  const key = collection ? collection.key : '';
  const works = collection ? collection.works : [];

  const [count, setCount] = useState(() => shownCounts.get(key) || BATCH);
  const added = useRef(null);
  const root = useRef(null);

  // A work opened from a link or reached with Next is on the page when the viewer closes.
  const current = works.findIndex((work) => work.key === currentKey);
  const needed = Math.ceil((current + 1) / BATCH) * BATCH;
  const shown = Math.min(works.length, Math.max(count, needed));

  useEffect(() => {
    if (!works.length) return;
    shownCounts.set(key, Math.max(count, needed));
    if (needed > count) setCount(needed);
  }, [key, works.length, count, needed]);

  useLayoutEffect(() => {
    if (added.current === null) return;
    const first = root.current.querySelectorAll('[data-work]')[added.current];
    added.current = null;
    if (first) first.focus({ preventScroll: true });
  }, [shown]);

  if (!collection || !ready) return null;

  const isAbstract = collection.layout === 'abstract' || collection.layout === 'canvas';
  const back = (
    <Link to="/artwork" className="text-link">
      Explore artwork
    </Link>
  );

  if (!works.length) {
    return (
      <div className="gallery-empty">
        <p>
          {collection.unsupported.length
            ? 'The pictures in this collection can’t be shown here yet.'
            : 'Coming soon.'}
        </p>
        {collection.unsupported.length > 0 && <MoreFiles collection={collection} />}
        {back}
      </div>
    );
  }

  const visible = works.slice(0, shown);
  const left = works.length - shown;
  const showMore = () => {
    added.current = shown;
    setCount(shown + BATCH);
  };

  return (
    <div ref={root}>
      {collection.layout === 'animals' ? (
        <PetWall works={visible} onOpen={open} />
      ) : (
        <Grid collection={collection} works={visible} onOpen={open} />
      )}
      <div className="gallery-more">
        <p role="status">
          {left ? `${shown} of ${works.length} shown` : `${works.length} ${works.length === 1 ? 'work' : 'works'}`}
        </p>
        {left > 0 && (
          <button type="button" className="solid-button" onClick={showMore}>
            Show {Math.min(left, BATCH)} more
          </button>
        )}
        {collection.layout === 'animals' && (
          <Link to="/contact" className="text-link">
            Ask about a portrait
          </Link>
        )}
        {isAbstract && back}
        {collection.unsupported.length > 0 && <MoreFiles collection={collection} />}
      </div>
    </div>
  );
}

export default Gallery;
