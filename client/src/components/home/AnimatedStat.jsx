import { useEffect, useState } from 'react'

function getInitialDisplayValue(value) {
  const match = value.match(/^([^0-9]*)([\d,]+)(.*)$/)
  if (!match || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return value
  }

  const [, prefix, , suffix] = match
  const startValue = prefix.includes('<') ? 1 : 0
  return `${prefix}${startValue.toLocaleString('en-US')}${suffix}`
}

function AnimatedStat({ start, value }) {
  const [displayValue, setDisplayValue] = useState(() => getInitialDisplayValue(value))

  useEffect(() => {
    if (!start) {
      return undefined
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined
    }

    const match = value.match(/^([^0-9]*)([\d,]+)(.*)$/)
    if (!match) {
      return undefined
    }

    const [, prefix, number, suffix] = match
    const target = Number(number.replace(/,/g, ''))
    const startValue = prefix.includes('<') ? 1 : 0
    const duration = 1400
    let startTime = null
    let animationFrame

    const updateCount = (timestamp) => {
      if (startTime === null) {
        startTime = timestamp
      }

      const progress = Math.min((timestamp - startTime) / duration, 1)
      const easedProgress = 1 - Math.pow(1 - progress, 3)
      const currentValue = Math.round(
        startValue + (target - startValue) * easedProgress,
      )

      setDisplayValue(
        `${prefix}${currentValue.toLocaleString('en-US')}${suffix}`,
      )

      if (progress < 1) {
        animationFrame = window.requestAnimationFrame(updateCount)
      } else {
        setDisplayValue(value)
      }
    }

    animationFrame = window.requestAnimationFrame(updateCount)
    return () => window.cancelAnimationFrame(animationFrame)
  }, [start, value])

  return <h1>{displayValue}</h1>
}

export default AnimatedStat
