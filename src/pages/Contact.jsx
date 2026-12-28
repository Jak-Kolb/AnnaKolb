import React, { useState, useEffect, useRef } from 'react';
import './Contact.css';
import { Link } from 'react-router-dom';
import emailjs from 'emailjs-com';
import { MailerLitePopupButton } from '../components/MailerLite';

function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);
  const statusRef = useRef(null);

  // On a phone the result would otherwise land below the keyboard or the fold.
  useEffect(() => {
    if (submitStatus) statusRef.current.scrollIntoView?.({ block: 'nearest' });
  }, [submitStatus]);

  useEffect(() => {
    // Initialize EmailJS with your user ID
    emailjs.init('s36wETdvNMGlXRnI1'); // Replace with your actual EmailJS user ID
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      // Get current timestamp
      const currentTime = new Date().toLocaleString();
      // You'll need to replace these with your actual EmailJS credentials
      const result = await emailjs.send(
        'service_hi8orp2', // Replace with your EmailJS service ID
        'template_liex1w8', // Replace with your EmailJS template ID
        {
          from_name: formData.name,
          from_email: 'noreply@annakolb.com',
          reply_to: formData.email,
          subject: formData.subject,
          message: formData.message,
          time: currentTime,
        //   to_email: 'anna@annakolb.com'
        },
        's36wETdvNMGlXRnI1' // Replace with your EmailJS user ID
      );

      if (result.status === 200) {
        setSubmitStatus('success');
        setFormData({ name: '', email: '', subject: '', message: '' });
      } else {
        setSubmitStatus('error');
      }
    } catch (error) {
      console.error('Email send error:', error);
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page contact-page">
      <h1 className="page-title">Get in Touch</h1>

      <section className="contact-direct">
        <h2>Contact Information</h2>
        <dl>
          <div>
            <dt>Email</dt>
            <dd>
              <a href="mailto:anna@annakolb.com">anna@annakolb.com</a>
            </dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>
              <a href="tel:+13173791939">+1 (317) 379-1939</a>
            </dd>
          </div>
          {/* <div>
            <dt>Studio Address</dt>
            <dd>123 Art Street, Creative District<br />City, State 12345</dd>
          </div> */}
        </dl>
      </section>

      <section className="contact-form">
        <h2>Send a Message</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Your name"
              autoComplete="name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="your.email@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="subject">Subject</label>
            <input
              type="text"
              id="subject"
              name="subject"
              value={formData.subject}
              onChange={handleInputChange}
              placeholder="Commission, Collaboration, etc."
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="message">Message</label>
            <textarea
              id="message"
              name="message"
              rows="5"
              value={formData.message}
              onChange={handleInputChange}
              placeholder="Tell me about your project or inquiry..."
              required
            ></textarea>
          </div>

          <button type="submit" className="solid-button contact-send" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send Message'}
          </button>

          {/* Always here, so that a screen reader hears what appears in it. */}
          <p ref={statusRef} className={`contact-status is-${submitStatus || 'idle'}`} role="status">
            {submitStatus === 'success' && 'Thank you! Your message has been sent successfully.'}
            {submitStatus === 'error' && (
              <>
                <span className="contact-status-icon" aria-hidden="true">!</span>
                Sorry, there was an error sending your message. Please try again.
              </>
            )}
          </p>
        </form>
      </section>

      <div className="contact-more">
        <section>
          <h2>Social Media</h2>
          <dl>
            <div>
              <dt>Instagram</dt>
              <dd>@annakolb.art</dd>
            </div>
            <div>
              <dt>Facebook</dt>
              <dd>Anna Kolb Art</dd>
            </div>
            {/* <div>
              <dt>Twitter</dt>
              <dd>@AnnaKolbArt</dd>
            </div> */}
          </dl>
        </section>

        <section>
          <h2>Newsletter</h2>
          <p>Opt in for updates on new pieces, commission spots, and more.</p>
          <MailerLitePopupButton>Join the newsletter</MailerLitePopupButton>
        </section>
        {/*
        <section>
          <h2>Business Hours</h2>
          <dl>
            <div>
              <dt>Studio Hours</dt>
              <dd>Tuesday - Saturday<br />10:00 AM - 6:00 PM</dd>
            </div>
            <div>
              <dt>Appointments</dt>
              <dd>Available by request</dd>
            </div>
          </dl>
        </section> */}

        <Link to="/" className="text-link">← Back to Home</Link>
      </div>
    </div>
  );
}

export default Contact;
