import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useArt } from './ArtProvider';
import WorkViewer from '../components/WorkViewer';

const ViewerContext = createContext({ open() {}, currentKey: null, notice: '' });

// The open picture lives in the address as ?work=<key>, so it can be shared and Back closes it.
function withWork(search, key) {
  const params = new URLSearchParams(search);
  if (key) params.set('work', key);
  else params.delete('work');
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function ViewerProvider({ children }) {
  const { ready, collections } = useArt();
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const trigger = useRef(null);
  const shown = useRef(null);
  const [notice, setNotice] = useState('');

  const key = new URLSearchParams(search).get('work');
  const collection =
    key && collections.find((c) => c.works.concat(c.unsupported).some((work) => work.key === key));
  const work = collection && collection.works.concat(collection.unsupported).find((item) => item.key === key);

  const open = useCallback(
    (next, element) => {
      trigger.current = element || document.activeElement;
      navigate({ pathname, search: withWork(search, next.key) }, { state: { openedHere: true } });
    },
    [navigate, pathname, search]
  );

  const change = (next) =>
    navigate({ pathname, search: withWork(search, next.key) }, { replace: true, state });

  const close = () => {
    if (state && state.openedHere) navigate(-1);
    else navigate({ pathname, search: withWork(search, null) }, { replace: true });
  };

  useEffect(() => setNotice(''), [pathname]);

  // An old link to a picture that has since been taken down.
  const missing = Boolean(ready && key && !work);
  useEffect(() => {
    if (!missing) return;
    setNotice('That picture is no longer here. The rest of the collection is below.');
    navigate({ pathname, search: withWork(search, null) }, { replace: true });
  }, [missing, navigate, pathname, search]);

  // On closing, return to the picture last looked at, or to whatever opened the viewer.
  const workKey = work ? work.key : null;
  useEffect(() => {
    const last = shown.current;
    shown.current = workKey && { key: workKey, pathname };
    if (workKey || !last || last.pathname !== pathname) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const opener = trigger.current;
      const tile = [...document.querySelectorAll('[data-work]')].find((node) => node.dataset.work === last.key);
      const target = tile || (opener && opener.isConnected ? opener : document.querySelector('main h1'));
      trigger.current = null;
      if (!target) return;
      if (target.tagName === 'H1') target.tabIndex = -1;
      target.focus({ preventScroll: true });
      const { top, bottom } = target.getBoundingClientRect();
      if (bottom < 80 || top > window.innerHeight) target.scrollIntoView({ block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [workKey, pathname]);

  const value = useMemo(() => ({ open, currentKey: workKey, notice }), [open, workKey, notice]);
  return (
    <ViewerContext.Provider value={value}>
      {children}
      {work && <WorkViewer collection={collection} work={work} onChange={change} onClose={close} />}
    </ViewerContext.Provider>
  );
}

// open(work, triggerElement) shows a picture in the viewer.
export function useViewer() {
  return useContext(ViewerContext);
}
