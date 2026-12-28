import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { picks } from './data/notes';

jest.mock('emailjs-com', () => ({ __esModule: true, default: { init() {}, send() {} } }));

jest.mock('./data/artworks', () => {
  const rows = (category, count) =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      src: `/imgs/${category}/IMG_${i}.png`,
      title: `IMG_${i}`,
      category,
    }));
  return { __esModule: true, default: [...rows('animals', 14), ...rows('cars', 2), ...rows('House Portraits', 1), ...rows('houses', 1), ...rows('street_art', 1)] };
});

const digest = (category, i) => `${category.charCodeAt(0).toString(16)}${String(i).padStart(2, '0')}`.repeat(16);
const keyOf = (category, i) => `${category}-${digest(category, i).slice(0, 20)}`;

function catalog() {
  const files = {};
  const add = (category, count, pair) => {
    for (let i = 0; i < count; i += 1) {
      files[`${category}/IMG_${i}.png`] = {
        hash: digest(category, i),
        width: 1179,
        height: 659,
        status: 'ready',
        variants: [{ width: 384, height: 215, path: `ak-media/img/${category}-${i}.webp` }],
        pair,
        detail: null,
      };
    }
  };
  add('animals', 14, { paintSide: 'right', gutter: [587, 592] });
  add('cars', 2, null);
  add('House Portraits', 1, null);
  add('houses', 1, null);
  add('street_art', 1, null);
  return { version: 1, files };
}

async function visit(address) {
  window.history.pushState(null, '', address);
  render(<App />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  return screen.findByRole('heading', { level: 1 });
}

const main = () => within(screen.getByRole('main'));

beforeEach(() => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {}; // neither exists in this test browser
  sessionStorage.clear();
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(catalog()) }));
});

test.each([
  ['/', /^ANNA KOLB$/],
  ['/about', 'About Me'],
  ['/contact', 'Get in Touch'],
  ['/newsletter', 'Join my art newsletter'],
  ['/artwork', 'Artwork'],
  ['/artwork/animal-portraits', 'Animal Portraits'],
  ['/artwork/car-portraits', 'Car Portraits'],
  ['/artwork/house-portraits', 'House Portraits'],
  ['/artwork/miscellaneous', 'Miscellaneous'],
  ['/abstract-art', 'Abstract Art'],
  ['/abstract-art/gallery', 'Gallery'],
  ['/abstract-art/works-on-canvas', 'Works on Canvas'],
])('%s has one heading and its own title', async (address, name) => {
  await visit(address);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
  expect(document.title).toMatch(/Anna Kolb$/);
});

test('an empty collection says so and leads somewhere', async () => {
  await visit('/abstract-art/gallery');
  expect(await screen.findByText('Coming soon.')).toBeInTheDocument();
  expect(main().getByRole('link', { name: 'Explore artwork' })).toHaveAttribute('href', '/artwork');
});

test('a new folder appears in the index and opens', async () => {
  await visit('/artwork');
  userEvent.click(await main().findByRole('link', { name: /^Street art/ }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Street art' })).toHaveFocus();
  expect(main().getByRole('button', { name: 'Open street art work 1 of 1' })).toBeInTheDocument();
});

test('a folder that is gone says so', async () => {
  await visit('/artwork?collection=gone');
  expect(await screen.findByText('That collection is no longer available.')).toBeInTheDocument();
});

test('shows twelve works, then the rest, and moves to the first new one', async () => {
  await visit('/artwork/animal-portraits');
  expect(await screen.findByText('12 of 14 shown')).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Show 2 more' }));
  expect(screen.getByText('14 works')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open animal portrait 13 of 14' })).toHaveFocus();
});

test('opens a work at its own address, and closing returns to it', async () => {
  await visit('/artwork/car-portraits');
  const second = await screen.findByRole('button', { name: 'Open car portrait 2 of 2' });
  userEvent.click(second);
  expect(window.location.search).toBe(`?work=${keyOf('cars', 1)}`);
  expect(screen.getByText('2 of 2')).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.search).toBe('');
  await waitFor(() => expect(second).toHaveFocus());
});

test('a direct link opens the work, and Close keeps the rest of the address', async () => {
  await visit(`/artwork?collection=street_art&work=${keyOf('street_art', 0)}`);
  userEvent.click(await screen.findByRole('button', { name: 'Close' }));
  await waitFor(() => expect(window.location.search).toBe('?collection=street_art'));
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
});

test('closing goes back to the button that opened the work', async () => {
  await visit('/');
  const button = await screen.findByRole('button', { name: 'Open full work' });
  userEvent.click(button);
  userEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(button).toHaveFocus());
});

test('Home names the folder its car is really in', async () => {
  const moved = catalog();
  [moved.files['street_art/IMG_0.png'].hash] = picks.cars;
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(moved) }));
  await visit('/');
  const section = within(await screen.findByRole('region', { name: 'Street art' }));
  expect(section.getByRole('link', { name: 'Street art' })).toHaveAttribute('href', '/artwork?collection=street_art');
  expect(section.getByText('1 work')).toBeInTheDocument();
});

