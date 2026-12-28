import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import emailjs from 'emailjs-com';
import Contact from './Contact';

// No test may reach EmailJS.
jest.mock('emailjs-com', () => ({ init: jest.fn(), send: jest.fn() }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <Contact />
    </MemoryRouter>
  );

function fillIn() {
  userEvent.type(screen.getByLabelText('Name'), 'Pat');
  userEvent.type(screen.getByLabelText('Email'), 'pat@example.com');
  userEvent.type(screen.getByLabelText('Subject'), 'A portrait');
  userEvent.type(screen.getByLabelText('Message'), 'Of my dog.');
}

const sendButton = () => screen.getByRole('button', { name: /send/i });

test('has one heading and real email, phone, newsletter and home links', () => {
  renderPage();

  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'anna@annakolb.com' })).toHaveAttribute('href', 'mailto:anna@annakolb.com');
  expect(screen.getByRole('link', { name: '+1 (317) 379-1939' })).toHaveAttribute('href', 'tel:+13173791939');
  expect(screen.getByRole('link', { name: 'Join the newsletter' })).toHaveAttribute('href', '/newsletter');
  expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
  expect(screen.queryByRole('link', { name: /annakolb\.art|Anna Kolb Art/ })).not.toBeInTheDocument();
  expect(emailjs.init).toHaveBeenCalledWith(expect.any(String));
});

test('requires all four fields and an email address', () => {
  renderPage();

  ['Name', 'Email', 'Subject', 'Message'].forEach((label) => expect(screen.getByLabelText(label)).toBeRequired());
  expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
});

test('sends the same payload, then says so and clears the form', async () => {
  emailjs.send.mockResolvedValue({ status: 200 });
  renderPage();

  fillIn();
  userEvent.click(sendButton());

  expect(await screen.findByText('Thank you! Your message has been sent successfully.')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('sent successfully');
  expect(emailjs.send).toHaveBeenCalledWith(
    expect.any(String), // the service, template and key live in Contact.jsx alone
    expect.any(String),
    {
      from_name: 'Pat',
      from_email: 'noreply@annakolb.com',
      reply_to: 'pat@example.com',
      subject: 'A portrait',
      message: 'Of my dog.',
      time: expect.any(String),
    },
    expect.any(String)
  );
  expect(screen.getByLabelText('Message')).toHaveValue('');
});

test('keeps the draft after a failure so it can be sent again', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  emailjs.send.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ status: 200 });
  renderPage();

  fillIn();
  userEvent.click(sendButton());

  expect(await screen.findByText('Sorry, there was an error sending your message. Please try again.')).toBeInTheDocument();
  expect(screen.getByLabelText('Message')).toHaveValue('Of my dog.');

  userEvent.click(sendButton());
  expect(await screen.findByText('Thank you! Your message has been sent successfully.')).toBeInTheDocument();
  expect(screen.queryByText(/there was an error/)).not.toBeInTheDocument();
});

test('does not send twice while the first send is in flight', async () => {
  let finish;
  emailjs.send.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  renderPage();

  fillIn();
  userEvent.click(sendButton());
  expect(sendButton()).toBeDisabled();
  userEvent.click(sendButton());
  expect(emailjs.send).toHaveBeenCalledTimes(1);

  finish({ status: 200 });
  expect(await screen.findByText('Thank you! Your message has been sent successfully.')).toBeInTheDocument();
});
