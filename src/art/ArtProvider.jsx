import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import artworks from '../data/artworks';
import { notes, picks } from '../data/notes';
import { buildLibrary, loadCatalog } from './catalog';

const PATIENCE = 8000; // then carry on with the original files

const EMPTY = { ready: false, ...buildLibrary({ artworks: [], catalog: null, notes, picks }) };
const ArtContext = createContext(EMPTY);

export function ArtProvider({ children }) {
  const [catalog, setCatalog] = useState(undefined);

  useEffect(() => {
    let current = true;
    const settle = (value) => {
      if (current) setCatalog((known) => (known === undefined ? value : known));
    };
    const timer = window.setTimeout(() => settle(null), PATIENCE);
    loadCatalog().then(settle);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, []);

  const value = useMemo(
    () => (catalog === undefined ? EMPTY : { ready: true, ...buildLibrary({ artworks, catalog, notes, picks }) }),
    [catalog]
  );
  return <ArtContext.Provider value={value}>{children}</ArtContext.Provider>;
}

// { ready, collections, byKey, picks }. Until ready, every collection is present and empty.
export function useArt() {
  return useContext(ArtContext);
}
