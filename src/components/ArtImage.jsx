import React, { useEffect, useState } from 'react';
import './ArtImage.css';

// The columns of the sheet that one side covers, as [first, one past the last].
export function sideOf(work, view) {
  if (!work.pair || view === 'both') return null;
  const [left, right] = work.pair.gutter;
  const onLeft = (view === 'painting') === (work.pair.paintSide === 'left');
  return onLeft ? [0, left] : [right, work.width];
}

export function altFor(work, view = 'both') {
  if (work.pair && view === 'photo') return work.pair.photoAlt || `${work.label}, the photograph`;
  if (work.pair && view === 'painting') return work.pair.paintingAlt || `${work.label}, the painting`;
  return work.alt || work.label;
}

// The name of a button that opens a work in the viewer.
export function openLabel(work) {
  if (work.alt) return `Open full work: ${work.alt}`;
  return `Open ${work.label.charAt(0).toLowerCase()}${work.label.slice(1)}`;
}

// One picture, whole or one side of a pair. It never crops: a side is cut at the white seam only.
// `sizes` describes the whole sheet, so asking for a side means its slot's width × sheetScale(work).
export default function ArtImage({ work, sizes = '100vw', priority = false, view = 'both', alt, onError }) {
  // 'sizes' until a prepared size fails, then 'original', then 'failed'
  const [source, setSource] = useState(work.variants.length ? 'sizes' : 'original');

  useEffect(() => {
    setSource(work.variants.length ? 'sizes' : 'original');
  }, [work.key, work.variants.length]);

  const handleError = () => {
    if (source === 'sizes') {
      setSource('original');
    } else if (source === 'original') {
      setSource('failed');
      if (onError) onError(work.key);
    }
  };

  const side = sideOf(work, view);
  const style = {};
  if (work.width && work.height) {
    const width = side ? side[1] - side[0] : work.width;
    style['--ratio'] = width / work.height;
    if (side) {
      style['--sheet-width'] = `${(100 * work.width) / width}%`;
      style['--sheet-shift'] = `${(-100 * side[0]) / work.width}%`;
    }
  }

  if (source === 'failed') {
    return (
      <span className="art-image" style={style}>
        <span className="art-image-failed">This image can’t be displayed here.</span>
      </span>
    );
  }

  const prepared = source === 'sizes';
  const largest = work.variants[work.variants.length - 1];
  return (
    <span className={`art-image${side ? ' is-half' : ''}`} style={style}>
      <img
        key={source}
        srcSet={prepared ? work.variants.map((v) => `${v.src} ${v.width}w`).join(', ') : undefined}
        sizes={prepared ? sizes : undefined}
        src={prepared ? largest.src : work.src}
        width={work.width || undefined}
        height={work.height || undefined}
        alt={alt === undefined ? altFor(work, view) : alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'auto' : 'async'}
        fetchpriority={priority ? 'high' : undefined}
        onError={handleError}
      />
    </span>
  );
}

// How much wider the whole sheet is than its narrower side.
export function sheetScale(work) {
  if (!work.pair) return 1;
  const [left, right] = work.pair.gutter;
  return work.width / Math.min(left, work.width - right);
}
