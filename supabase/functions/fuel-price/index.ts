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
import { requireUser } from '../_shared/auth.ts'
import { parseFuelCsv, type FuelPrice } from './parse.ts'

const CONTENT_API = 'https://www.gov.uk/api/content/government/statistics/weekly-road-fuel-prices'
const CACHE_MS = 6 * 60 * 60 * 1000

let cache: { at: number; value: FuelPrice } | null = null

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const authError = await requireUser(req)
    if (authError) return authError
    return json(await latestFuelPrice())
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Fuel price lookup failed' }, 502)
  }
})
