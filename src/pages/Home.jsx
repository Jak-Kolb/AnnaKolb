import React from 'react';
import { Link } from 'react-router-dom';
import { useArt } from '../art/ArtProvider';
import { useViewer } from '../art/ViewerProvider';
import ArtImage, { openLabel } from '../components/ArtImage';
import CollectionIndex from '../components/CollectionIndex';
import Wordmark from '../components/Wordmark';
import './Home.css';

const count = (collection) => `${collection.works.length} ${collection.works.length === 1 ? 'work' : 'works'}`;

function CollectionLink({ collection }) {
  return (
    <Link to={collection.href} className="text-link">
      {collection.label}
    </Link>
  );
}

// A picture that opens in the viewer.
function Picture({ work, sizes, priority }) {
  const { open } = useViewer();
  return (
    <button
      type="button"
      className="home-picture"
      data-work={work.key}
      aria-label={openLabel(work)}
      onClick={(event) => open(work, event.currentTarget)}
    >
      <ArtImage work={work} sizes={sizes} priority={priority} alt="" />
    </button>
  );
}

function Opening() {
  const { ready, byKey, picks } = useArt();
  const { open } = useViewer();
  const lead = picks.opening[0];
  const detail = picks.paint.length ? picks.paint[0].detail : null;

  const style = {};
  if (lead && lead.pair) {
    const [left, right] = lead.pair.gutter;
    style['--sheet'] = lead.width / lead.height;
    style['--seam'] = (left + right) / 2 / lead.width;
  }

  let picture = null;
  if (lead && lead.pair) {
    // Always whole: the photograph and the painting together.
    picture = (
      <>
        <Picture work={lead} sizes="(min-width: 1024px) min(65vw, 1120px), (min-width: 700px) 94vw, 100vw" priority />
        <div className="opening-links">
          <CollectionLink collection={byKey[lead.category]} />
          <button type="button" className="text-link" onClick={(event) => open(lead, event.currentTarget)}>
            Open full work
          </button>
        </div>
      </>
    );
  } else if (lead) {
    picture = (
      <>
        <Picture work={lead} sizes="(min-width: 1024px) 65vw, 100vw" priority />
        <CollectionLink collection={byKey[lead.category]} />
      </>
    );
  } else if (ready) {
    picture = (
      <div className="opening-empty">
        <p>The gallery is being updated. Please come back soon.</p>
        <Link to="/about" className="text-link">
          About
        </Link>
        <Link to="/newsletter" className="text-link">
          Newsletter
        </Link>
        <Link to="/contact" className="text-link">
          Contact
        </Link>
      </div>
    );
  }

  return (
    <section className="opening" aria-label="Anna Kolb">
      <div className={`opening-spread${lead && !lead.pair ? ' is-whole' : ''}`} style={style}>
        <Wordmark detail={detail} />
        {picture || <div className="opening-waiting" />}
      </div>
    </section>
  );
}

function Home() {
  const { ready, byKey, picks } = useArt();
  const car = picks.cars[0];
  const landscape = picks.landscapes[0];

  return (
    <div className="home">
      <Opening />

      {car && (
        <section className="home-car" aria-labelledby="home-cars">
          <div className="home-margin">
            <h2 id="home-cars">
              <CollectionLink collection={byKey[car.category]} />
            </h2>
            <p>{count(byKey[car.category])}</p>
          </div>
          <Picture work={car} sizes="100vw" />
        </section>
      )}

      {landscape && (
        <section className="home-landscape" aria-labelledby="home-more">
          <div className="home-margin">
            <h2 id="home-more">
              <CollectionLink collection={byKey[landscape.category]} />
            </h2>
            <p>{count(byKey[landscape.category])}</p>
          </div>
          <div className="landscape-stage">
            <Picture work={landscape} sizes="(min-width: 700px) 100vh, 100vw" />
          </div>
        </section>
      )}

      {ready && (
        <section className="home-index" aria-labelledby="home-all">
          <h2 id="home-all">Artwork</h2>
          <CollectionIndex compact />
          <Link to="/contact" className="text-link">
            Ask about a portrait
          </Link>
        </section>
      )}
    </div>
  );
}

export default Home;