test('a link to a work that is gone still shows the collection', async () => {
  await visit('/artwork/car-portraits?work=cars-gone');
  expect(await screen.findByText(/no longer here/)).toBeInTheDocument();
  expect(window.location.search).toBe('');
});

test('the menu lists every page and gives focus back', async () => {
  await visit('/');
  const button = screen.getByRole('button', { name: 'Menu' });
  userEvent.click(button);
  const menu = within(screen.getByRole('dialog', { name: 'Menu' }));
  expect(menu.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    '/',
    '/about',
    '/artwork',
    '/artwork/animal-portraits',
    '/artwork/car-portraits',
    '/artwork/house-portraits',
    '/artwork/miscellaneous',
    '/abstract-art',
    '/abstract-art/gallery',
    '/abstract-art/works-on-canvas',
    '/newsletter',
    '/contact',
  ]);
  userEvent.click(menu.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});

test('the site still works when the catalog cannot be loaded', async () => {
  global.fetch = jest.fn(() => Promise.reject(new Error('offline')));
  await visit('/artwork/car-portraits');
  const [picture] = await screen.findAllByRole('button', { name: /^Open car portrait/ });
  expect(picture.querySelector('img')).toHaveAttribute('src', '/imgs/cars/IMG_0.png');
});

test('a direct link is kept, not called gone, when the catalog cannot be loaded', async () => {
  global.fetch = jest.fn(() => Promise.reject(new Error('offline')));
  const address = `?work=${keyOf('cars', 1)}`;
  await visit(`/artwork/car-portraits${address}`);
  expect(await screen.findByText(/can’t be opened right now/)).toBeInTheDocument();
  expect(window.location.search).toBe(address);
});

test('an empty group is left out of the menu and the index', async () => {
  const rows = jest.requireMock('./data/artworks').default;
  const index = rows.findIndex((row) => row.category === 'House Portraits');
  const [removed] = rows.splice(index, 1);
  try {
    await visit('/artwork');
    await main().findByRole('link', { name: /^Miscellaneous/ });
    expect(main().queryByRole('link', { name: /^House Portraits/ })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }));
    expect(menu.queryByRole('link', { name: 'House Portraits' })).not.toBeInTheDocument();
    expect(menu.getByRole('link', { name: 'Miscellaneous' })).toBeInTheDocument();
  } finally {
    rows.splice(index, 0, removed);
  }
});

test('About shows Anna, whole, and says where she studies', async () => {
  await visit('/about');
  const photo = main().getByRole('img', { name: 'Anna Kolb smiling beside a fountain, one arm raised to her hair.' });
  expect(photo).toHaveAttribute('src', '/anna-kolb.webp');
  expect(main().getByText(/and I attend Hope College!/)).toBeInTheDocument();
  expect(main().getAllByRole('img')).toHaveLength(1);
});

test('Home opens on the photograph and the painting together, on a phone too', async () => {
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  try {
    await visit('/');
    const opening = await screen.findByRole('region', { name: 'Anna Kolb' });
    const inside = within(opening);
    expect(await inside.findByRole('button', { name: 'Open full work' })).toBeInTheDocument();
    expect(inside.queryByRole('group', { name: 'Portrait view' })).not.toBeInTheDocument();
    expect(opening.querySelectorAll('img')).toHaveLength(1);
    expect(opening.querySelector('.is-half')).toBeNull();
    expect(inside.getByRole('link', { name: 'Animal Portraits' })).toBeInTheDocument();
  } finally {
    delete window.matchMedia;
  }
});
