import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Reveal from '../../components/common/Reveal.jsx'

function AboutUsPage() {
  useEffect(() => {
    const previousTitle = document.title
    const bodyHadAboutClass = document.body.classList.contains('about-page')
    document.body.classList.add('about-page')
    document.title = 'About Us | Smart Campus Lost & Found'
    return () => {
      document.title = previousTitle
      if (!bodyHadAboutClass) {
        document.body.classList.remove('about-page')
      }
    }
  }, [])

  return (
      <div className="about-main about-page">
        {"\r\n        "}
        <section className="about-hero" aria-labelledby="about-title">
          {"\r\n            "}
          <Reveal className="about-hero-content" as="div" revealType="scroll">
            {"\r\n                "}
            <p className="about-project-badge">
              {"\r\n                    "}
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {"\r\n                        "}
                <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2">

                </path>
                {"\r\n                        "}
                <circle cx="10" cy="7" r="4">

                </circle>
                {"\r\n                        "}
                <path d="M20 8v6M23 11h-6">

                </path>
                {"\r\n                    "}
              </svg>
              {"\r\n                    About The Project\r\n                "}
            </p>
            {"\r\n                "}
            <h1 id="about-title">
              {"\r\n                    "}
              <span>
                {"Empowering the Campus"}
              </span>
              {"\r\n                    "}
              <span>
                {"Community Through"}
              </span>
              {"\r\n                    "}
              <span className="about-accent">
                {"Technology"}
              </span>
              {"\r\n                "}
            </h1>
            {"\r\n                "}
            <p className="about-hero-description">
              {"\r\n                    A campus service for reporting lost and found items, browsing approved listings, and managing claims. Account and reporting workflows are available; automated matching is not active.\r\n                "}
            </p>
            {"\r\n            "}
          </Reveal>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <section className="about-statistics" aria-label="Project statistics">
          {"\r\n            "}
          <article className="about-stat-card">
            {"\r\n                "}
            <span className="about-stat-icon">
              {"\r\n                    "}
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {"\r\n                        "}
                <circle cx="12" cy="12" r="9">

                </circle>
                {"\r\n                        "}
                <path d="m8 12 2.5 2.5L16 9">

                </path>
                {"\r\n                    "}
              </svg>
              {"\r\n                "}
            </span>
            {"\r\n                "}
            <span className="about-stat-copy">
              <strong>
                {"2026"}
              </strong>
              <span>
                {"ESTABLISHED"}
              </span>
            </span>
            {"\r\n            "}
          </article>
          {"\r\n            "}
          <article className="about-stat-card">
            {"\r\n                "}
            <span className="about-stat-icon">
              {"\r\n                    "}
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {"\r\n                        "}
                <path d="M12 18V5">

                </path>
                {"\r\n                        "}
                <path d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4">

                </path>
                {"\r\n                        "}
                <path d="M17.6 6.5a3 3 0 0 0-5.6-1.5 3 3 0 0 0-5.6 1.5A3.5 3.5 0 0 0 7 13h10a3.5 3.5 0 0 0 .6-6.5Z">

                </path>
                {"\r\n                        "}
                <path d="M8 18h8M9 22h6">

                </path>
                {"\r\n                    "}
              </svg>
              {"\r\n                "}
            </span>
            {"\r\n                "}
            <span className="about-stat-copy">
              <strong>
                {"Planned"}
              </strong>
              <span>
                {"AI MATCHING"}
              </span>
            </span>
            {"\r\n            "}
          </article>
          {"\r\n            "}
          <article className="about-stat-card">
            {"\r\n                "}
            <span className="about-stat-icon">
              {"\r\n                    "}
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {"\r\n                        "}
                <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2">

                </path>
                {"\r\n                        "}
                <circle cx="10" cy="7" r="4">

                </circle>
                {"\r\n                        "}
                <path d="M20 21v-2a4 4 0 0 0-3-3.87M17 3.13a4 4 0 0 1 0 7.75">

                </path>
                {"\r\n                    "}
              </svg>
              {"\r\n                "}
            </span>
            {"\r\n                "}
            <span className="about-stat-copy">
              <strong>
                {"100%"}
              </strong>
              <span>
                {"STUDENT BUILT"}
              </span>
            </span>
            {"\r\n            "}
          </article>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <section className="about-origin" aria-labelledby="about-origin-title">
          {"\r\n            "}
          <div className="about-origin-layout">
            {"\r\n                "}
            <Reveal className="about-origin-copy" as="div" revealType="scroll">
              {"\r\n                    "}
              <p className="about-section-label">
                {"THE ORIGIN"}
              </p>
              {"\r\n                    "}
              <h2 id="about-origin-title">
                {"Born out of a"}
                <br />
                <span className="about-accent">
                  {"Campus Necessity"}
                </span>
              </h2>
              {"\r\n                    "}
              <p>
                {"Every semester, an untold number of valuable items—laptops, hard drives, student IDs, and wallets—are misplaced across the vast SIBAU campus."}
              </p>
              {"\r\n                    "}
              <p>
                {"Traditional methods of recovery, like checking with security desks or posting on disconnected social media groups, were highly inefficient and often frustrating for students."}
              </p>
              {"\r\n                    "}
              <blockquote>
                {"\"We realized that as IT students, we had the skills to build a centralized, intelligent solution to make belongings recovery effortless.\""}
              </blockquote>
              {"\r\n                "}
            </Reveal>
            {"\r\n\r\n                "}
            <Reveal className="about-vision-card" aria-label="Our vision and project module" as="aside" revealType="scroll">
              {"\r\n                    "}
              <div className="about-vision-block">
                {"\r\n                        "}
                <svg className="about-vision-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {"\r\n                            "}
                  <circle cx="12" cy="12" r="10">

                  </circle>
                  {"\r\n                            "}
                  <circle cx="12" cy="12" r="6">

                  </circle>
                  {"\r\n                            "}
                  <circle cx="12" cy="12" r="2">

                  </circle>
                  {"\r\n                        "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"Our Vision"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"To create a seamless, stress-free campus environment where losing an item doesn't mean it's gone forever. We imagine a community empowered by trust and state-of-the-art tech."}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                    "}
              <div className="about-vision-divider">

              </div>
              {"\r\n                    "}
              <div className="about-vision-block about-module-block">
                {"\r\n                        "}
                <svg className="about-module-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {"\r\n                            "}
                  <path d="m8 17-5-5 5-5">

                  </path>
                  {"\r\n                            "}
                  <path d="m16 7 5 5-5 5">

                  </path>
                  {"\r\n                            "}
                  <path d="m14 4-4 16">

                  </path>
                  {"\r\n                        "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"The IT Project Management (ITPM) Module"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"This platform was initiated as a comprehensive project under the ITPM module, applying Agile methodologies, rigorous system design, and collaborative development."}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                "}
            </Reveal>
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <section className="about-values" aria-labelledby="about-values-title">
          {"\r\n            "}
          <div className="about-values-inner">
            {"\r\n                "}
            <Reveal className="about-values-heading" as="div" revealType="scroll">
              {"\r\n                    "}
              <p className="about-section-label">
                {"PRINCIPLES"}
              </p>
              {"\r\n                    "}
              <h2 id="about-values-title">
                {"Our Core "}
                <span className="about-accent">
                  {"Values"}
                </span>
              </h2>
              {"\r\n                "}
            </Reveal>
            {"\r\n                "}
            <div className="about-values-grid">
              {"\r\n                    "}
              <Reveal className="about-value-card" as="article" revealType="scroll">
                {"\r\n                        "}
                <span className="about-value-icon">
                  {"\r\n                            "}
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {"\r\n                                "}
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z">

                    </path>
                    {"\r\n                                "}
                    <circle cx="12" cy="12" r="3">

                    </circle>
                    {"\r\n                            "}
                  </svg>
                  {"\r\n                        "}
                </span>
                {"\r\n                        "}
                <h3>
                  {"Transparency"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"Claim tracking will be available when account and backend services are connected."}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="about-value-card" as="article" revealType="scroll">
                {"\r\n                        "}
                <span className="about-value-icon">
                  {"\r\n                            "}
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {"\r\n                                "}
                    <rect x="4" y="10" width="16" height="11" rx="2">

                    </rect>
                    {"\r\n                                "}
                    <path d="M8 10V7a4 4 0 0 1 8 0v3">

                    </path>
                    {"\r\n                            "}
                  </svg>
                  {"\r\n                        "}
                </span>
                {"\r\n                        "}
                <h3>
                  {"Security"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"Account sign-in and report submission are available. Keep passwords and sensitive identifiers out of public report descriptions."}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="about-value-card" as="article" revealType="scroll">
                {"\r\n                        "}
                <span className="about-value-icon">
                  {"\r\n                            "}
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {"\r\n                                "}
                    <path d="m13 2-3 8h7l-6 12 2-9H6l7-11Z">

                    </path>
                    {"\r\n                            "}
                  </svg>
                  {"\r\n                        "}
                </span>
                {"\r\n                        "}
                <h3>
                  {"Speed"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"Automated matching is not active yet. Use the item search and filters to look for reports."}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="about-value-card" as="article" revealType="scroll">
                {"\r\n                        "}
                <span className="about-value-icon">
                  {"\r\n                            "}
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {"\r\n                                "}
                    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z">

                    </path>
                    {"\r\n                            "}
                  </svg>
                  {"\r\n                        "}
                </span>
                {"\r\n                        "}
                <h3>
                  {"Community"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"Built by students, for students — fostering a culture of honesty and mutual support on campus."}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                "}
            </div>
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <section className="about-cta" aria-labelledby="about-cta-title">
          {"\r\n            "}
          <Reveal className="about-cta-content" as="div" revealType="scroll">
            {"\r\n                "}
            <svg className="about-cta-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {"\r\n                    "}
              <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z">

              </path>
              {"\r\n                    "}
              <path d="m19 14 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5ZM5 2l.8 2.2L8 5l-2.2.8L5 8l-.8-2.2L2 5l2.2-.8L5 2Z">

              </path>
              {"\r\n                "}
            </svg>
            {"\r\n                "}
            <h2 id="about-cta-title">
              {"Experience the platform"}
            </h2>
            {"\r\n                "}
            <p>
              {"Browse current lost and found listings, submit reports, and manage item claims."}
            </p>
            {"\r\n                "}
            <div className="about-cta-actions">
              {"\r\n                    "}
              <Link className="about-cta-button about-cta-primary" to="/lost-items">
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {"\r\n                            "}
                  <circle cx="11" cy="11" r="7">

                  </circle>
                  {"\r\n                            "}
                  <path d="m20 20-4-4">

                  </path>
                  {"\r\n                        "}
                </svg>
                {"\r\n                        Browse Lost Items\r\n                    "}
              </Link>
              {"\r\n                    "}
              <Link className="about-cta-button about-cta-secondary" to="/">
                {"Back to Home"}
              </Link>
              {"\r\n                "}
            </div>
            {"\r\n            "}
          </Reveal>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        {"\r\n    "}
      </div>
  )
}

export default AboutUsPage
