import React, { useEffect, useLayoutEffect, useRef } from 'react';
import {
  BrowserRouter,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import { IS_PREVIEW } from './art/catalog';
import { ArtProvider, useArt } from './art/ArtProvider';
import { ViewerProvider, useViewer } from './art/ViewerProvider';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Contact from './pages/Contact';
import Artwork from './pages/Artwork';
import AnimalPortraits from './pages/AnimalPortraits';
import CarPortraits from './pages/CarPortraits';
import HousePortraits from './pages/HousePortraits';
import ArtworkMisc from './pages/ArtworkMisc';
import AbstractArt from './pages/AbstractArt';
import AbstractArtGallery from './pages/AbstractArtGallery';
import WorksOnCanvas from './pages/WorksOnCanvas';
import Newsletter from './pages/Newsletter';
import './App.css';

const TITLES = {
  '/about': 'About',
  '/contact': 'Contact',
  '/newsletter': 'Newsletter',
  '/artwork': 'Artwork',
  '/artwork/animal-portraits': 'Animal Portraits',
  '/artwork/car-portraits': 'Car Portraits',
  '/artwork/house-portraits': 'House Portraits',
  '/artwork/miscellaneous': 'Miscellaneous',
  '/abstract-art': 'Abstract Art',
  '/abstract-art/gallery': 'Abstract Gallery',
  '/abstract-art/works-on-canvas': 'Works on Canvas',
};

// Opening a picture only changes the query, so a page is its path plus any chosen collection.
function usePage() {
  const { pathname, search } = useLocation();
  const path = pathname.replace(/(.)\/+$/, '$1');
  const collection = new URLSearchParams(search).get('collection') || '';
  return { path, collection, id: `${path}?${collection}` };
}

function useTitle() {
  const { path, collection } = usePage();
  const { byKey } = useArt();
  const extra = path === '/artwork' && byKey[collection];
  const name = extra ? extra.label : TITLES[path];
  useEffect(() => {
    document.title = name ? `${name} · Anna Kolb` : 'Anna Kolb';
  }, [name]);
}

// A new page starts at its heading; Back returns to where the visitor was reading.
function useReadingPosition() {
  const { key } = useLocation();
  const { id } = usePage();
  const type = useNavigationType();
  const positions = useRef(new Map());
  const now = useRef({ key, id, first: true });

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const remember = () => positions.current.set(now.current.key, window.scrollY);
    // A reload keeps its place too.
    const save = () => {
      try {
        sessionStorage.setItem('ak-scroll', JSON.stringify([now.current.id, window.scrollY]));
      } catch {
        // Private browsing: a reload starts at the top.
      }
    };
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('scroll', remember);
      window.removeEventListener('pagehide', save);
    };
  }, []);

  useLayoutEffect(() => {
    const before = now.current;
    now.current = { key, id, first: false };
    if (!before.first && before.id === id) {
      positions.current.set(key, window.scrollY); // a picture opened or closed over the same page
      return undefined;
    }

    let target = type === 'POP' ? positions.current.get(key) || 0 : 0;
    if (before.first) {
      try {
        const [visit] = performance.getEntriesByType('navigation');
        if (!visit || visit.type === 'navigate') throw new Error('a fresh visit starts at the top');
        const [page, y] = JSON.parse(sessionStorage.getItem('ak-scroll'));
        if (page === id) target = y;
      } catch {
        // Nothing to go back to.
      }
    } else {
      const heading = document.querySelector('main h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }

    // The page may still be growing while the catalog loads.
    let frame;
    const until = performance.now() + 1500;
    const settle = () => {
      window.scrollTo(0, target);
      if (Math.abs(window.scrollY - target) > 2 && performance.now() < until) {
        frame = window.requestAnimationFrame(settle);
      }
    };
    settle();
    return () => window.cancelAnimationFrame(frame);
  }, [key, id, type]);
}

function Shell() {
  const { notice } = useViewer();
  useTitle();
  useReadingPosition();

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="site-main" tabIndex={-1}>
        <p className={notice ? 'page-notice' : 'visually-hidden'} role="status">
          {notice}
        </p>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/newsletter" element={<Newsletter />} />
          <Route path="/artwork" element={<Artwork />} />
          <Route path="/artwork/animal-portraits" element={<AnimalPortraits />} />
          <Route path="/artwork/car-portraits" element={<CarPortraits />} />
          <Route path="/artwork/house-portraits" element={<HousePortraits />} />
          <Route path="/artwork/miscellaneous" element={<ArtworkMisc />} />
          <Route path="/abstract-art" element={<AbstractArt />} />
          <Route path="/abstract-art/gallery" element={<AbstractArtGallery />} />
          <Route path="/abstract-art/works-on-canvas" element={<WorksOnCanvas />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

// Moves focus without adding #main to the address, which the preview could not follow.
function skipToMain(event) {
  event.preventDefault();
  document.getElementById('main').focus();
}

export function Site() {
  return (
    <ViewerProvider>
      <Shell />
    </ViewerProvider>
  );
}

export default function App() {
  const Router = IS_PREVIEW ? MemoryRouter : BrowserRouter;
  return (
    <ArtProvider>
      <Router>
        <Site />
      </Router>
    </ArtProvider>
  );
}
