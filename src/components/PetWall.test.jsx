import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PetWall, { hang } from './PetWall';

const work = (n, paired = true) => ({
  key: `animals-${n}`,
  src: `/imgs/${n}.png`,
  category: 'animals',
  width: 1179,
  height: 659,
  variants: [{ width: 384, height: 215, src: `/ak-media/img/${n}.webp` }],
  alt: '',
  label: `Animal portrait ${n} of 3`,
  pair: paired ? { paintSide: 'right', gutter: [587, 592], photoAlt: '', paintingAlt: '' } : null,
});

const pairs = (text) => [...text].map((letter, i) => work(i + 1, letter === 'p'));

// PointerEvent does not exist in this test browser, so the kind of pointer is added by hand.
const pointer = (type, node, pointerType) => {
  const event = new MouseEvent(type, { bubbles: true, relatedTarget: document.body });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(node, event);
};

const shown = (container) => container.querySelector('.pair-layer[data-shown="true"] .art-image').style.getPropertyValue('--sheet-shift');

afterEach(() => jest.useRealTimers());

test('every picture opens the whole work, in order', () => {
  const onOpen = jest.fn();
  const works = pairs('pwp');
  render(<PetWall works={works} onOpen={onOpen} />);

  const pictures = screen.getAllByRole('button', { name: /^Open animal portrait/ });
  expect(pictures).toHaveLength(3);
  userEvent.click(pictures[1]);
  expect(onOpen).toHaveBeenCalledWith(works[1], pictures[1]);
});

test('only pairs can be turned, and only one turns at a time', () => {
  render(<PetWall works={pairs('pwp')} onOpen={() => {}} />);

  const turns = screen.getAllByRole('button', { name: /^Show photo/ });
  expect(turns).toHaveLength(2);
  userEvent.click(turns[0]);
  expect(screen.getByRole('button', { name: /^Show painting.*1 of 3/ })).toBe(turns[0]);
  expect(screen.getByRole('button', { name: /^Show photo.*3 of 3/ })).toBe(turns[1]);
  userEvent.click(turns[0]);
  expect(screen.getAllByRole('button', { name: /^Show photo/ })).toHaveLength(2);
});

test('a choice stays when more works are added', () => {
  const works = pairs('ppp');
  const { rerender } = render(<PetWall works={works.slice(0, 2)} onOpen={() => {}} />);
  userEvent.click(screen.getByRole('button', { name: /^Show photo.*2 of 3/ }));
  rerender(<PetWall works={works} onOpen={() => {}} />);
  expect(screen.getByRole('button', { name: /^Show painting.*2 of 3/ })).toBeInTheDocument();
});

test('a resting mouse shows the photo, and leaving brings the painting back', () => {
  jest.useFakeTimers();
  const { container } = render(<PetWall works={pairs('p')} onOpen={() => {}} />);
  const turn = screen.getByRole('button', { name: /^Show photo/ });
  const painting = shown(container);

  pointer('pointerover', turn, 'mouse');
  act(() => jest.advanceTimersByTime(200));
  expect(shown(container)).toBe(painting);
  act(() => jest.advanceTimersByTime(100));
  expect(shown(container)).not.toBe(painting);
  pointer('pointerout', turn, 'mouse');
  expect(shown(container)).toBe(painting);
});

test('a finger never previews', () => {
  jest.useFakeTimers();
  const { container } = render(<PetWall works={pairs('p')} onOpen={() => {}} />);
  const painting = shown(container);
  pointer('pointerover', screen.getByRole('button', { name: /^Show photo/ }), 'touch');
  act(() => jest.advanceTimersByTime(1000));
  expect(shown(container)).toBe(painting);
});

test('hangs one large face in twelve and gives a leftover face its own row on a phone', () => {
  expect(hang(pairs('wpppwpp'))).toEqual(['wide', 'large', 'face', 'face', 'wide', 'face', 'face']);
  expect(hang(pairs('ppwp'))).toEqual(['large', 'face is-odd', 'wide', 'face']);
  expect(hang(pairs('p'.repeat(24))).filter((size) => size === 'large')).toHaveLength(2);
});
