import { useCallback, useEffect, useRef, type RefObject } from 'react'

type Box = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
const isBox = (el: unknown): el is Box =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement
const valueOf = (el: Box) =>
  el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? String(el.checked) : el.value

/**
 * Says whether the person typed or picked something inside `ref` that is still there: every box they changed is
 * compared with what it held when they came to it. A box that was put back, saved or removed doesn't count.
 */
export function useUnsaved(ref: RefObject<HTMLElement | null>) {
  const before = useRef(new Map<Box, string>())
  const changed = useRef(new Set<Box>())

  useEffect(() => {
    const root = ref.current
    if (!root) return
    const remember = (el: unknown) => {
      if (isBox(el) && !changed.current.has(el)) before.current.set(el, valueOf(el))
    }
    const onFocus = (e: FocusEvent) => remember(e.target)
    const onInput = (e: Event) => {
      if (isBox(e.target)) changed.current.add(e.target)
    }
    remember(document.activeElement)
    root.addEventListener('focusin', onFocus)
    root.addEventListener('input', onInput)
    return () => {
      root.removeEventListener('focusin', onFocus)
      root.removeEventListener('input', onInput)
    }
  }, [ref])

  return useCallback(
    () => [...changed.current].some((el) => el.isConnected && valueOf(el) !== before.current.get(el)),
    [],
  )
}
