import React, { useEffect, useRef, useState } from 'react';
import ArtImage, { openLabel, sheetScale } from './ArtImage';
import { PairStage } from './PortraitView';
import './PetWall.css';

const GROUP = 12;
const REST = 250; // how long a mouse rests on the button before the photo shows

// How each work hangs: a wide sheet, one face, or a large face.
export function hang(works) {
  const sizes = works.map((work) => (work.pair ? 'face' : 'wide'));
  // One large face in every group of twelve.
  for (let start = 0; start < works.length; start += GROUP) {
    const at = sizes.indexOf('face', start);
    if (at !== -1 && at < start + GROUP) sizes[at] = 'large';
  }
  // A phone hangs faces in twos, so an odd one before a wider tile gets the row to itself.
  let run = 0;
  return sizes.map((size, i) => {
    run = size === 'face' ? run + 1 : 0;
    const endsRun = i + 1 < sizes.length && sizes[i + 1] !== 'face';
    return size === 'face' && endsRun && run % 2 === 1 ? 'face is-odd' : size;
  });
}

const slot = (scale) =>
  [
    `(min-width: 1440px) calc(${scale} * min(14vw, 242px))`,
    `(min-width: 1280px) calc(${scale} * 17vw)`,
    `(min-width: 1024px) calc(${scale} * 21vw)`,
    `(min-width: 700px) calc(${scale} * 30vw)`,
  ].join(', ');

function Tile({ work, size, turned, onTurn, onOpen }) {
  const [resting, setResting] = useState(false);
  const timer = useRef(null);

  const stopResting = () => {
    window.clearTimeout(timer.current);
    setResting(false);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const startResting = (event) => {
    if (event.pointerType !== 'mouse' || turned) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer.current = window.setTimeout(() => setResting(true), REST);
  };

  const scale = Number(sheetScale(work).toFixed(3));
  const double = size === 'face' ? 1 : 2;
  const phone = `calc(${scale} * ${size === 'face' ? 46 : 92}vw)`;
  const sizes = `${slot(Number((scale * double).toFixed(3)))}, ${phone}`;
  const name = work.label.charAt(0).toLowerCase() + work.label.slice(1);

  return (
    <li className={`wall-tile is-${size}`} style={work.pair && { '--pane': paneRatio(work) }}>
      <button
        type="button"
        className="wall-picture"
        data-work={work.key}
        aria-label={openLabel(work)}
        onClick={(event) => onOpen(work, event.currentTarget)}
      >
        {work.pair ? (
          <PairStage
            work={work}
            view={turned || resting ? 'photo' : 'painting'}
            views={['painting', 'photo']}
            sizes={sizes}
            quiet
          />
        ) : (
          <ArtImage work={work} sizes={sizes} alt="" />
        )}
      </button>
      {work.pair && (
        <button
          type="button"
          className="wall-turn"
          onPointerEnter={startResting}
          onPointerLeave={stopResting}
          onClick={() => {
            stopResting();
            onTurn(work.key);
          }}
        >
          {turned ? 'Show painting' : 'Show photo'}
          <span className="visually-hidden">, {name}</span>
        </button>
      )}
    </li>
  );
}

// The narrower side sets the frame, so both sides fit and turning moves nothing.
function paneRatio(work) {
  const [left, right] = work.pair.gutter;
  return Math.min(left, work.width - right) / work.height;
}

// The current batch of animal portraits, in order. onOpen(work, triggerElement) opens one whole.
function PetWall({ works, onOpen }) {
  const [turned, setTurned] = useState({});
  const sizes = hang(works);
  const turn = (key) => setTurned((now) => ({ ...now, [key]: !now[key] }));

  return (
    <ul className="pet-wall">
      {works.map((work, i) => (
        <Tile
          key={work.key}
          work={work}
          size={sizes[i]}
          turned={Boolean(turned[work.key])}
          onTurn={turn}
          onOpen={onOpen}
        />
      ))}
    </ul>
  );
}

export default PetWall;
