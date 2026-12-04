// Driving distance and time between two addresses, via the Google Routes API.
//
// The Google key stays server-side (a Supabase secret), and the function
// checks the caller is a signed-in user of the app, so only they can spend
// the free monthly quota. It's only called when the user presses
// "Look up", and the result is saved on the job, so normal use is a handful of
// requests a month.
//
// Uses the Essentials tier only (no live traffic), which has the largest free
// monthly allowance.

import { corsHeaders, json } from '../_shared/cors.ts'
import { requireUser } from '../_shared/auth.ts'

const MAX_ADDRESS_LENGTH = 300

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    return await handle(req)
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Travel lookup failed' }, 500)
  }
})

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  const authError = await requireUser(req)
  if (authError) return authError

  const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY')
  if (!apiKey) {
    return json({ error: 'Travel lookup is not set up yet (GOOGLE_MAPS_API_KEY secret is missing).' }, 500)
  }

  let origin: unknown
  let destination: unknown
  try {
    ;({ origin, destination } = await req.json())
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const valid = (v: unknown): v is string =>
    typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_ADDRESS_LENGTH
  if (!valid(origin) || !valid(destination)) {
    return json({ error: 'Both a home base address and a site address are needed.' }, 400)
  }

  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      // Only Essentials fields, so the request is billed at the cheapest SKU.
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
    },
    body: JSON.stringify({
      origin: { address: origin },
      destination: { address: destination },
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
      regionCode: 'GB',
    }),
  })

  const body = await res.json().catch(() => null)

  if (!res.ok) {
    const message = body?.error?.message ?? `Google Routes API returned ${res.status}`
    return json({ error: message }, 502)
  }

  const route = body?.routes?.[0]
  if (!route) {
    return json({ error: 'No driving route found between those addresses.' }, 404)
  }

  return json({
    distanceMeters: route.distanceMeters ?? 0,
    // Duration comes back as a string like "3412s".
    durationSeconds: Number(String(route.duration ?? '0s').replace(/s$/, '')) || 0,
  })
}
