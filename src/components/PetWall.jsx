import React from 'react';
import ArtImage from './ArtImage';

// The current batch of animal portraits, in order. onOpen(work, triggerElement) opens one whole.
function PetWall({ works, onOpen }) {
  return (
    <ul className="pet-wall">
      {works.map((work) => (
        <li key={work.key}>
          <button type="button" data-work={work.key} onClick={(event) => onOpen(work, event.currentTarget)}>
            <ArtImage work={work} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export default PetWall;
