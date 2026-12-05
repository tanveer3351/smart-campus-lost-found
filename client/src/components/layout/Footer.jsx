import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer>
      <section className="footer-links-section">
        <div className="links-container">
          <div className="links-boxes" id="system-details">
            <div className="system-logo">
              <div className="logo-text">
                <h2>
                  SIBA<span id="uni">UNI</span>
                </h2>
              </div>
              <p>
                Smart Campus Lost &amp; Found is a frontend preview with sample
                listings. Reports, account services, and AI matching are not
                connected yet.
              </p>
            </div>
          </div>

          <div className="links-boxes" id="quick-links">
            <h4>Quick Links</h4>
            <ul>
              <li>
                <Link to="/">
                  <span /> Home
                </Link>
              </li>
              <li>
                <Link to="/lost-items">
                  <span /> Lost Items
                </Link>
              </li>
              <li>
                <Link to="/found-items">
                  <span /> Found Items
                </Link>
              </li>
              <li>
                <Link to="/about-us">
                  <span /> About Us
                </Link>
              </li>
            </ul>
          </div>

          <div className="links-boxes" id="resources">
            <h4>Resources</h4>
            <ul>
              <li>
                <Link to="/#claim-item-faq">
                  <span /> How to Claim an Item
                </Link>
              </li>
              <li>
                <Link to="/#reporting-guidelines">
                  <span /> How to Claim an Item Report Guidelines
                </Link>
              </li>
              <li>
                <Link to="/#ai-matching-faq">
                  <span /> AI Matching System
                </Link>
              </li>
              <li>
                <a href="mailto:info@iba-suk.edu.pk">
                  <span /> Student Support
                </a>
              </li>
            </ul>
          </div>

          <div className="contact-info">
            <h4>Lost &amp; Found Office</h4>
            <div className="contact-item">
              <div className="contact-icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#F0A500"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
              </div>
              <div className="contact-details">
                <h4>Knowledge center, 1st Floor</h4>
                <p>SIBAU Main Campus</p>
              </div>
            </div>
            <div className="contact-item">
              <div className="contact-icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#F0A500"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </div>
              <div className="contact-details">
                <h4>Mon - Fri: 9:00 AM - 5:00 PM</h4>
                <p>Closed on public holidays</p>
              </div>
            </div>
            <div className="contact-item">
              <div className="contact-icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#F0A500"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </div>
              <div className="contact-details">
                <h4>info@iba-suk.edu.pk</h4>
                <p>We respond within 24 hours</p>
              </div>
            </div>
            <div className="contact-item">
              <div className="contact-icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#F0A500"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z" />
                </svg>
              </div>
              <div className="contact-details">
                <h4>071-5644000-05</h4>
                <p>Ext: 12345</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="copy-right-section">
        <div className="copy-right-container">
          <p>
            &copy; 2026 SIBAU UNI &ndash; Sukkur Institute of Business
            Administration University. All rights reserved.
          </p>
          <div className="legal-links">
            <span>Privacy Policy unavailable</span>
            <span>Terms of Use unavailable</span>
            <a
              href="https://www.iba-suk.edu.pk/"
              className="institution-link"
            >
              SIBAU UNI <span aria-hidden="true">&#8599;</span>
            </a>
          </div>
        </div>
      </section>
    </footer>
  )
}

export default Footer
