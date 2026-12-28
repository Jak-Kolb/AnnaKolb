import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import AKLogo from './AKLogo';
import { useModal } from '../art/useModal';
import './Navbar.css';

const NAV_ITEMS = [
  { label: 'About', path: '/about' },
  {
    label: 'Artwork',
    path: '/artwork',
    children: [
      { label: 'All artwork', path: '/artwork' },
      { label: 'Animal Portraits', path: '/artwork/animal-portraits' },
      { label: 'Car Portraits', path: '/artwork/car-portraits' },
      { label: 'Miscellaneous', path: '/artwork/miscellaneous' },
    ],
  },
  {
    label: 'Abstract Art',
    path: '/abstract-art',
    children: [
      { label: 'Gallery', path: '/abstract-art/gallery' },
      { label: 'Works on Canvas', path: '/abstract-art/works-on-canvas' },
    ],
  },
  { label: 'Newsletter', path: '/newsletter' },
  { label: 'Contact', path: '/contact' },
];

function HomeLink() {
  return (
    <Link to="/" className="navbar-home" aria-label="Anna Kolb, home">
      <AKLogo />
    </Link>
  );
}

function Navbar() {
  const [openList, setOpenList] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { key } = useLocation();
  const menuButton = useRef(null);
  const nav = useRef(null);

  useEffect(() => {
    setOpenList(null);
    setMenuOpen(false);
  }, [key]);

  // A list closes on Escape, a click elsewhere, or when the keyboard moves on.
  useEffect(() => {
    if (!openList) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setOpenList(null);
      nav.current.querySelector(`[aria-controls="nav-${openList}"]`).focus();
    };
    const onPointerDown = (event) => {
      if (!event.target.closest('.nav-group')) setOpenList(null);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openList]);

  const closeMenu = () => {
    setMenuOpen(false);
    menuButton.current.focus();
  };

  return (
    <header className="navbar">
      <HomeLink />

      <nav className="navbar-wide" aria-label="Main" ref={nav}>
        <ul>
          {NAV_ITEMS.map((item) => {
            const id = item.path.slice(1);
            const expanded = openList === id;
            return (
              <li
                key={item.path}
                className={item.children && 'nav-group'}
                onBlur={(event) => {
                  if (expanded && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                    setOpenList(null);
                  }
                }}
              >
                <NavLink to={item.path} className="nav-link">
                  {item.label}
                </NavLink>
                {item.children && (
                  <>
                    <button
                      type="button"
                      className="nav-disclose"
                      aria-expanded={expanded}
                      aria-controls={`nav-${id}`}
                      aria-label={`${item.label} pages`}
                      onClick={() => setOpenList(expanded ? null : id)}
                    >
                      <Chevron />
                    </button>
                    <ul id={`nav-${id}`} className="nav-list" hidden={!expanded}>
                      {item.children.map((child) => (
                        <li key={child.path}>
                          <NavLink to={child.path} end>
                            {child.label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        className="navbar-menu"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        ref={menuButton}
        onClick={() => setMenuOpen(true)}
      >
        Menu
      </button>
      {menuOpen && <Menu onClose={closeMenu} />}
    </header>
  );
}

function Menu({ onClose }) {
  const dialog = useRef(null);
  useModal(dialog, onClose);

  // Choosing the page already on screen changes nothing else, so close here as well.
  const link = (to, label, className) => (
    <NavLink to={to} end className={className} onClick={onClose}>
      {label}
    </NavLink>
  );

  return createPortal(
    <dialog className="menu" aria-label="Menu" ref={dialog}>
      <div className="menu-top">
        <Link to="/" className="navbar-home" aria-label="Anna Kolb, home" onClick={onClose}>
          <AKLogo />
        </Link>
        <button type="button" className="navbar-menu" onClick={onClose} data-autofocus>
          Close
        </button>
      </div>
      <nav aria-label="Main">
        <ul>
          {NAV_ITEMS.map((item) => (
            <li key={item.path}>
              {link(item.path, item.label, 'menu-link')}
              {item.children && (
                <ul className="menu-children">
                  {item.children
                    .filter((child) => child.path !== item.path)
                    .map((child) => (
                      <li key={child.path}>{link(child.path, child.label)}</li>
                    ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </dialog>,
    document.body
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export default Navbar;
