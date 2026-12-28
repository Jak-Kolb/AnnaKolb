import React from 'react';

// Anna's name. detail is the address of a strip of her paint to fill KOLB with, or null for ink.
function Wordmark({ detail = null }) {
  return (
    <h1 className="wordmark">
      <span>ANNA</span> <span data-detail={detail || undefined}>KOLB</span>
    </h1>
  );
}

export default Wordmark;
