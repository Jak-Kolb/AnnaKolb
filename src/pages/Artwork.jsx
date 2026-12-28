import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useArt } from '../art/ArtProvider';
import CollectionIndex from '../components/CollectionIndex';
import CollectionPage from '../components/CollectionPage';

// The index of collections, or with ?collection=<folder> one that has no page of its own.
function Artwork() {
  const { ready, byKey } = useArt();
  const chosen = new URLSearchParams(useLocation().search).get('collection');
  const known = chosen && Object.prototype.hasOwnProperty.call(byKey, chosen);
  if (known) return <CollectionPage key={chosen} collectionKey={chosen} />;

  return (
    <div className="page">
      <h1 className="page-title">Artwork</h1>
      {ready && chosen && <p role="status">That collection is no longer available.</p>}
      <CollectionIndex />
      {ready && (
        <Link to="/abstract-art" className="text-link artwork-onward">
          Abstract Art
        </Link>
      )}
    </div>
  );
}

export default Artwork;
