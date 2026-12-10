import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react"
import { createPortal } from "react-dom"

export interface PopoverProps {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  align?: "start" | "end"
  minWidth?: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}

const VIEWPORT_MARGIN = 8
const OFFSET = 6

export function Popover({
  open,
  onClose,
  anchorRef,
  align = "end",
  minWidth,
  className = "",
  style,
  children,
}: PopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [coords, setCoords] = useState<{
    top: number
    left: number
    ready: boolean
  }>({ top: 0, left: 0, ready: false })
  const [inherited, setInherited] = useState<{
    isDark: boolean
    dir?: string
    density?: string
  }>({ isDark: false })

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev))
      return
    }

    const anchor = anchorRef.current
    if (anchor) {
      const darkAncestor = anchor.closest(".dark, [data-theme='dark']")
      const rootEl = anchor.closest<HTMLElement>(".it-root")
      const dirAncestor = anchor.closest<HTMLElement>("[dir]")
      setInherited({
        isDark: Boolean(darkAncestor),
        dir: dirAncestor?.getAttribute("dir") ?? undefined,
        density: rootEl?.dataset.density,
      })
    }

    const updatePosition = () => {
      const a = anchorRef.current
      const p = panelRef.current
      if (!a || !p) return

      const aRect = a.getBoundingClientRect()
      const pRect = p.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight

      const panelW = Math.min(pRect.width || 224, vw - VIEWPORT_MARGIN * 2)
      const panelH = pRect.height || 0

      let left =
        align === "start" ? aRect.left : aRect.right - panelW
      left = Math.max(
        VIEWPORT_MARGIN,
        Math.min(left, vw - panelW - VIEWPORT_MARGIN),
      )

      let top = aRect.bottom + OFFSET
      if (
        panelH > 0 &&
        top + panelH > vh - VIEWPORT_MARGIN &&
        aRect.top > vh - aRect.bottom
      ) {
        top = Math.max(VIEWPORT_MARGIN, aRect.top - panelH - OFFSET)
      }

      setCoords({ top: Math.round(top), left: Math.round(left), ready: true })
    }

    updatePosition()
    const raf = window.requestAnimationFrame(updatePosition)
    window.addEventListener("resize", updatePosition, { passive: true })
    window.addEventListener("scroll", updatePosition, {
      passive: true,
      capture: true,
    })

    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, { capture: true })
    }
  }, [open, align, anchorRef])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (e: PointerEvent | MouseEvent) => {
      const target = e.target as Node | null
      if (!target) return
      if (anchorRef.current?.contains(target)) return
      if (panelRef.current?.contains(target)) return
      onClose()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onClose, anchorRef])

  if (!open) return null

  const content = (
    <div
      ref={panelRef}
      dir={inherited.dir}
      data-density={inherited.density}
      className={`it-root it-popover it-popover-fixed ${inherited.isDark ? "dark" : ""} ${className}`.trim()}
      style={{
        position: "fixed",
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        right: "auto",
        insetInlineStart: "auto",
        insetInlineEnd: "auto",
        minWidth,
        maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`,
        maxHeight: `calc(100dvh - ${VIEWPORT_MARGIN * 2}px)`,
        overflowY: "auto",
        visibility: coords.ready ? "visible" : "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  )

  if (typeof document === "undefined") return content
  return createPortal(content, document.body)
}
