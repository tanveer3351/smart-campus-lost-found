import { useEffect, useRef, useState } from 'react'

function getCardRevealStyle(group, index, count) {
  if (group === 'feature') {
    return {
      '--home-reveal-x': index % 2 === 0 ? '-1.5rem' : '1.5rem',
      '--home-reveal-y': '0px',
      '--home-reveal-scale': '0.96',
      '--home-reveal-delay': `${index * 80}ms`,
    }
  }

  if (group === 'lost') {
    return {
      '--home-reveal-x': '0px',
      '--home-reveal-y': '1.1rem',
      '--home-reveal-scale': '0.86',
      '--home-reveal-delay': `${Math.abs(index - (count - 1) / 2) * 120}ms`,
    }
  }

  if (group === 'found') {
    return {
      '--home-reveal-x':
        index === 0 ? '-1.5rem' : index === 2 ? '1.5rem' : '0px',
      '--home-reveal-y': index === 1 ? '1.25rem' : '0px',
      '--home-reveal-scale': '0.95',
      '--home-reveal-delay': `${index * 90}ms`,
    }
  }

  return {
    '--home-reveal-x':
      index % 3 === 0 ? '-0.75rem' : index % 3 === 2 ? '0.75rem' : '0px',
    '--home-reveal-y': '1.1rem',
    '--home-reveal-scale': '0.94',
    '--home-reveal-delay': `${(index % 3) * 60 + Math.floor(index / 3) * 40}ms`,
  }
}

function Reveal({
  as = 'div',
  children,
  className = '',
  onVisible,
  revealCount = 1,
  revealGroup,
  revealIndex = 0,
  revealType = 'scroll',
  style,
  ...props
}) {
  const elementRef = useRef(null)
  const [motionSettings] = useState(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    return {
      canObserve: typeof IntersectionObserver === 'function',
      reducedMotion,
    }
  })
  const shouldAnimate =
    motionSettings.canObserve && !motionSettings.reducedMotion
  const shouldObserve =
    motionSettings.canObserve &&
    (revealType === 'stats' || !motionSettings.reducedMotion)
  const [isVisible, setIsVisible] = useState(!shouldObserve)

  useEffect(() => {
    if (!shouldObserve) {
      if (onVisible) {
        onVisible()
      }

      return undefined
    }

    if (!elementRef.current) {
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true)
          if (onVisible) {
            onVisible()
          }
          observer.disconnect()
        }
      },
      {
        threshold: revealType === 'stats' ? 0.25 : revealType === 'cards' ? 0.15 : 0.12,
        rootMargin: revealType === 'cards' ? '0px 0px -32px 0px' : '0px',
      },
    )

    observer.observe(elementRef.current)
    return () => observer.disconnect()
  }, [onVisible, revealType, shouldObserve])

  const classes = [
    className,
    shouldAnimate && revealType === 'scroll' ? 'scroll-reveal' : '',
    shouldAnimate && revealType === 'cards' ? 'home-card-reveal' : '',
    isVisible ? 'is-visible' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const revealStyle =
    shouldAnimate && revealType === 'cards'
      ? getCardRevealStyle(revealGroup, revealIndex, revealCount)
      : {}

  const Element = as

  return (
    <Element
      {...props}
      className={classes}
      ref={elementRef}
      style={{ ...style, ...revealStyle }}
    >
      {children}
    </Element>
  )
}

export default Reveal
