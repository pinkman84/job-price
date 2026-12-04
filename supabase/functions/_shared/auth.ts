import { json } from './cors.ts'

// Checks the request comes from a signed-in user of this app by asking
// Supabase Auth about the bearer token. Done here rather than with the
// gateway's verify_jwt setting, which doesn't work with Supabase's newer API
// keys / JWT signing keys and rejects requests without CORS headers (the
// browser then reports a CORS error). Deploy these functions with
// --no-verify-jwt.
//
// Returns an error Response to send back, or null if the user is signed in.
export async function requireUser(req: Request): Promise<Response | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Not signed in.' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const apiKey = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? ''
  if (!supabaseUrl) return json({ error: 'SUPABASE_URL is not available to the function.' }, 500)

  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: apiKey },
  })
  if (!res.ok) return json({ error: 'Not signed in.' }, 401)
  return null
}
