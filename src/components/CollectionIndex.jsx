import React from 'react';
import { Link } from 'react-router-dom';
import { useArt } from '../art/ArtProvider';
import ArtImage from './ArtImage';
import { isHidden } from '../art/catalog';
import './CollectionIndex.css';

const ABSTRACT = ['abstract', 'canvas'];

function countLabel({ works }) {
  if (!works.length) return 'Coming soon.';
  return `${works.length} ${works.length === 1 ? 'work' : 'works'}`;
}

// Links to the collections. section is "artwork" or "abstract"; compact leaves out the pictures.
function CollectionIndex({ compact = false, section = 'artwork' }) {
  const { ready, collections, picks } = useArt();
  if (!ready) return null;

  // Home opens with the first pick of each kind, so the index shows the second.
  const second = [picks.opening, picks.cars, picks.landscapes].map((list) => list[1] || list[0]).filter(Boolean);
  const cover = ({ key, works }) => second.find((work) => work.category === key) || works[0];
  const shown = collections.filter(
    (c) => ABSTRACT.includes(c.key) === (section === 'abstract') && !isHidden(c)
  );

  return (
    <ul className={`collection-index${compact ? ' is-compact' : ''}`}>
      {shown.map((collection) => (
        <li key={collection.key}>
          <Link to={collection.href}>
            {!compact && collection.works.length > 0 && (
              <ArtImage
                work={cover(collection)}
                sizes="(min-width: 1024px) min(62vw, 1000px), 100vw"
                alt=""
              />
            )}
            <span className="collection-name">{collection.label}</span>{' '}
            <span className="collection-count">{countLabel(collection)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default CollectionIndex;
