import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Reveal from '../../components/common/Reveal.jsx'
import ItemCard from '../../components/items/ItemCard.jsx'
import ItemIconDefinitions from '../../components/items/ItemIconDefinitions.jsx'
import { toItemViewModel } from '../../components/items/itemPresentation.js'
import { listItems } from '../../services/api/itemsService.js'
import { getActiveUserCount } from '../../services/api/publicStatsService.js'
import { fetchRecentReport } from '../../utils/recentReports.js'
import '../../styles/home-page.css'

function HomePage() {
  const navigate = useNavigate()
  const workingBoxesRef = useRef(null)
  const [activeUserCount, setActiveUserCount] = useState(null)
  const [activeUserCountError, setActiveUserCountError] = useState(false)
  const [recentReports, setRecentReports] = useState({
    lost: { items: [], error: null },
    found: { items: [], error: null },
  })
  const [recentReportsLoading, setRecentReportsLoading] = useState({
    lost: true,
    found: true,
  })
  const [recentReportsReload, setRecentReportsReload] = useState(0)
  const handleLostReport = () => navigate('/report-item')
  const retryRecentReports = () => {
    setRecentReportsLoading({ lost: true, found: true })
    setRecentReports((current) => ({
      lost: { ...current.lost, error: null },
      found: { ...current.found, error: null },
    }))
    setRecentReportsReload((version) => version + 1)
  }

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Smart Campus Lost & Found'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    for (const type of ['lost', 'found']) {
      void fetchRecentReport(listItems, type, {
        signal: controller.signal,
      }).then((result) => {
        if (active) {
          setRecentReports((current) => ({ ...current, [type]: result }))
          setRecentReportsLoading((current) => ({
            ...current,
            [type]: false,
          }))
        }
      })
    }

    return () => {
      active = false
      controller.abort()
    }
  }, [recentReportsReload])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let pending = false
    const refreshActiveUserCount = async () => {
      if (pending || document.visibilityState === 'hidden') return
      pending = true
      try {
        const result = await getActiveUserCount({ signal: controller.signal })
        if (!Number.isSafeInteger(result?.count) || result.count < 0) {
          throw new Error('The active user count response is invalid.')
        }
        if (active) {
          setActiveUserCount(result.count)
          setActiveUserCountError(false)
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setActiveUserCount(null)
          setActiveUserCountError(true)
        }
      } finally {
        pending = false
      }
    }

    void refreshActiveUserCount()
    const interval = window.setInterval(refreshActiveUserCount, 30000)
    window.addEventListener('focus', refreshActiveUserCount)
    document.addEventListener('visibilitychange', refreshActiveUserCount)

    return () => {
      active = false
      controller.abort()
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshActiveUserCount)
      document.removeEventListener('visibilitychange', refreshActiveUserCount)
    }
  }, [])

  useEffect(() => {
    const container = workingBoxesRef.current
    if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined
    }

    gsap.registerPlugin(ScrollTrigger)
    const context = gsap.context(() => {
      const cards = Array.from(container.querySelectorAll('.working-boxes'))
      const stackScales = [1, 0.98, 0.96, 1]
      const stackRotations = [-4, 2, -2, 4]
      const getStackOffsets = () => {
        const centers = cards.map((card) => ({
          x: card.offsetLeft + card.offsetWidth / 2,
          y: card.offsetTop + card.offsetHeight / 2,
        }))
        const center = centers.reduce((total, point) => ({
          x: total.x + point.x / centers.length,
          y: total.y + point.y / centers.length,
        }), { x: 0, y: 0 })

        return centers.map((point, index) => ({
          x: center.x - point.x + (index - 1.5) * 4,
          y: center.y - point.y + (index - 1.5) * 6,
        }))
      }
      const initialStackOffsets = getStackOffsets()
      gsap.set(cards, {
        '--stack-x': (index) => `${initialStackOffsets[index].x}px`,
        '--stack-y': (index) => `${initialStackOffsets[index].y}px`,
        '--stack-rotation': (index) => `${stackRotations[index]}deg`,
        '--stack-scale': (index) => stackScales[index],
      })
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: () => `top ${Math.max(0, window.innerHeight - container.offsetHeight * 0.15)}px`,
          end: 'top 50%',
          scrub: 0.35,
          invalidateOnRefresh: true,
          onUpdate: (trigger) => {
            cards.forEach((card, index) => {
              card.style.zIndex = trigger.progress < 1 ? String(cards.length - index) : ''
            })
          },
        },
      })
      timeline.fromTo(cards, {
        '--stack-x': (index) => `${getStackOffsets()[index].x}px`,
        '--stack-y': (index) => `${getStackOffsets()[index].y}px`,
        '--stack-rotation': (index) => `${stackRotations[index]}deg`,
        '--stack-scale': (index) => stackScales[index],
      }, {
        '--stack-x': '0px',
        '--stack-y': '0px',
        '--stack-rotation': '0deg',
        '--stack-scale': 1,
        duration: 1,
        stagger: 0.06,
        ease: 'none',
      })
    }, container)
    return () => context.revert()
  }, [])

  return (
      <div className="main home-page">
        <ItemIconDefinitions />
        {"\r\n        "}
        <section className="hero-section">
          {"\r\n            "}
          <div className="hero-content">
            {"\r\n                "}
            <div className="description">
              {"\r\n                    "}
              <div id="title">
                {"\r\n                        "}
                <h1 id="main-heading">
                  {"\r\n                            Recover What "}
                  <span id="matters">
                    {"Matters."}
                  </span>
                  {"\r\n                        "}
                </h1>
                {"\r\n                    "}
              </div>
              {"\r\n                    "}
              <div id="para">
                {"\r\n                        "}
                <p>
                  {"\r\n                            Browse approved lost and found reports, search them manually, and submit reports for review. Sign in to claim found items; automated matching and real-time messaging are not available yet.\r\n                        "}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                "}
            </div>
            {"\r\n\r\n                "}
            <div className="hero-btns">
              {"\r\n                    "}
              <button id="report-btn" type="button" onClick={handleLostReport}>
                {"\r\n              Report Lost Item\r\n              "}
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {"\r\n                "}
                  <path d="M5 12h14">

                  </path>
                  {"\r\n                "}
                  <path d="m12 5 7 7-7 7">

                  </path>
                  {"\r\n              "}
                </svg>
                {"\r\n            "}
              </button>
              {"\r\n\r\n                    "}
              <Link id="found-btn" to="/report-found-item">
                {"\r\n              Upload Found Items\r\n              "}
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {"\r\n                "}
                  <path d="M5 12h14">

                  </path>
                  {"\r\n                "}
                  <path d="m12 5 7 7-7 7">

                  </path>
                  {"\r\n              "}
                </svg>
                {"\r\n            "}
              </Link>
              {"\r\n                "}
            </div>
            {"\r\n                "}
            <div className="hero-benefits">
              {"\r\n                    "}
              <p>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {"\r\n                "}
                  <circle cx="12" cy="12" r="10">

                  </circle>
                  {"\r\n                "}
                  <path d="m9 12 2 2 4-4">

                  </path>
                  {"\r\n              "}
                </svg>
                {" Built for SIBAU students\r\n                    "}
              </p>
              {"\r\n                    "}
              <p>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {"\r\n                "}
                  <circle cx="12" cy="12" r="10">

                  </circle>
                  {"\r\n                "}
                  <path d="m9 12 2 2 4-4">

                  </path>
                  {"\r\n              "}
                </svg>
                {" Manual search of approved reports\r\n                    "}
              </p>
              {"\r\n                    "}
              <p>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00c96b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {"\r\n                "}
                  <circle cx="12" cy="12" r="10">

                  </circle>
                  {"\r\n                "}
                  <path d="m9 12 2 2 4-4">

                  </path>
                  {"\r\n              "}
                </svg>
                {" Email verification protects your account\r\n                    "}
              </p>
              {"\r\n                "}
            </div>
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <Reveal className="quick-summary" as="section" revealType="stats">
          {"\r\n            "}
          <div className="summary-content">
            {"\r\n                "}
            <div className="boxes" style={{ "--i": "1" }} id="box1">
              {"\r\n                    "}
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00c96b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {"\r\n              "}
                <circle cx="12" cy="12" r="10">

                </circle>
                {"\r\n              "}
                <path d="m9 12 2 2 4-4">

                </path>
                {"\r\n            "}
              </svg>
              {"\r\n                    "}
              <strong>Approved</strong>
              {"\r\n                    "}
              <p>
                {"PUBLIC REPORTS"}
              </p>
              {"\r\n                "}
            </div>
            {"\r\n                "}
            <div className="boxes" style={{ "--i": "2" }} id="box2">
              {"\r\n                    "}
              <svg className="custom-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {"\r\n              "}
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2">

                </path>
                {"\r\n              "}
                <circle cx="9" cy="7" r="4">

                </circle>
                {"\r\n              "}
                <path d="M23 21v-2a4 4 0 0 0-3-3.87">

                </path>
                {"\r\n              "}
                <path d="M16 3.13a4 4 0 0 1 0 7.75">

                </path>
                {"\r\n            "}
              </svg>
              {"\r\n                    "}
              <strong aria-live="polite">
                {activeUserCountError
                  ? 'Unavailable'
                  : activeUserCount === null
                    ? 'Loading…'
                    : activeUserCount.toLocaleString()}
              </strong>
              {"\r\n                    "}
              <p>
                {"ACTIVE USERS"}
              </p>
              {"\r\n                "}
            </div>
            {"\r\n                "}
            <div className="boxes" style={{ "--i": "3" }} id="box3">
              {"\r\n                    "}
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {"\r\n              "}
                <circle cx="11" cy="11" r="7" />
                {"\r\n              "}
                <path d="m20 20-4-4" />
                {"\r\n            "}
              </svg>
              {"\r\n\r\n                    "}
              <strong>Manual</strong>
              {"\r\n                            "}
              <p>
                {"ITEM SEARCH"}
              </p>
              {"\r\n                "}
            </div>
            {"\r\n                "}
            <div className="boxes" style={{ "--i": "4" }} id="box4">
              {"\r\n                    "}
              <svg className="custom-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {"\r\n              "}
                <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
                <path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14Z" />
                {"\r\n            "}
              </svg>
              {"\r\n                    "}
              <strong>Not active</strong>
              {"\r\n                    "}
              <p>
                {"AUTOMATED MATCHING"}
              </p>
              {"\r\n                "}
            </div>
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </Reveal>
        {"\r\n\r\n        "}
        <section className="working-section">
          {"\r\n            "}
          <div className="working-content">
            {"\r\n                "}
            <Reveal className="working-text" as="div" revealType="scroll">
              {"\r\n                    "}
              <p id="get-start">
                {"GETTING STARTED"}
              </p>
              {"\r\n                    "}
              <h2 id="howitwoks">
                {"How Does It "}
                <span id="work">
                  {"Work?"}
                </span>
              </h2>
              {"\r\n                    "}
              <p id="steps-text">
                {"\r\n                        Search approved reports and submit an item for review\r\n                    "}
              </p>
              {"\r\n                "}
            </Reveal>
            {"\r\n                "}
            <div className="working-boxes-container" ref={workingBoxesRef}>
              {"\r\n                    "}
              <div className="working-boxes" id="box1">
                {"\r\n                        "}
                <span className="working-step-number" aria-hidden="true">
                  {"01"}
                </span>
                {"\r\n                        "}
                <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#FEF3C7">

                  </rect>
                  {"\r\n\r\n                "}
                  {"\r\n                "}
                  <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                    {"\r\n                  "}
                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2">

                    </path>
                    {"\r\n                  "}
                    <rect x="8" y="2" width="8" height="3" rx="1" ry="1" fill="#FDE68A">

                    </rect>
                    {"\r\n                  "}
                    <line x1="8" y1="11" x2="16" y2="11">

                    </line>
                    {"\r\n                  "}
                    <line x1="8" y1="15" x2="16" y2="15">

                    </line>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"Report"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Submit a lost or found item report with its details and photo for review.\r\n                        "}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                    "}
              <div className="working-boxes" id="box2">
                {"\r\n                        "}
                <span className="working-step-number" aria-hidden="true">
                  {"02"}
                </span>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#F3E8FF">

                  </rect>
                  {"\r\n\r\n                "}
                  <g stroke="#7C3AED" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    {"\r\n                  "}
                    <g transform="translate(11, 12)">
                      {"\r\n                    "}
                      <path d="M12 3.5                         C10 1.5 7 2 6 4.5                         C3 4.5 2 7 3 9                         C0.5 10.5 1 14 3.5 15 C2.5 18 5 21 8 21 C10.5 21 12 19 12 17">

                      </path>
                      {"\r\n\r\n                    "}
                      <path d="M12 4 V19">

                      </path>
                      {"\r\n                    "}
                      <path d="M6 8 C8 8 9 10 9 11">

                      </path>
                      {"\r\n                    "}
                      <path d="M4 14 C7 13 9 15 9 17">

                      </path>
                      {"\r\n                  "}
                    </g>
                    {"\r\n\r\n                  "}
                    {"\r\n                  "}
                    <g transform="translate(25, 12)">
                      {"\r\n                    "}
                      <path d="M0 3.5                         C2 1.5 5 2 6 4.5                         C9 4.5 10 7 9 9                         C11.5 10.5 11 14 8.5 15 C9.5 18 7 21 4 21 C1.5 21 0 19 0 17">

                      </path>
                      {"\r\n\r\n                    "}
                      <path d="M0 4 V19">

                      </path>
                      {"\r\n                    "}
                      <path d="M6 8 C4 8 3 10 3 11">

                      </path>
                      {"\r\n                    "}
                      <path d="M8 14 C5 13 3 15 3 17">

                      </path>
                      {"\r\n                  "}
                    </g>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n\r\n                        "}
                <h3>
                  {"Manual Search"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Search approved lost and found reports by keyword, category, or location.\r\n                        "}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                    "}
              <div className="working-boxes" id="box3">
                {"\r\n                        "}
                <span className="working-step-number" aria-hidden="true">
                  {"03"}
                </span>
                {"\r\n                        "}
                <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#E0E7FF">

                  </rect>
                  {"\r\n\r\n                "}
                  {"\r\n                "}
                  <g stroke="#1E3A8A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                    {"\r\n                  "}
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z">

                    </path>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"Claim"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Sign in to submit a claim with identifying details. An administrator reviews each claim.\r\n                        "}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                    "}
              <div className="working-boxes" id="box4">
                {"\r\n                        "}
                <span className="working-step-number" aria-hidden="true">
                  {"04"}
                </span>
                {"\r\n                        "}
                <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#E0F2F1">

                  </rect>
                  {"\r\n\r\n                "}
                  {"\r\n                "}
                  <g stroke="#0D9488" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <polyline points="16 10 11 15 8 12">

                    </polyline>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"Contact"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            For help with an item, contact the campus Lost & Found office directly.\r\n                        "}
                </p>
                {"\r\n                    "}
              </div>
              {"\r\n                "}
            </div>
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <section className="features-section">
          {"\r\n            "}
          <div className="features-content">
            {"\r\n                "}
            <Reveal className="features-heading" as="div" revealType="scroll">
              {"\r\n                    "}
              <p id="feature-title">
                {"PLATFORM FEATURES"}
              </p>
              {"\r\n                    "}
              <h2 id="whychoose">
                {"\r\n                        Why Choose "}
                <span id="smartcampus">
                  {"Smart Campus?"}
                </span>
                {"\r\n                    "}
              </h2>
              {"\r\n                "}
            </Reveal>
            {"\r\n\r\n                "}
            <div className="feature-boxes-container">
              {"\r\n                    "}
              <Reveal className="feature-boxes" id="box1" as="div" revealType="cards" revealGroup="feature" revealIndex={0} revealCount={4}>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#F3E8FF">

                  </rect>
                  {"\r\n\r\n                "}
                  <g stroke="#7C3AED" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    {"\r\n                  "}
                    <g transform="translate(11, 12)">
                      {"\r\n                    "}
                      <path d="M12 3.5                         C10 1.5 7 2 6 4.5                         C3 4.5 2 7 3 9                         C0.5 10.5 1 14 3.5 15 C2.5 18 5 21 8 21 C10.5 21 12 19 12 17">

                      </path>
                      {"\r\n\r\n                    "}
                      <path d="M12 4 V19">

                      </path>
                      {"\r\n                    "}
                      <path d="M6 8 C8 8 9 10 9 11">

                      </path>
                      {"\r\n                    "}
                      <path d="M4 14 C7 13 9 15 9 17">

                      </path>
                      {"\r\n                  "}
                    </g>
                    {"\r\n\r\n                  "}
                    {"\r\n                  "}
                    <g transform="translate(25, 12)">
                      {"\r\n                    "}
                      <path d="M0 3.5                         C2 1.5 5 2 6 4.5                         C9 4.5 10 7 9 9                         C11.5 10.5 11 14 8.5 15 C9.5 18 7 21 4 21 C1.5 21 0 19 0 17">

                      </path>
                      {"\r\n\r\n                    "}
                      <path d="M0 4 V19">

                      </path>
                      {"\r\n                    "}
                      <path d="M6 8 C4 8 3 10 3 11">

                      </path>
                      {"\r\n                    "}
                      <path d="M8 14 C5 13 3 15 3 17">

                      </path>
                      {"\r\n                  "}
                    </g>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n\r\n                        "}
                <h3>
                  {"Manual Item Search"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Search approved reports using their descriptions, categories, and locations.\r\n                        "}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="feature-boxes" id="box2" as="div" revealType="cards" revealGroup="feature" revealIndex={1} revealCount={4}>
                {"\r\n                        "}
                <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#1C2A5912">

                  </rect>
                  {"\r\n\r\n                "}
                  {"\r\n                "}
                  <g stroke="#1E3A8A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                    {"\r\n                  "}
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z">

                    </path>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n\r\n                        "}
                <h3>
                  {"Account Security"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Sign in and verify your email before submitting a report.\r\n                        "}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="feature-boxes" id="box3" as="div" revealType="cards" revealGroup="feature" revealIndex={2} revealCount={4}>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#FEF3C7">

                  </rect>
                  {"\r\n\r\n                "}
                  <g stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <path d="M24 12                C20.5 12 18.5 14.5 18.5 18                V24                C18.5 26 17.5 27.5 16 29                L15.5 30                C14.5 31.5 15.5 33 17 33                H31                C32.5 33 33.5 31.5 32.5 30                L32 29                C30.5 27.5 29.5 26 29.5 24 V18 C29.5 14.5 27.5 12 24 12Z">

                    </path>
                    {"\r\n                  "}
                    <path d="M21.5 36 A2.5 2.5 0 0 0 26.5 36">

                    </path>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"Notifications (Planned)"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Claim and match notifications are not available yet.\r\n                        "}
                </p>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="feature-boxes" id="box4" as="div" revealType="cards" revealGroup="feature" revealIndex={3} revealCount={4}>
                {"\r\n                        "}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
                  {"\r\n                "}
                  <rect width="48" height="48" rx="12" fill="#F0F8F9">

                  </rect>
                  {"\r\n\r\n                "}
                  <g stroke="#008080" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="24" cy="24" r="11">

                    </circle>
                    {"\r\n                  "}
                    <circle cx="24" cy="24" r="5">

                    </circle>
                    {"\r\n\r\n                  "}
                    <line x1="24" y1="13" x2="24" y2="19">

                    </line>
                    {"\r\n                  "}
                    <line x1="24" y1="29" x2="24" y2="35">

                    </line>
                    {"\r\n                  "}
                    <line x1="13" y1="24" x2="19" y2="24">

                    </line>
                    {"\r\n                  "}
                    <line x1="29" y1="24" x2="35" y2="24">

                    </line>
                    {"\r\n                "}
                  </g>
                  {"\r\n              "}
                </svg>
                {"\r\n                        "}
                <h3>
                  {"Administrator Tools"}
                </h3>
                {"\r\n                        "}
                <p>
                  {"\r\n                            Protected administrator tools support report moderation and claim review.\r\n                        "}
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
        <section className="recent-lost-section">
          {"\r\n            "}
          <div className="recent-lost-container">
            {"\r\n                "}
            <Reveal className="recent-lost-text" as="div" revealType="scroll">
              {"\r\n                    "}
              <p id="needhelp">
                {"NEEDS YOUR HELP"}
              </p>
              {"\r\n                    "}
              <div className="head-text">
                {"\r\n                        "}
                <h2>
                  {"Recent Lost Reports"}
                </h2>
                {"\r\n\r\n                        "}
                <Link className="view-all" aria-label="View all lost items" to="/lost-items">
                  {"\r\n                            "}
                  <p>
                    {"View All"}
                  </p>
                  {"\r\n                            "}
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <path d="M5 12h14">

                    </path>
                    {"\r\n                  "}
                    <path d="m12 5 7 7-7 7">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                </Link>
                {"\r\n                    "}
              </div>
              {"\r\n                "}
            </Reveal>
            {"\r\n\r\n                "}
            <div className="recent-lost-boxes" hidden>
              {"\r\n                    "}
              <Reveal className="lost-boxes" id="box1" to="/lost-item-details?item=hp-laptop-charger" as={Link} revealType="cards" revealGroup="lost" revealIndex={0} revealCount={3}>
                {"\r\n                        "}
                <div className="img-1">
                  {"\r\n                            "}
                  <div className="img-flages">
                    {"\r\n                                "}
                    <div className="lost-flag">
                      {"Lost"}
                    </div>
                    {"\r\n                                "}
                    <div className="status-flag resolved-flag">
                      {"Resolved"}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n\r\n                        "}
                <div className="item-detail">
                  {"\r\n                            "}
                  <h3>
                    {"Hp Laptop Charger"}
                  </h3>
                  {"\r\n                            "}
                  <p>
                    {"\r\n                                This is a black HP laptop power adapter with a power cord and plug. The adapter has HP branding along with various labels, specifications, and electrical markings on it.\r\n                            "}
                  </p>
                  {"\r\n                            "}
                  <div className="item-icons">
                    {"\r\n                                "}
                    <div className="item-location">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F0F4F8">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#3B4E78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="10" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"AB-V R-106"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="item-time">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#FEF3C7">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <rect x="3" y="4" width="18" height="16" rx="2" ry="2">

                          </rect>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="2" x2="7" y2="6">

                          </line>
                          {"\r\n                        "}
                          <line x1="17" y1="2" x2="17" y2="6">

                          </line>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="3" y1="9" x2="21" y2="9">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"09 Nov 2026"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="icon-catagory">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F5F3FF">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Electronics"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n\r\n                            "}
                  <div className="card-footer">
                    {"\r\n                                "}
                    <div className="views">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="30" height="30" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="12" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"3"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                                "}
                    <div className="view-details">
                      {"\r\n                                    "}
                      <p>
                        {"View Details"}
                      </p>
                      {"\r\n                                    "}
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {"\r\n                      "}
                        <path d="M5 12h14">

                        </path>
                        {"\r\n                      "}
                        <path d="m12 5 7 7-7 7">

                        </path>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="lost-boxes" id="box2" to="/lost-item-details?item=google-pixel-7-pro" as={Link} revealType="cards" revealGroup="lost" revealIndex={1} revealCount={3}>
                {"\r\n                        "}
                <div className="img-2">
                  {"\r\n                            "}
                  <div className="img-flages">
                    {"\r\n                                "}
                    <div className="lost-flag">
                      {"Lost"}
                    </div>
                    {"\r\n                                "}
                    <div className="status-flag matched-flag">
                      {"Matched"}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n\r\n                        "}
                <div className="item-detail">
                  {"\r\n                            "}
                  <h3>
                    {"Google Pixel 7 Pro"}
                  </h3>
                  {"\r\n                            "}
                  <p>
                    {"\r\n                                This is a Google Pixel 7 Pro smartphone featuring a large touchscreen display, advanced camera system, and a distinctive Google design.\r\n                            "}
                  </p>
                  {"\r\n                            "}
                  <div className="item-icons">
                    {"\r\n                                "}
                    <div className="item-location">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F0F4F8">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#3B4E78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="10" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Central Cafeteria"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="item-time">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#FEF3C7">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <rect x="3" y="4" width="18" height="16" rx="2" ry="2">

                          </rect>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="2" x2="7" y2="6">

                          </line>
                          {"\r\n                        "}
                          <line x1="17" y1="2" x2="17" y2="6">

                          </line>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="3" y1="9" x2="21" y2="9">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"15 Oct 2026"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="icon-catagory">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F5F3FF">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Electronics"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n\r\n                            "}
                  <div className="card-footer">
                    {"\r\n                                "}
                    <div className="views">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="30" height="30" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="12" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"5"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                                "}
                    <div className="view-details">
                      {"\r\n                                    "}
                      <p>
                        {"View Details"}
                      </p>
                      {"\r\n                                    "}
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {"\r\n                      "}
                        <path d="M5 12h14">

                        </path>
                        {"\r\n                      "}
                        <path d="m12 5 7 7-7 7">

                        </path>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="lost-boxes" id="box3" to="/lost-item-details?item=white-airpods" as={Link} revealType="cards" revealGroup="lost" revealIndex={2} revealCount={3}>
                {"\r\n                        "}
                <div className="img-3">
                  {"\r\n                            "}
                  <div className="img-flages">
                    {"\r\n                                "}
                    <div className="lost-flag">
                      {"Lost"}
                    </div>
                    {"\r\n                                "}
                    <div className="status-flag pending-flag">
                      {"Pending"}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n\r\n                        "}
                <div className="item-detail">
                  {"\r\n                            "}
                  <h3>
                    {"White AirPods"}
                  </h3>
                  {"\r\n                            "}
                  <p>
                    {"\r\n                                These are white wireless AirPods featuring a sleek, compact design, comfortable fit, and convenient wireless audio connectivity for listening to music and making calls.\r\n                            "}
                  </p>
                  {"\r\n                            "}
                  <div className="item-icons">
                    {"\r\n                                "}
                    <div className="item-location">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F0F4F8">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#3B4E78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="10" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Library Discussion Room 03"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="item-time">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#FEF3C7">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <rect x="3" y="4" width="18" height="16" rx="2" ry="2">

                          </rect>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="2" x2="7" y2="6">

                          </line>
                          {"\r\n                        "}
                          <line x1="17" y1="2" x2="17" y2="6">

                          </line>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="3" y1="9" x2="21" y2="9">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"04 Nov 2026"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="icon-catagory">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F5F3FF">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Electronics"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n\r\n                            "}
                  <div className="card-footer">
                    {"\r\n                                "}
                    <div className="views">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="30" height="30" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="12" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"2"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                                "}
                    <div className="view-details">
                      {"\r\n                                    "}
                      <p>
                        {"View Details"}
                      </p>
                      {"\r\n                                    "}
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {"\r\n                      "}
                        <path d="M5 12h14">

                        </path>
                        {"\r\n                      "}
                        <path d="m12 5 7 7-7 7">

                        </path>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                "}
            </div>
            <div className="recent-lost-boxes recent-report-cards">
              {recentReports.lost.items.map((item, index) => (
                <ItemCard
                  item={toItemViewModel(item, index)}
                  kind="lost"
                  key={item.id}
                />
              ))}
            </div>
            {recentReportsLoading.lost && (
              <p className="home-reports-status" role="status">
                Loading recent lost reports...
              </p>
            )}
            {recentReports.lost.error && (
              <div className="home-reports-status" role="alert">
                <p>{recentReports.lost.error}</p>
                <button
                  type="button"
                  onClick={retryRecentReports}
                >
                  Try again
                </button>
              </div>
            )}
            {!recentReportsLoading.lost &&
              !recentReports.lost.error &&
              recentReports.lost.items.length === 0 && (
                <p className="home-reports-status" role="status">
                  No approved lost reports yet.
                </p>
              )}
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </section>
        {"\r\n\r\n        "}
        <section className="recent-found-section" id="recent-found-items">
          {"\r\n            "}
          <div className="recent-found-container">
            {"\r\n                "}
            <Reveal className="recent-found-text" as="div" revealType="scroll">
              {"\r\n                    "}
              <p id="waitingforonwers">
                {"WAITING FOR OWNERS"}
              </p>
              {"\r\n                    "}
              <div className="head-text">
                {"\r\n                        "}
                <h2>
                  {"Recent Found Reports"}
                </h2>
                {"\r\n\r\n                        "}
                <Link className="view-all" aria-label="View all found items" to="/found-items">
                  {"\r\n                            "}
                  <p>
                    {"View All"}
                  </p>
                  {"\r\n                            "}
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <path d="M5 12h14">

                    </path>
                    {"\r\n                  "}
                    <path d="m12 5 7 7-7 7">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                            "}
                </Link>
                {"\r\n                    "}
              </div>
              {"\r\n                "}
            </Reveal>
            {"\r\n\r\n                "}
            <div className="recent-found-boxes" hidden>
              {"\r\n                    "}
              <Reveal className="found-boxes" id="box1" to="/found-item-details?item=wireless-gaming-mouse" as={Link} revealType="cards" revealGroup="found" revealIndex={0} revealCount={3}>
                {"\r\n                        "}
                <div className="img-1">
                  {"\r\n                            "}
                  <div className="img-flages">
                    {"\r\n                                "}
                    <div className="found-flag">
                      {"Found"}
                    </div>
                    {"\r\n                                "}
                    <div className="claimed-flag">
                      {"CLAIMED"}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n\r\n                        "}
                <div className="item-detail">
                  {"\r\n                            "}
                  <h3>
                    {"Wireless Gaming Mouse"}
                  </h3>
                  {"\r\n                            "}
                  <p>
                    {"\r\n                                "}
                    <svg xmlns="http://w3.org" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {"\r\n                    "}
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2">

                      </rect>
                      {"\r\n                    "}
                      <path d="M7 11V7a5 5 0 0 1 10 0v4">

                      </path>
                      {"\r\n                  "}
                    </svg>
                    {"\r\n                                "}
                    <i>
                      {"Description Hidden For Security"}
                    </i>
                    {"\r\n                            "}
                  </p>
                  {"\r\n                            "}
                  <div className="item-icons">
                    {"\r\n                                "}
                    <div className="item-location">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F0F4F8">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#3B4E78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="10" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"AB-V R-106"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="item-time">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#FEF3C7">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <rect x="3" y="4" width="18" height="16" rx="2" ry="2">

                          </rect>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="2" x2="7" y2="6">

                          </line>
                          {"\r\n                        "}
                          <line x1="17" y1="2" x2="17" y2="6">

                          </line>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="3" y1="9" x2="21" y2="9">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"09 Nov 2026"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="icon-catagory">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F5F3FF">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Electronics"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n\r\n                            "}
                  <div className="card-footer">
                    {"\r\n                                "}
                    <div className="views">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="30" height="30" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="12" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"3"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                                "}
                    <div className="view-details">
                      {"\r\n                                    "}
                      <p>
                        {"View Details"}
                      </p>
                      {"\r\n                                    "}
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {"\r\n                      "}
                        <path d="M5 12h14">

                        </path>
                        {"\r\n                      "}
                        <path d="m12 5 7 7-7 7">

                        </path>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="found-boxes" id="box2" to="/found-item-details?item=hp-usb-drive" as={Link} revealType="cards" revealGroup="found" revealIndex={1} revealCount={3}>
                {"\r\n                        "}
                <div className="img-2">
                  {"\r\n                            "}
                  <div className="img-flages">
                    {"\r\n                                "}
                    <div className="found-flag">
                      {"Found"}
                    </div>
                    {"\r\n                                "}
                    <div className="unclaimed-flag">
                      {"UNCLAIMED"}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n\r\n                        "}
                <div className="item-detail">
                  {"\r\n                            "}
                  <h3>
                    {"HP USB Drive"}
                  </h3>
                  {"\r\n                            "}
                  <p>
                    {"\r\n                                "}
                    <svg xmlns="http://w3.org" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {"\r\n                    "}
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2">

                      </rect>
                      {"\r\n                    "}
                      <path d="M7 11V7a5 5 0 0 1 10 0v4">

                      </path>
                      {"\r\n                  "}
                    </svg>
                    {"\r\n                                "}
                    <i>
                      {"Description Hidden For Security"}
                    </i>
                    {"\r\n                            "}
                  </p>
                  {"\r\n                            "}
                  <div className="item-icons">
                    {"\r\n                                "}
                    <div className="item-location">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F0F4F8">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#3B4E78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="10" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Central Cafeteria"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="item-time">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#FEF3C7">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <rect x="3" y="4" width="18" height="16" rx="2" ry="2">

                          </rect>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="2" x2="7" y2="6">

                          </line>
                          {"\r\n                        "}
                          <line x1="17" y1="2" x2="17" y2="6">

                          </line>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="3" y1="9" x2="21" y2="9">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"15 Oct 2026"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="icon-catagory">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F5F3FF">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Electronics"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n\r\n                            "}
                  <div className="card-footer">
                    {"\r\n                                "}
                    <div className="views">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="30" height="30" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="12" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"5"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                                "}
                    <div className="view-details">
                      {"\r\n                                    "}
                      <p>
                        {"View Details"}
                      </p>
                      {"\r\n                                    "}
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {"\r\n                      "}
                        <path d="M5 12h14">

                        </path>
                        {"\r\n                      "}
                        <path d="m12 5 7 7-7 7">

                        </path>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                    "}
              <Reveal className="found-boxes" id="box3" to="/found-item-details?item=pink-steel-water-bottle" as={Link} revealType="cards" revealGroup="found" revealIndex={2} revealCount={3}>
                {"\r\n                        "}
                <div className="img-3">
                  {"\r\n                            "}
                  <div className="img-flages">
                    {"\r\n                                "}
                    <div className="found-flag">
                      {"Found"}
                    </div>
                    {"\r\n                                "}
                    <div className="claimed-flag">
                      {"CLAIMED"}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n\r\n                        "}
                <div className="item-detail">
                  {"\r\n                            "}
                  <h3>
                    {"Pink Steel Water Bottle"}
                  </h3>
                  {"\r\n                            "}
                  <p>
                    {"\r\n                                "}
                    <svg xmlns="http://w3.org" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {"\r\n                    "}
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2">

                      </rect>
                      {"\r\n                    "}
                      <path d="M7 11V7a5 5 0 0 1 10 0v4">

                      </path>
                      {"\r\n                  "}
                    </svg>
                    {"\r\n                                "}
                    <i>
                      {"Description Hidden For Security"}
                    </i>
                    {"\r\n                            "}
                  </p>
                  {"\r\n                            "}
                  <div className="item-icons">
                    {"\r\n                                "}
                    <div className="item-location">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F0F4F8">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#3B4E78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="10" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Library Discussion Room 03"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="item-time">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#FEF3C7">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <rect x="3" y="4" width="18" height="16" rx="2" ry="2">

                          </rect>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="2" x2="7" y2="6">

                          </line>
                          {"\r\n                        "}
                          <line x1="17" y1="2" x2="17" y2="6">

                          </line>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="3" y1="9" x2="21" y2="9">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"04 Nov 2026"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n\r\n                                "}
                    <div className="icon-catagory">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="24" height="24" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <rect width="48" height="48" rx="12" fill="#F5F3FF">

                        </rect>
                        {"\r\n\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3">

                          </line>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"Electronics"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n\r\n                            "}
                  <div className="card-footer">
                    {"\r\n                                "}
                    <div className="views">
                      {"\r\n                                    "}
                      <svg xmlns="http://w3.org" viewBox="0 0 48 48" width="30" height="30" fill="none">
                        {"\r\n                      "}
                        {"\r\n                      "}
                        <g stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(12, 12)">
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z">

                          </path>
                          {"\r\n                        "}
                          {"\r\n                        "}
                          <circle cx="12" cy="12" r="3">

                          </circle>
                          {"\r\n                      "}
                        </g>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                    "}
                      <p>
                        {"2"}
                      </p>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                                "}
                    <div className="view-details">
                      {"\r\n                                    "}
                      <p>
                        {"View Details"}
                      </p>
                      {"\r\n                                    "}
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {"\r\n                      "}
                        <path d="M5 12h14">

                        </path>
                        {"\r\n                      "}
                        <path d="m12 5 7 7-7 7">

                        </path>
                        {"\r\n                    "}
                      </svg>
                      {"\r\n                                "}
                    </div>
                    {"\r\n                            "}
                  </div>
                  {"\r\n                        "}
                </div>
                {"\r\n                    "}
              </Reveal>
              {"\r\n                "}
            </div>
            <div className="recent-found-boxes recent-report-cards">
              {recentReports.found.items.map((item, index) => (
                <ItemCard
                  item={toItemViewModel(item, index)}
                  kind="found"
                  key={item.id}
                />
              ))}
            </div>
            {recentReportsLoading.found && (
              <p className="home-reports-status" role="status">
                Loading recent found reports...
              </p>
            )}
            {recentReports.found.error && (
              <div className="home-reports-status" role="alert">
                <p>{recentReports.found.error}</p>
                <button
                  type="button"
                  onClick={retryRecentReports}
                >
                  Try again
                </button>
              </div>
            )}
            {!recentReportsLoading.found &&
              !recentReports.found.error &&
              recentReports.found.items.length === 0 && (
                <p className="home-reports-status" role="status">
                  No approved found reports yet.
                </p>
              )}
            {"\r\n            "}
          </div>
          {"\r\n        "}
        </section>
        {"\r\n        "}
        {"\r\n\r\n    "}
        <section className="FAQ-section">
          {"\r\n        "}
          <div className="FAQ-container">
            {"\r\n            "}
            <Reveal className="FAQ-heading" as="div" revealType="scroll">
              {"\r\n                "}
              <p id="helpcenter">
                {"HELP CENTER"}
              </p>
              {"\r\n                "}
              <h2 id="FAQ-title">
                {"\r\n                    Frequently Asked "}
                <span id="questions">
                  {"Questions"}
                </span>
                {"\r\n                "}
              </h2>
              {"\r\n            "}
            </Reveal>
            {"\r\n            "}
            <div className="FAQ-box-container">
              {"\r\n                "}
              <Reveal className="FAQ-boxes" id="reporting-guidelines" as="div" revealType="cards" revealGroup="faq" revealIndex={0} revealCount={6}>
                {"\r\n                    "}
                <div className="box-heading">
                  {"\r\n                        "}
                  <svg xmlns="http://w3.org" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3">

                    </path>
                    {"\r\n                  "}
                    <path d="M12 17h.01">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                  <h3>
                    {"How do I report a lost item?"}
                  </h3>
                  {"\r\n                    "}
                </div>
                {"\r\n                    "}
                <div className="box-text">
                  {"\r\n                        "}
                  <p>
                    {"\r\n                            Click "}
                    <b>
                      {"Report Lost Item"}
                    </b>
                    {" to open the report form. Submitted reports are reviewed before appearing in public listings.\r\n                        "}
                  </p>
                  {"\r\n                    "}
                </div>
                {"\r\n                "}
              </Reveal>
              {"\r\n                "}
              <Reveal className="FAQ-boxes" id="ai-matching-faq" as="div" revealType="cards" revealGroup="faq" revealIndex={1} revealCount={6}>
                {"\r\n                    "}
                <div className="box-heading">
                  {"\r\n                        "}
                  <svg xmlns="http://w3.org" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3">

                    </path>
                    {"\r\n                  "}
                    <path d="M12 17h.01">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                  <h3>
                    {"How does AI matching work?"}
                  </h3>
                  {"\r\n                    "}
                </div>
                {"\r\n                    "}
                <div className="box-text">
                  {"\r\n                        "}
                  <p>
                    {"\r\n                            Automated matching is not available yet. You can manually search approved reports; match notifications are not sent.\r\n                        "}
                  </p>
                  {"\r\n                    "}
                </div>
                {"\r\n                "}
              </Reveal>
              {"\r\n                "}
              <Reveal className="FAQ-boxes" id="claim-item-faq" as="div" revealType="cards" revealGroup="faq" revealIndex={2} revealCount={6}>
                {"\r\n                    "}
                <div className="box-heading">
                  {"\r\n                        "}
                  <svg xmlns="http://w3.org" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3">

                    </path>
                    {"\r\n                  "}
                    <path d="M12 17h.01">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                  <h3>
                    {"How do I claim a found item?"}
                  </h3>
                  {"\r\n                    "}
                </div>
                {"\r\n                    "}
                <div className="box-text">
                  {"\r\n                        "}
                  <p>
                    {"\r\n                            Open an approved found-item report, sign in, and submit details that help verify ownership. Administrators review claims.\r\n                        "}
                  </p>
                  {"\r\n                    "}
                </div>
                {"\r\n                "}
              </Reveal>
              {"\r\n                "}
              <Reveal className="FAQ-boxes" id="box4" as="div" revealType="cards" revealGroup="faq" revealIndex={3} revealCount={6}>
                {"\r\n                    "}
                <div className="box-heading">
                  {"\r\n                        "}
                  <svg xmlns="http://w3.org" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3">

                    </path>
                    {"\r\n                  "}
                    <path d="M12 17h.01">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                  <h3>
                    {"Is my data secure?"}
                  </h3>
                  {"\r\n                    "}
                </div>
                {"\r\n                    "}
                <div className="box-text">
                  {"\r\n                        "}
                  <p>
                    {"\r\n                            Account authentication protects report submission. Private identifying clues are not shown in public item listings.\r\n                        "}
                  </p>
                  {"\r\n                    "}
                </div>
                {"\r\n                "}
              </Reveal>
              {"\r\n                "}
              <Reveal className="FAQ-boxes" id="box5" as="div" revealType="cards" revealGroup="faq" revealIndex={4} revealCount={6}>
                {"\r\n                    "}
                <div className="box-heading">
                  {"\r\n                        "}
                  <svg xmlns="http://w3.org" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3">

                    </path>
                    {"\r\n                  "}
                    <path d="M12 17h.01">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                  <h3>
                    {"Where do I pick up my item?"}
                  </h3>
                  {"\r\n                    "}
                </div>
                {"\r\n                    "}
                <div className="box-text">
                  {"\r\n                        "}
                  <p>
                    {"\r\n                            After a claim is approved, contact the Lost & Found Office to arrange pickup at the Knowledge center, 1st Floor, SIBAU Main Campus during working hours (Mon-Fri 9:00 AM - 5:00 PM).\r\n                        "}
                  </p>
                  {"\r\n                    "}
                </div>
                {"\r\n                "}
              </Reveal>
              {"\r\n                "}
              <Reveal className="FAQ-boxes" id="box6" as="div" revealType="cards" revealGroup="faq" revealIndex={5} revealCount={6}>
                {"\r\n                    "}
                <div className="box-heading">
                  {"\r\n                        "}
                  <svg xmlns="http://w3.org" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {"\r\n                  "}
                    <circle cx="12" cy="12" r="10">

                    </circle>
                    {"\r\n                  "}
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3">

                    </path>
                    {"\r\n                  "}
                    <path d="M12 17h.01">

                    </path>
                    {"\r\n                "}
                  </svg>
                  {"\r\n                        "}
                  <h3>
                    {"Can I message the finder?"}
                  </h3>
                  {"\r\n                    "}
                </div>
                {"\r\n                    "}
                <div className="box-text">
                  {"\r\n                        "}
                  <p>
                    {"\r\n                            Real-time messaging is not available. Support Notes can save a personal note in this browser, but it does not reach an administrator or finder.\r\n                        "}
                  </p>
                  {"\r\n                    "}
                </div>
                {"\r\n                "}
              </Reveal>
              {"\r\n            "}
            </div>
            {"\r\n        "}
          </div>
          {"\r\n    "}
        </section>
        {"\r\n\r\n    "}
        <section className="dont-see-section">
          {"\r\n        "}
          <Reveal className="dont-see-container" as="div" revealType="scroll">
            {"\r\n            "}
            <div className="dont-see-head">
              {"\r\n                "}
              <svg xmlns="http://w3.org" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#F5B01C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {"\r\n              "}
                {"\r\n              "}
                <path d="M11 3L13.1 8.9L19 11L13.1 13.1L11 19L8.9 13.1L3 11L8.9 8.9L11 3Z">

                </path>
                {"\r\n              "}
                {"\r\n              "}
                <path d="M18.5 3.5V7.5M16.5 5.5H20.5">

                </path>
                {"\r\n              "}
                {"\r\n              "}
                <circle cx="5" cy="18.5" r="2">

                </circle>
                {"\r\n            "}
              </svg>
              {"\r\n\r\n                "}
              <h2>
                {"Don't see your item?"}
              </h2>
              {"\r\n                "}
              <div className="dont-see-description">
                {"\r\n                    "}
                <p>
                  {"\r\n                        Browse approved reports, submit lost or found items for review, or sign in to claim a found item. Automated matching and real-time messaging are not available yet.\r\n                    "}
                </p>
                {"\r\n                "}
              </div>
              {"\r\n            "}
            </div>
            {"\r\n\r\n            "}
            <div className="dont-see-btns">
              {"\r\n                "}
              <button id="report-bottom-btn" type="button" onClick={handleLostReport}>
                {"\r\n              Report Lost Item\r\n              "}
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {"\r\n                "}
                  <path d="M5 12h14">

                  </path>
                  {"\r\n                "}
                  <path d="m12 5 7 7-7 7">

                  </path>
                  {"\r\n              "}
                </svg>
                {"\r\n            "}
              </button>
              {"\r\n                "}
              <Link className="learnmore" to="/about-us">
                {"Learn More"}
              </Link>
              {"\r\n            "}
            </div>
            {"\r\n        "}
          </Reveal>
          {"\r\n    "}
        </section>
        {"\r\n    "}
        {"\r\n    "}
      </div>
  )
}

export default HomePage
