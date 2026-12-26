// The particles behind the chat, as behind a lesson: a slow turning field of grains, drawn in one canvas.
// Law: specs/chat/home-chat.t27 (STAR_*). A person who asked for less motion gets the same field standing still.
import { useEffect, useRef } from 'react'
import { STAR_AREA_PX, STAR_BIG_TENTHS, STAR_MAX, STAR_MIN_TENTHS, STAR_TURN_S } from '../lib/homeChat.gen'

const LOOKS = ['rgba(248,248,248,.26)', 'rgba(248,248,248,.42)', 'rgba(248,248,248,.7)']

export function StarField({ back }: { back: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const el = ref.current, g = el?.getContext('2d')
    if (!el || !g) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    // distance from the middle, angle, size, speed: four numbers a grain, sorted into three looks
    let grains: Float32Array = new Float32Array(0), per = 0, reach = 0, raf = 0, last = 0, clock = 0
    const paint = () => {
      const k = el.width / innerWidth, cx = innerWidth / 2, cy = innerHeight / 2, turn = (clock * 2 * Math.PI) / STAR_TURN_S
      g.setTransform(k, 0, 0, k, 0, 0)
      g.clearRect(0, 0, innerWidth, innerHeight)
      LOOKS.forEach((look, n) => {
        g.fillStyle = look
        g.beginPath()
        for (let i = n * per * 4; i < (n + 1) * per * 4; i += 4) {
          const r = grains[i], a = grains[i + 1] + turn * grains[i + 3], x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), s = grains[i + 2]
          if (x < -2 || y < -2 || x > innerWidth + 2 || y > innerHeight + 2) continue
          g.moveTo(x + s, y)
          g.arc(x, y, s, 0, 6.2832)
        }
        g.fill()
      })
    }
    const fit = () => {
      const k = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.round(innerWidth * k); el.height = Math.round(innerHeight * k)
      reach = Math.hypot(innerWidth, innerHeight) / 2
      // the round field is wider than the screen, so the corners stay as dense as the middle
      const seen = Math.min(STAR_MAX, (innerWidth * innerHeight) / STAR_AREA_PX)
      per = Math.ceil((seen * Math.PI * reach * reach) / (innerWidth * innerHeight) / LOOKS.length)
      grains = new Float32Array(per * LOOKS.length * 4)
      for (let i = 0; i < grains.length; i += 4) {
        const far = Math.sqrt(Math.random()), big = Math.random() ** 3
        grains[i] = far * reach
        grains[i + 1] = Math.random() * 6.2832
        grains[i + 2] = (STAR_MIN_TENTHS + (STAR_BIG_TENTHS - STAR_MIN_TENTHS) * big) / 20
        grains[i + 3] = 0.6 + Math.random() * 0.8
      }
      paint()
    }
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (now - last < 32) return // thirty pictures a second are enough for a field this slow
      clock += Math.min(0.1, (now - last) / 1000); last = now
      paint()
    }
    const go = () => { cancelAnimationFrame(raf); if (!calm.matches) raf = requestAnimationFrame(tick) }
    fit(); go()
    addEventListener('resize', fit); calm.addEventListener('change', go)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); calm.removeEventListener('change', go) }
  }, [])
  return <canvas ref={ref} className={back ? 'stars back' : 'stars'} aria-hidden="true" />
}
