import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * A pill that slides under the selected item of a tab bar or segmented
 * control, on a spring (the .indicator class). Items are the container's
 * children marked data-indicator-item. Placement writes styles directly, so
 * moving it never re-renders the control.
 *
 * It jumps without animating on first paint and on resize, and springs only
 * when the selection changes.
 */
export function useIndicator(container: RefObject<HTMLElement | null>, index: number) {
  const pill = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = container.current
    const p = pill.current
    if (!el || !p) return
    const items = () => el.querySelectorAll<HTMLElement>('[data-indicator-item]')
    const place = (animate: boolean) => {
      const item = items()[index]
      if (!item) {
        p.style.opacity = '0'
        return
      }
      if (!animate) p.style.transition = 'none'
      p.style.transform = `translateX(${item.offsetLeft}px)`
      p.style.width = `${item.offsetWidth}px`
      p.style.opacity = '1'
      if (!animate) {
        void p.offsetWidth // commit the jump before turning the spring back on
        p.style.transition = ''
      }
    }
    place(p.dataset.placed === 'true')
    p.dataset.placed = 'true'

    // ResizeObserver reports once as soon as it starts observing; skip that one,
    // or it would cancel the spring that just started.
    let initial = true
    const ro = new ResizeObserver(() => {
      if (initial) {
        initial = false
        return
      }
      place(false)
    })
    ro.observe(el)
    for (const item of items()) ro.observe(item)
    return () => ro.disconnect()
  }, [container, index])

  return pill
}
