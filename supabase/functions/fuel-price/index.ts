// Latest UK average pump prices (pence per litre) for petrol and diesel.
//
// Source: DESNZ "Weekly road fuel prices", official statistics published
// every week on GOV.UK. Free, no API key. The CSV's URL changes with every
// release, so it's found through the GOV.UK Content API for the statistics
// page, then the newest row is read.
//
// The result is cached in memory for a few hours per function instance; the
// data only changes once a week.

import { corsHeaders, json } from '../_shared/cors.ts'

const CONTENT_API = 'https://www.gov.uk/api/content/government/statistics/weekly-road-fuel-prices'
const CACHE_MS = 6 * 60 * 60 * 1000

interface FuelPrice {
  week: string
  petrolPpl: number
  dieselPpl: number
}

let cache: { at: number; value: FuelPrice } | null = null

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        quoted = !quoted
      }
    } else if (ch === ',' && !quoted) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

// Accepts dd/mm/yyyy, yyyy-mm-dd, or anything Date can parse (e.g. "2 Apr 2018").
function parseDate(value: string): Date | null {
  const dmy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3])
    return new Date(Date.UTC(year, Number(dmy[2]) - 1, Number(dmy[1])))
  }
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

const toNumber = (v: string | undefined) => {
  const n = Number((v ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : null
}

export function parseFuelCsv(csv: string): FuelPrice {
  const rows = csv
    .split(/\r?\n/)
    .map(parseCsvLine)
    .filter((r) => r.some((c) => c !== ''))

  // Find the header row and the pump-price columns by name, falling back to
  // the published layout (date, petrol, diesel, ...) if no header matches.
  let headerIndex = rows.findIndex(
    (r) => r.some((c) => /ulsp|petrol/i.test(c)) && r.some((c) => /ulsd|diesel/i.test(c)),
  )
  let petrolCol = 1
  let dieselCol = 2
  if (headerIndex >= 0) {
    const header = rows[headerIndex]
    const pick = (fuel: RegExp) => {
      const pump = header.findIndex((c) => fuel.test(c) && /pump|price/i.test(c) && !/duty|vat/i.test(c))
      return pump >= 0 ? pump : header.findIndex((c) => fuel.test(c))
    }
    petrolCol = pick(/ulsp|petrol/i)
    dieselCol = pick(/ulsd|diesel/i)
  } else {
    headerIndex = -1
  }

  let best: { date: Date; row: string[] } | null = null
  let lastValid: string[] | null = null
  for (const row of rows.slice(headerIndex + 1)) {
    if (toNumber(row[petrolCol]) == null || toNumber(row[dieselCol]) == null) continue
    lastValid = row
    const date = parseDate(row[0])
    if (date && (!best || date > best.date)) best = { date, row }
  }

  const row = best?.row ?? lastValid
  if (!row) throw new Error('Could not find fuel prices in the published CSV.')

  return {
    week: best ? best.date.toISOString().slice(0, 10) : row[0],
    petrolPpl: toNumber(row[petrolCol])!,
    dieselPpl: toNumber(row[dieselCol])!,
  }
}

async function findCsvUrl(): Promise<string> {
  const res = await fetch(CONTENT_API)
  if (!res.ok) throw new Error(`GOV.UK Content API returned ${res.status}`)
  const content = await res.json()

  const attachments: { title?: string; url?: string; content_type?: string }[] = content?.details?.attachments ?? []
  const csvs = attachments.filter((a) => a.url && (/csv/i.test(a.content_type ?? '') || /\.csv$/i.test(a.url)))
  // Prefer the long-running "2018 to present" series over one-off files.
  const chosen = csvs.find((a) => /2018/.test(a.title ?? '') || /2018/.test(a.url ?? '')) ?? csvs[0]
  if (chosen?.url) return new URL(chosen.url, 'https://www.gov.uk').toString()

  // Fallback: any CSV asset link anywhere in the page content.
  const match = JSON.stringify(content).match(/https:\/\/assets\.publishing\.service\.gov\.uk\/[^"\\]+?\.csv/i)
  if (match) return match[0]

  throw new Error('No CSV found on the weekly road fuel prices page.')
}

async function latestFuelPrice(): Promise<FuelPrice> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value
  const csvRes = await fetch(await findCsvUrl())
  if (!csvRes.ok) throw new Error(`Fuel price CSV returned ${csvRes.status}`)
  const value = parseFuelCsv(await csvRes.text())
  cache = { at: Date.now(), value }
  return value
}

if (import.meta.main) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    try {
      return json(await latestFuelPrice())
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Fuel price lookup failed' }, 502)
    }
  })
}
