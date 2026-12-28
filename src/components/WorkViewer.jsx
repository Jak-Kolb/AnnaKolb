import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useModal } from '../art/useModal';
import ArtImage from './ArtImage';

// One whole work at a time. onChange(nextWork) moves along the collection, onClose() leaves.
function WorkViewer({ collection, work, onChange, onClose }) {
  const dialog = useRef(null);
  useModal(dialog, onClose);
  const place = collection.works.indexOf(work);
  return createPortal(
    <dialog ref={dialog} aria-label={collection.label}>
      <button type="button" onClick={onClose}>
        Close
      </button>
      <ArtImage work={work} />
      <button type="button" disabled={place < 1} onClick={() => onChange(collection.works[place - 1])}>
        Previous
      </button>
      <button
        type="button"
        disabled={place === collection.works.length - 1}
        onClick={() => onChange(collection.works[place + 1])}
      >
        Next
      </button>
    </dialog>,
    document.body
  );
}

export default WorkViewer;
