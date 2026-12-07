import { useCallback, useEffect, useState } from 'react'

export const EMAIL_OPERATION_COOLDOWN_SECONDS = 30

export function getCooldownSeconds(cooldownUntil, now = Date.now()) {
  if (typeof cooldownUntil !== 'number' || cooldownUntil <= now) {
    return 0
  }
  return Math.ceil((cooldownUntil - now) / 1000)
}

export default function useEmailCooldown(
  durationSeconds = EMAIL_OPERATION_COOLDOWN_SECONDS,
) {
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [now, setNow] = useState(Date.now)
  const secondsRemaining = getCooldownSeconds(cooldownUntil, now)

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      return undefined
    }

    const timer = setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)
      if (currentTime >= cooldownUntil) {
        clearInterval(timer)
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [cooldownUntil])

  const startCooldown = useCallback(() => {
    const currentTime = Date.now()
    setNow(currentTime)
    setCooldownUntil(currentTime + durationSeconds * 1000)
  }, [durationSeconds])

  return {
    secondsRemaining,
    isCoolingDown: secondsRemaining > 0,
    startCooldown,
  }
}
