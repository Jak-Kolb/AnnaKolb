import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import artworks from '../data/artworks';
import { housePortraits, notes, picks } from '../data/notes';
import { buildLibrary, loadCatalog } from './catalog';

const PATIENCE = 8000; // then carry on with the original files

const EMPTY = { ready: false, ...buildLibrary({ artworks: [], catalog: null, notes, picks, housePortraits }) };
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
    () => (catalog === undefined ? EMPTY : { ready: true, ...buildLibrary({ artworks, catalog, notes, picks, housePortraits }) }),
    [catalog]
  );
  return <ArtContext.Provider value={value}>{children}</ArtContext.Provider>;
}

// { ready, prepared, collections, byKey, picks }. Until ready, every collection is present and empty.
// prepared is false when the catalog could not be loaded and the original files stand in.
export function useArt() {
  return useContext(ArtContext);
}
