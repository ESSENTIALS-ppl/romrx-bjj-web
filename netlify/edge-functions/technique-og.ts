// Per-technique link preview for /technique/:code (BUG-03, S-14).
// Rewrites <title>, description, og:title, og:description, og:url and the twitter title and description in the HTML that
// crawlers read. Static seed data only (netlify/edge-shared/technique-og-names.ts, generated and tested against the app's catalog).
// 0 Supabase calls, 0 network calls, no env vars, no user data. Fails open: any problem returns the page unchanged.
// Only acts when the build carries the marker <meta name="romrx-bjj-technique-library" content="on"> (flag ON build).
import type { Context } from 'https://edge.netlify.com'
import { NAMES } from '../edge-shared/technique-og-names.ts'
import { shortTitle } from '../edge-shared/og-short.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const short = (n: string) => shortTitle(n)

export default async (request: Request, context: Context) => {
  const response = await context.next()
  try {
    if (request.method !== 'GET' || response.status !== 200) return response
    if (!(response.headers.get('content-type') || '').includes('text/html')) return response
    const url = new URL(request.url)
    const m = /^\/technique\/([A-Za-z0-9_-]{1,12})\/?$/.exec(url.pathname)
    if (!m) return response
    const name = NAMES[m[1].toUpperCase()]
    if (!name) return response
    const html = await response.text()
    if (!html.includes('name="romrx-bjj-technique-library" content="on"')) return new Response(html, response)
    const title = esc(short(name) + ' | ROMRx +BJJ')
    const desc = esc('See ' + name + ' on ROMRx +BJJ, the BJJ technique library built on your ROM.')
    const canonical = esc(url.origin + '/technique/' + m[1].toUpperCase())
    const set = (h: string, re: RegExp, to: string) => h.replace(re, () => to)
    let out = html
    out = set(out, /<title>[^<]*<\/title>/, '<title>' + title + '</title>')
    out = set(out, /<meta name="description" content="[^"]*" \/>/, '<meta name="description" content="' + desc + '" />')
    out = set(out, /<meta property="og:title" content="[^"]*" \/>/, '<meta property="og:title" content="' + title + '" />')
    out = set(out, /<meta property="og:description" content="[^"]*" \/>/, '<meta property="og:description" content="' + desc + '" />')
    out = set(out, /<meta property="og:url" content="[^"]*" \/>/, '<meta property="og:url" content="' + canonical + '" />')
    out = set(out, /<meta name="twitter:title" content="[^"]*" \/>/, '<meta name="twitter:title" content="' + title + '" />')
    out = set(out, /<meta name="twitter:description" content="[^"]*" \/>/, '<meta name="twitter:description" content="' + desc + '" />')
    const headers = new Headers(response.headers)
    headers.delete('content-length')
    return new Response(out, { status: 200, headers })
  } catch {
    return response
  }
}
