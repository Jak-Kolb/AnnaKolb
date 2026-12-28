import React from 'react';
import { useArt } from '../art/ArtProvider';
import CollectionIndex from '../components/CollectionIndex';
import Wordmark from '../components/Wordmark';
import './Home.css';

function Home() {
  const { picks } = useArt();
  return (
    <div className="page home">
      <Wordmark detail={picks.paint.length ? picks.paint[0].detail : null} />
      <CollectionIndex compact />
    </div>
  );
}

export default Home;
