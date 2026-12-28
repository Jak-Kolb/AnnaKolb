import React from 'react';
import { Link } from 'react-router-dom';
import { publicAsset } from '../art/catalog';
import './About.css';

function About() {
  return (
    <div className="page about-page">
      <h1 className="page-title">About Me</h1>
      <p>
      Hello and welcome to my art page! My name is Anna Kolb, and I attend Hope College! I have a passion for tennis, traveling, and painting.
      </p>
      <figure className="about-figure">
        <img
          src={publicAsset('anna-kolb.webp')}
          width={1024}
          height={1535}
          alt="Anna Kolb smiling beside a fountain, one arm raised to her hair."
        />
      </figure>
      <p>
      I love capturing the beauty of the outdoors, from serene landscapes to vibrant florals. One of my greatest joys in painting comes from creating animal and home portraits. There is something deeply rewarding about bringing out the character and emotion in each pet’s expression. I love seeing the joy and excitement in my customers' faces when they see their beloved pets and homes immortalized on canvas.
      </p>
      <p>
      Thank you for visiting my page! Please feel free to explore my gallery and reach out if you have any questions or would like to commission a custom piece.
      </p>
      <Link to="/contact" className="text-link about-contact">
        Contact
      </Link>
    </div>
  );
}

export default About;
