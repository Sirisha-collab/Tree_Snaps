// All requests go to /api, proxied to FastAPI (localhost:8000) by Vite in development.
const BASE = import.meta.env.VITE_API_URL || ''

async function handle(res) {
  if (res.ok) return res
  let message = `Request failed (${res.status})`
  try {
    const body = await res.json()
    if (body?.detail) message = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
  } catch {
    /* ignore */
  }
  if (res.status === 502 || res.status === 504) message = 'Backend is not reachable. Is the FastAPI server running on port 8000?'
  throw new Error(message)
}

export const apiUrl = (path) => `${BASE}${path}`

export async function getHealth() {
  const res = await handle(await fetch(apiUrl('/api/health')))
  return res.json()
}

export async function analyzeTree({ photos, circumference, region, speciesHint, force = false }) {
  const form = new FormData()
  photos.forEach((p) => {
    form.append('files', p.file, p.file.name || 'photo.jpg')
    form.append('labels', p.label)
  })
  if (circumference) form.append('circumference_cm', String(circumference))
  if (region) form.append('region', region)
  if (speciesHint) form.append('species_hint', speciesHint)
  if (force) form.append('force', 'true')
  let res
  try {
    res = await fetch(apiUrl('/api/analyze'), { method: 'POST', body: form })
  } catch {
    throw new Error('Cannot reach the TreeSnap server. Start the backend (port 8000) and try again.')
  }
  return (await handle(res)).json()
}

export async function reanalyze(id, speciesHint) {
  let res
  try {
    res = await fetch(apiUrl(`/api/analysis/${id}/reanalyze`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ species_hint: speciesHint }),
    })
  } catch {
    throw new Error('Cannot reach the TreeSnap server. Start the backend (port 8000) and try again.')
  }
  return (await handle(res)).json()
}

export async function getAnalysis(id) {
  return (await handle(await fetch(apiUrl(`/api/analysis/${id}`)))).json()
}

export async function getHistory() {
  return (await handle(await fetch(apiUrl('/api/history')))).json()
}

export async function deleteHistory(id) {
  await handle(await fetch(apiUrl(`/api/history/${id}`), { method: 'DELETE' }))
}

export async function downloadReport(result) {
  const res = await handle(await fetch(apiUrl(`/api/analysis/${result.id}/report.pdf`)))
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const name = result.identification.common_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  a.href = url
  a.download = `treesnap-${name}-${result.id.slice(0, 6)}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Re-create File objects from a stored analysis so the user can add more photos later. */
export async function photosFromResult(result) {
  return Promise.all(
    result.photos.map(async (p) => {
      const blob = await (await fetch(apiUrl(p.url))).blob()
      const file = new File([blob], `photo-${p.index}.jpg`, { type: 'image/jpeg' })
      return { id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), label: p.label }
    }),
  )
}
