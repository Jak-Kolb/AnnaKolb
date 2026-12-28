import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PairStage, ViewSwitch } from './PortraitView';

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

test('the switch says which view is showing and asks for another', () => {
  const onChange = jest.fn();
  render(<ViewSwitch view="both" onChange={onChange} />);

  expect(screen.getByRole('group', { name: 'Portrait view' })).toBeInTheDocument();
  expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Both');
  userEvent.click(screen.getByRole('button', { name: 'Photo' }));
  expect(onChange).toHaveBeenCalledWith('photo');
});

test('uses one file for every view', () => {
  const { container } = render(<PairStage work={work} view="both" sizes="100vw" />);
  const images = [...container.querySelectorAll('img')];
  expect(images).toHaveLength(3);
  expect(new Set(images.map((image) => `${image.getAttribute('srcset')} ${image.getAttribute('sizes')}`)).size).toBe(1);
});
