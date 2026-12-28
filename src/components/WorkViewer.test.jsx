import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WorkViewer from './WorkViewer';

const work = (n, more) => ({
  key: `cars-${n}`,
  src: `/imgs/cars/${n}.png`,
  category: 'cars',
  width: 1200,
  height: 800,
  variants: [{ width: 1200, height: 800, src: `/ak-media/img/${n}.webp` }],
  alt: '',
  label: `Car portrait ${n} of 3`,
  pair: null,
  ...more,
});

const collection = {
  key: 'cars',
  label: 'Car Portraits',
  works: [work(1), work(2, { pair: { paintSide: 'right', gutter: [595, 605], photoAlt: '', paintingAlt: '' } }), work(3)],
  unsupported: [],
};

function Viewer({ start = 0, onClose = () => {} }) {
  const [current, setCurrent] = useState(collection.works[start]);
  return <WorkViewer collection={collection} work={current} onChange={setCurrent} onClose={onClose} />;
}

const place = () => screen.getByText(/^\d of 3$/).textContent;

test('is a named dialog that starts on Close', () => {
  render(<Viewer />);
  expect(screen.getByRole('dialog', { name: 'Car Portraits' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
});

test('moves with the buttons and stops at both ends', () => {
  render(<Viewer />);
  const previous = screen.getByRole('button', { name: 'Previous' });
  const next = screen.getByRole('button', { name: 'Next' });

  expect(previous).toHaveAttribute('aria-disabled', 'true');
  userEvent.click(previous);
  expect(place()).toBe('1 of 3');
  userEvent.click(next);
  userEvent.click(next);
  expect(place()).toBe('3 of 3');
  expect(next).toHaveAttribute('aria-disabled', 'true');
  expect(next).toHaveFocus();
});

test('moves with the arrow keys, except in the view buttons', () => {
  render(<Viewer />);
  fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
  expect(place()).toBe('2 of 3');
  const both = screen.getByRole('button', { name: 'Both' });
  both.focus();
  fireEvent.keyDown(both, { key: 'ArrowRight' });
  expect(place()).toBe('2 of 3');
});

test('every work starts whole, whatever was chosen before', () => {
  render(<Viewer start={1} />);
  expect(screen.getByRole('button', { name: 'Both' })).toHaveAttribute('aria-pressed', 'true');
  userEvent.click(screen.getByRole('button', { name: 'Painting' }));
  userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.queryByRole('group', { name: 'Portrait view' })).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Previous' }));
  expect(screen.getByRole('button', { name: 'Both' })).toHaveAttribute('aria-pressed', 'true');
});

test('shows the picture at its actual size and fits it again', () => {
  render(<Viewer />);
  userEvent.click(screen.getByRole('button', { name: 'Actual size' }));
  expect(screen.getByRole('region', { name: 'Actual size' }).querySelector('img')).toHaveAttribute('width', '1200');
  userEvent.click(screen.getByRole('button', { name: 'Fit' }));
  expect(screen.queryByRole('region', { name: 'Actual size' })).not.toBeInTheDocument();
});

test('Escape and Close leave, and a tap on the picture does not', () => {
  const onClose = jest.fn();
  render(<Viewer onClose={onClose} />);
  userEvent.click(screen.getByRole('img'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(document.activeElement, { key: 'Escape' });
  userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test('says so when a picture cannot load, after trying the original once', () => {
  render(<Viewer />);
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('img')).toHaveAttribute('src', '/imgs/cars/1.png');
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('This image can’t be displayed here.')).toBeInTheDocument();
});

test('actual size falls back to the original, then says so', () => {
  render(<Viewer />);
  userEvent.click(screen.getByRole('button', { name: 'Actual size' }));
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('img')).toHaveAttribute('src', '/imgs/cars/1.png');
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('This image can’t be displayed here.')).toBeInTheDocument();
});
