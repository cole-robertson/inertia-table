import type { SearchSyntaxKey, SearchSyntaxToken } from "./types"

export interface ParsedSearchSyntax {
  tokens: SearchSyntaxToken[]
  freeText: string
  diagnostics: string[]
}

/**
 * Parses Power Search syntax:
 *   status:active -status:deleted visits:>=100 created:2025-01-01..2025-12-31
 *   name:"Ada Lovelace" is:admin free text
 */
export function parseSearchSyntax(
  input: string,
  allowedKeys: SearchSyntaxKey[] = [],
): ParsedSearchSyntax {
  const keyMap = new Map(allowedKeys.map((k) => [k.key.toLowerCase(), k]))
  const tokens: SearchSyntaxToken[] = []
  const freeParts: string[] = []
  const diagnostics: string[] = []

  // Split preserving quoted segments
  const rawParts: string[] = []
  let current = ""
  let inQuotes = false
  let quoteChar = ""

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!
    if (inQuotes) {
      if (ch === quoteChar) {
        inQuotes = false
        current += ch
      } else {
        current += ch
      }
    } else if (ch === '"' || ch === "'") {
      inQuotes = true
      quoteChar = ch
      current += ch
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        rawParts.push(current)
        current = ""
      }
    } else {
      current += ch
    }
  }
  if (current.length > 0) rawParts.push(current)

  for (const part of rawParts) {
    const match = /^(-?)([a-zA-Z_][a-zA-Z0-9_.-]*):(.*)$/.exec(part)
    if (!match) {
      freeParts.push(stripQuotes(part))
      continue
    }

    const negated = match[1] === "-"
    const key = match[2]!.toLowerCase()
    const rawVal = match[3] ?? ""

    if (!rawVal) {
      const error = `Missing value for "${key}:"`
      diagnostics.push(error)
      tokens.push({ raw: part, key, negated, value: "", valid: false, error })
      continue
    }

    if (allowedKeys.length > 0 && key !== "is" && !keyMap.has(key)) {
      const error = `Unknown search key "${key}"`
      diagnostics.push(error)
      tokens.push({
        raw: part,
        key,
        negated,
        value: stripQuotes(rawVal),
        valid: false,
        error,
      })
      continue
    }

    // Range syntax: a..b
    if (!isQuoted(rawVal) && rawVal.includes("..")) {
      const [start = "", end = ""] = rawVal.split("..", 2)
      tokens.push({
        raw: part,
        key,
        negated,
        operator: "between",
        value: [stripQuotes(start), stripQuotes(end)],
        valid: true,
      })
      continue
    }

    // Comparison operators: >=, <=, >, <
    const cmpMatch = !isQuoted(rawVal) ? /^(>=|<=|>|<)(.+)$/.exec(rawVal) : null
    if (cmpMatch) {
      tokens.push({
        raw: part,
        key,
        negated,
        operator: cmpMatch[1]!,
        value: stripQuotes(cmpMatch[2]!),
        valid: true,
      })
      continue
    }

    // Comma list: status:active,pending
    if (!isQuoted(rawVal) && rawVal.includes(",")) {
      const values = rawVal
        .split(",")
        .map((v) => stripQuotes(v.trim()))
        .filter(Boolean)
      tokens.push({
        raw: part,
        key,
        negated,
        operator: "in",
        value: values,
        valid: true,
      })
      continue
    }

    tokens.push({
      raw: part,
      key,
      negated,
      operator: "equals",
      value: stripQuotes(rawVal),
      valid: true,
    })
  }

  return {
    tokens,
    freeText: freeParts.join(" "),
    diagnostics,
  }
}

function isQuoted(v: string): boolean {
  return (
    (v.startsWith('"') && v.endsWith('"') && v.length >= 2) ||
    (v.startsWith("'") && v.endsWith("'") && v.length >= 2)
  )
}

function stripQuotes(v: string): string {
  return isQuoted(v) ? v.slice(1, -1) : v
}
