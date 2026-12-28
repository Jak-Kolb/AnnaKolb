import React, { useEffect, useState } from 'react';

const canClipToText = () =>
  typeof CSS !== 'undefined' &&
  Boolean(CSS.supports) &&
  (CSS.supports('background-clip', 'text') || CSS.supports('-webkit-background-clip', 'text'));

// Anna's name. detail is the address of a strip of her paint to fill KOLB with, or null.
// The letters start in ink and take the paint only once it is ready to draw.
function Wordmark({ detail = null }) {
  const [paint, setPaint] = useState(null);

  useEffect(() => {
    setPaint(null);
    if (!detail || !canClipToText()) return undefined;
    let current = true;
    const image = new Image();
    image.src = detail;
    image
      .decode()
      .then(() => current && setPaint(detail))
      .catch(() => {}); // ink it is
    return () => {
      current = false;
    };
  }, [detail]);

  return (
    <h1 className="wordmark">
      <span>ANNA</span>{' '}
      <span
        className={paint ? 'is-painted' : undefined}
        style={paint ? { backgroundImage: `url("${paint}")` } : undefined}
      >
        KOLB
      </span>
    </h1>
  );
}

export default Wordmark;
