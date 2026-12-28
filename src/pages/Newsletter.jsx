import React from 'react';
import { publicAsset } from '../art/catalog';
import { MailerLiteForm } from '../components/MailerLite';
import './Newsletter.css';

function Newsletter() {
  return (
    <div className="page newsletter-page">
      <div className="newsletter-signup">
        <h1 className="page-title">Join my art newsletter</h1>
        <MailerLiteForm />
      </div>
      <img
        className="newsletter-photo"
        src={publicAsset('imgs/newsletter-header.jpg')}
        alt=""
        width={800}
        height={800}
      />
    </div>
  );
}

export default Newsletter;
