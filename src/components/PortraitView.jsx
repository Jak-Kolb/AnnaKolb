import React, { useRef } from 'react';
import ArtImage from './ArtImage';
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
