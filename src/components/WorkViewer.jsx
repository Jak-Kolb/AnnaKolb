import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModal } from '../art/useModal';
import ArtImage, { altFor, sheetScale } from './ArtImage';
import { PairStage, ViewSwitch } from './PortraitView';
import './WorkViewer.css';

const WHOLE = { view: 'both', actual: false };

// The largest prepared size, then the original file, then plain words.
function ActualSize({ work }) {
  const [failures, setFailures] = useState(0);
  if (failures > 1) return <p className="art-image-failed">This image can’t be displayed here.</p>;
  const largest = work.variants[work.variants.length - 1];
  return (
    <img
      key={failures}
      src={failures ? work.src : largest.src}
      width={largest.width}
      height={largest.height}
      alt={altFor(work)}
      onError={() => setFailures(failures + 1)}
    />
  );
}

// One whole work at a time. onChange(nextWork) moves along the collection, onClose() leaves.
function WorkViewer({ collection, work, onChange, onClose }) {
  const dialog = useRef(null);
  useModal(dialog, onClose);

  // Each work starts on the whole sheet, fitted to the screen.
  const [choice, setChoice] = useState(WHOLE);
  const { view, actual } = choice;
  const choose = (change) => setChoice({ ...choice, ...change });

  const works = collection.works.includes(work) ? collection.works : collection.unsupported;
  const place = works.indexOf(work);
  const step = (by) => {
    const next = works[place + by];
    if (!next) return;
    setChoice(WHOLE);
    onChange(next);
  };
  const latest = useRef(step);
  latest.current = step;

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // In the view buttons and the scrolling full-size picture, the arrows keep their usual job.
      if (event.target.closest && event.target.closest('.view-switch, .viewer-actual')) return;
      if (event.key === 'ArrowLeft') latest.current(-1);
      if (event.key === 'ArrowRight') latest.current(1);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const ratio = work.width && work.height ? work.width / work.height : 1.5;
  const sizes = `min(${Math.round(100 * sheetScale(work))}vw, calc(${ratio.toFixed(3)} * (100vh - 150px)))`;

  let stage;
  if (actual) {
    stage = (
      // The keyboard scrolls it, so it has to take focus.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      <div className="viewer-actual" role="region" aria-label="Actual size" tabIndex={0}>
        <ActualSize work={work} />
      </div>
    );
  } else if (work.pair) {
    stage = <PairStage work={work} view={view} sizes={sizes} priority />;
  } else {
    stage = <ArtImage work={work} sizes={sizes} priority />;
  }

  return createPortal(
    <dialog className="viewer" aria-labelledby="viewer-title" ref={dialog}>
      <div className="viewer-top">
        <h2 id="viewer-title">{collection.label}</h2>
        <p aria-live="polite">
          {place + 1} of {works.length}
        </p>
        <button type="button" className="viewer-close" onClick={onClose} data-autofocus>
          Close
        </button>
      </div>

      <div className="viewer-stage" key={work.key}>
        {stage}
      </div>

      <div className="viewer-controls">
        {/* aria-disabled, so that focus stays put on reaching either end */}
        <button type="button" aria-disabled={place === 0} onClick={() => step(-1)}>
          Previous
        </button>
        <div className="viewer-views">
          {work.pair && !actual && <ViewSwitch view={view} onChange={(next) => choose({ view: next })} />}
          {work.variants.length > 0 && (
            <button type="button" className="viewer-size" onClick={() => choose({ actual: !actual, view: 'both' })}>
              {actual ? 'Fit' : 'Actual size'}
            </button>
          )}
        </div>
        <button type="button" aria-disabled={place === works.length - 1} onClick={() => step(1)}>
          Next
        </button>
      </div>
    </dialog>,
    document.body
  );
}

export default WorkViewer;
