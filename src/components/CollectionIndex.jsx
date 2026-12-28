import React from 'react';
import { Link } from 'react-router-dom';
import { useArt } from '../art/ArtProvider';

// Links to the collections. section is "artwork" or "abstract"; compact leaves out the pictures.
function CollectionIndex({ compact = false, section = 'artwork' }) {
  const { collections } = useArt();
  const abstract = ['abstract', 'canvas'];
  const shown = collections.filter((c) => abstract.includes(c.key) === (section === 'abstract'));
  return (
    <ul className={compact ? 'collection-index is-compact' : 'collection-index'}>
      {shown.map((collection) => (
        <li key={collection.key}>
          <Link to={collection.href} className="text-link">
            {collection.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default CollectionIndex;
