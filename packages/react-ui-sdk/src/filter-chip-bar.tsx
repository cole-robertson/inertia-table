import {
  type ChangeDetails,
  type ChangeSource,
  createChange,
  createFocusRecovery,
  createRovingFocus,
  definePrimitive,
} from "@ui-sdk/core"
import { createParts } from "@ui-sdk/react/primitive"
import type * as React from "react"

export type FilterChipChangeReason =
  | "chip-remove"
  | "clear-press"
  | "imperative"

export interface FilterChipBarOptions {
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (
    value: string[],
    details: ChangeDetails<FilterChipChangeReason>,
  ) => void
}

interface FilterChipBarState {
  value: string[]
  focused: string | null
}

const filterChipBar = definePrimitive({
  name: "filter-chip-bar",
  options: {
    value: "list",
    defaultValue: "list",
    onValueChange: "callback",
  },
  state: (options: FilterChipBarOptions): FilterChipBarState => ({
    value: options.value ?? options.defaultValue ?? [],
    focused: null,
  }),
  sync: (options) =>
    options.value === undefined ? {} : { value: options.value },
  controlled: ["value"],
  live: ["focused"],
  api: (context) => {
    const change = createChange(context)
    const roving = createRovingFocus(context, {
      slot: "chip",
      key: "focused",
      orientation: () => "horizontal",
      loop: () => true,
    })
    const recovery = createFocusRecovery({
      fallback: (lost) => {
        const remaining = roving.items().filter((item) => item.key !== lost.key)
        return (
          remaining[0]?.el ??
          context.element("clear") ??
          context.element("root")
        )
      },
    })

    return {
      roving,
      recovery,
      remove: (
        key: string,
        options?: {
          event?: Event
          reason?: FilterChipChangeReason
          source?: ChangeSource
        },
      ) => {
        const current = context.store.get().value
        if (!current.includes(key)) return false
        return change(
          "value",
          current.filter((item) => item !== key),
          {
            reason: options?.reason ?? "chip-remove",
            event: options?.event,
            source: options?.source,
          },
        )
      },
      clearAll: (options?: {
        event?: Event
        reason?: FilterChipChangeReason
        source?: ChangeSource
      }) => {
        const current = context.store.get().value
        if (current.length === 0) return false
        return change("value", [], {
          reason: options?.reason ?? "clear-press",
          event: options?.event,
          source: options?.source,
        })
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      role: "toolbar",
      keys: { none: "chips handle horizontal roving focus" },
      attrs: () => ({ "aria-orientation": "horizontal", tabindex: "-1" }),
    }),
    chip: slot<{ value: string }>({
      props: { value: "string" },
      present: (state, part) => state.value.includes(part.key),
      attrs: (state, part) => ({
        type: "button",
        tabindex: part.api.roving.tabIndex(state, part),
      }),
      press: ({ key, api }, event) => {
        api.remove(key, { event })
      },
      on: {
        keydown: (event, { el, key, api }) => {
          if (event.key === "Backspace" || event.key === "Delete") {
            event.preventDefault()
            api.remove(key, { event })
            return
          }
          if (el) api.roving.keydown(event, el)
        },
      },
      bind: (el, part) => {
        const unbindRoving = part.api.roving.bind(el, part)
        const unbindRecovery = part.api.recovery.bind(el, part)
        return () => {
          unbindRoving()
          unbindRecovery()
        }
      },
    }),
    clear: slot({
      present: (state) => state.value.length > 0,
      attrs: () => ({ type: "button" }),
      bind: (el, part) => part.api.recovery.bind(el, part),
      press: ({ api }, event) => {
        api.clearAll({ event })
      },
    }),
  }),
  agent: {
    actions: ["remove", "clearAll"],
  },
})

const Parts = createParts(filterChipBar, {
  root: "div",
  chip: "button",
  clear: "button",
})

export interface UiSdkFilterChipBarProps
  extends FilterChipBarOptions,
    Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {}

export interface UiSdkFilterChipProps
  extends Omit<React.ComponentProps<"button">, "value"> {
  value: string
}

export type UiSdkFilterChipClearProps = React.ComponentProps<"button">

export function UiSdkFilterChipBar({
  className = "",
  ...props
}: UiSdkFilterChipBarProps) {
  return (
    <Parts.Root
      className={`flex flex-wrap items-center gap-1.5 ${className}`.trim()}
      {...props}
    />
  )
}

export function UiSdkFilterChip({
  className = "",
  children,
  ...props
}: UiSdkFilterChipProps) {
  return (
    <Parts.Chip
      className={`it-chip ${className}`.trim()}
      {...props}
    >
      {children}
    </Parts.Chip>
  )
}

export function UiSdkFilterChipClear({
  className = "",
  children = "Clear all",
  ...props
}: UiSdkFilterChipClearProps) {
  return (
    <Parts.Clear
      className={`it-btn it-btn-ghost it-btn-sm ${className}`.trim()}
      {...props}
    >
      {children}
    </Parts.Clear>
  )
}
