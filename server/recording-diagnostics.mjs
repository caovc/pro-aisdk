// A process-local request window isolates the diagnostic route from model traffic.
export function recordingDiagnostics({ now = Date.now, limit = 2, windowMs = 5000 } = {}) {
  let resetAt = 0
  let used = 0
  return (req, res) => {
    if (req.method !== 'GET') { res.writeHead(405, {Allow: 'GET'}); res.end(); return }
    const time = now()
    if (time >= resetAt) { used = 0; resetAt = time + windowMs }
    const accepted = used < limit
    if (accepted) used++
    const seconds = Math.ceil((resetAt - time) / 1000)
    const headers = {
      'Content-Type': 'application/json', 'Cache-Control': 'no-store',
      'RateLimit-Limit': String(limit), 'RateLimit-Remaining': String(limit - used), 'RateLimit-Reset': String(seconds),
    }
    if (!accepted) headers['Retry-After'] = String(seconds)
    res.writeHead(accepted ? 200 : 429, headers)
    res.end(JSON.stringify({ service: 'Recording diagnostics', outcome: accepted ? 'accepted' : 'limited', remaining: limit - used }))
  }
}
