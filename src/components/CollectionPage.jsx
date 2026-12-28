import React from 'react';
import { useArt } from '../art/ArtProvider';
import Gallery from './Gallery';
import '../pages/GalleryPage.css';

// One collection: its name and everything in it. collectionKey is a key of useArt().byKey.
function CollectionPage({ collectionKey }) {
  const collection = useArt().byKey[collectionKey];
  return (
    <div className="page gallery-page">
      <h1 className="page-title">{collection.label}</h1>
      <Gallery key={collectionKey} collection={collection} />
    </div>
  );
}

export default CollectionPage;
