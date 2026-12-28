import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from './Footer';

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Footer />
    </MemoryRouter>
  );

test('invites visitors to the newsletter and keeps the copyright wording', () => {
  renderAt('/');

  expect(screen.getByRole('link', { name: 'Join the newsletter' })).toHaveAttribute('href', '/newsletter');
  expect(screen.getByText('© 2025 Anna Kolb. All rights reserved.')).toBeInTheDocument();
});

test.each(['/newsletter', '/newsletter/'])('leaves out the invitation on %s', (path) => {
  renderAt(path);

  expect(screen.queryByRole('link', { name: 'Join the newsletter' })).not.toBeInTheDocument();
  expect(screen.getByText('© 2025 Anna Kolb. All rights reserved.')).toBeInTheDocument();
});
