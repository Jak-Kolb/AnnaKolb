import React from 'react';
import { Link } from 'react-router-dom';
import CollectionIndex from '../components/CollectionIndex';

function AbstractArt() {
  return (
    <div className="page">
      <h1 className="page-title">Abstract Art</h1>
      <CollectionIndex section="abstract" />
      <Link to="/artwork" className="text-link">
        Explore artwork
      </Link>
    </div>
  );
}

export default AbstractArt;
