import React, { useRef, useState } from 'react';
import ArtImage, { openLabel, sheetScale } from './ArtImage';
import './PortraitView.css';

const VIEWS = [
  { view: 'photo', label: 'Photo' },
  { view: 'both', label: 'Both' },
  { view: 'painting', label: 'Painting' },
];

// Photo, Both, Painting. The underline is Anna's two strokes: one straight, one tapered.
export function ViewSwitch({ view, onChange }) {
  return (
    <div className="view-switch" role="group" aria-label="Portrait view" data-view={view}>
      {VIEWS.map((item) => (
        <button
          key={item.view}
          type="button"
          aria-pressed={view === item.view}
          onClick={() => onChange(item.view)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

// The views of one pair, laid over each other in a frame that stays put. All of them use the same
// file, so turning loads nothing. The parent sets --stage-h, the height they have to fit.
// quiet leaves out the descriptions, for a stage inside a button that has its own name.
export function PairStage({ work, view, views = ['both', 'photo', 'painting'], sizes, priority, quiet }) {
  const previous = useRef(view);
  const before = useRef(view);
  if (previous.current !== view) {
    before.current = previous.current;
    previous.current = view;
  }
  // The two sides match, so they dissolve. To and from the whole sheet is a plain cut.
  const dissolve = view !== 'both' && before.current !== 'both';

  return (
    <span className={`pair-stage${dissolve ? ' is-dissolving' : ''}`}>
      {views.map((item) => (
        <span key={item} className="pair-layer" data-shown={item === view}>
          <ArtImage
            work={work}
            view={item}
            sizes={sizes}
            priority={priority}
            alt={item === view && !quiet ? undefined : ''}
          />
        </span>
      ))}
    </span>
  );
}

const startsNarrow = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 699.98px)').matches;

// The opening pair on Home. A phone starts on the painting, a wide screen on the whole sheet.
function PortraitView({ work, onOpen, link }) {
  const [view, setView] = useState(() => (startsNarrow() ? 'painting' : 'both'));
  const narrow = `calc(${sheetScale(work).toFixed(3)} * (100vw - 32px))`;

  return (
    <div className="portrait-view">
      <button
        type="button"
        className="portrait-picture"
        data-work={work.key}
        aria-label={openLabel(work)}
        onClick={(event) => onOpen(work, event.currentTarget)}
      >
        <PairStage
          work={work}
          view={view}
          sizes={`(min-width: 1024px) min(65vw, 1120px), (min-width: 700px) 94vw, ${narrow}`}
          priority
          quiet
        />
      </button>
      <div className="portrait-controls">
        {link}
        <ViewSwitch view={view} onChange={setView} />
        <button type="button" className="text-link" onClick={(event) => onOpen(work, event.currentTarget)}>
          Open full work
        </button>
      </div>
    </div>
  );
}

export default PortraitView;
