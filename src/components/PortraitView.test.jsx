import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PortraitView from './PortraitView';

const work = {
  key: 'animals-cat',
  src: '/imgs/cat.png',
  category: 'animals',
  width: 1179,
  height: 659,
  variants: [
    { width: 384, height: 215, src: '/ak-media/img/cat-384.webp' },
    { width: 1179, height: 659, src: '/ak-media/img/cat-1179.webp' },
  ],
  alt: 'A cat beside its painting',
  label: 'Animal portrait 1 of 1',
  pair: { paintSide: 'right', gutter: [587, 592], photoAlt: 'The cat', paintingAlt: 'The painting' },
};

const pressed = () =>
  screen
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent);

test('switches between the photo, both and the painting', () => {
  render(<PortraitView work={work} onOpen={() => {}} />);

  expect(screen.getByRole('group', { name: 'Portrait view' })).toBeInTheDocument();
  expect(pressed()).toEqual(['Both']);
  userEvent.click(screen.getByRole('button', { name: 'Photo' }));
  expect(pressed()).toEqual(['Photo']);
  userEvent.click(screen.getByRole('button', { name: 'Painting' }));
  expect(pressed()).toEqual(['Painting']);
});

test('uses one file for every view', () => {
  const { container } = render(<PortraitView work={work} onOpen={() => {}} />);
  const images = [...container.querySelectorAll('img')];
  expect(images).toHaveLength(3);
  expect(new Set(images.map((image) => `${image.getAttribute('srcset')} ${image.getAttribute('sizes')}`)).size).toBe(1);
});

test('opens the whole work from the picture and from the link below it', () => {
  const onOpen = jest.fn();
  render(<PortraitView work={work} onOpen={onOpen} />);

  const picture = screen.getByRole('button', { name: 'Open full work: A cat beside its painting' });
  const link = screen.getByRole('button', { name: 'Open full work' });
  userEvent.click(picture);
  userEvent.click(link);
  expect(onOpen.mock.calls).toEqual([
    [work, picture],
    [work, link],
  ]);
});
