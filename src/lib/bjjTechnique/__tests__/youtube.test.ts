import { describe, expect, it } from 'vitest'
import { parseYouTubeUrl, youTubeEmbedUrl } from '../youtube'

const ID = 'TESTTEST123'
describe('parseYouTubeUrl accepts', () => {
  it.each([
    ['https://www.youtube.com/watch?v=' + ID, 'watch'],
    ['https://youtube.com/watch?v=' + ID, 'watch'],
    ['https://m.youtube.com/watch?v=' + ID, 'watch'],
    ['https://www.youtube.com/watch?v=' + ID + '&t=42s', 'watch'],
    ['https://www.youtube.com/watch?feature=share&v=' + ID, 'watch'],
    ['http://www.youtube.com/watch?v=' + ID, 'watch'],
    ['www.youtube.com/watch?v=' + ID, 'watch'],
    ['https://youtu.be/' + ID, 'watch'],
    ['https://youtu.be/' + ID + '?si=abc', 'watch'],
    ['youtu.be/' + ID, 'watch'],
    ['https://www.youtube.com/shorts/' + ID, 'short'],
    ['https://youtube.com/shorts/' + ID + '?feature=share', 'short'],
    ['https://m.youtube.com/shorts/' + ID, 'short'],
    ['  https://YOUTU.BE/' + ID + '  ', 'watch'],
  ])('%s', (input, kind) => {
    const r = parseYouTubeUrl(input)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.videoId).toBe(ID)
    expect(r.kind).toBe(kind)
    expect(r.canonicalUrl.startsWith('https://www.youtube.com/')).toBe(true)
    expect(r.embedUrl).toBe('https://www.youtube-nocookie.com/embed/' + ID + '?autoplay=1&rel=0')
  })
})

describe('parseYouTubeUrl rejects', () => {
  it.each([
    ['https://youtube.com.evil.example/watch?v=' + ID, 'not_youtube'],
    ['https://evilyoutube.com/watch?v=' + ID, 'not_youtube'],
    ['https://www.youtube.co/watch?v=' + ID, 'not_youtube'],
    ['https://youtu.be.example.com/' + ID, 'not_youtube'],
    ['https://notyoutu.be/' + ID, 'not_youtube'],
    ['https://music.youtube.com/watch?v=' + ID, 'not_youtube'],
    ['https://www.youtube-nocookie.com/embed/' + ID, 'not_youtube'],
    ['https://vimeo.com/123456', 'not_youtube'],
    ['https://www.instagram.com/reel/abc', 'not_youtube'],
    ['https://user@www.youtube.com/watch?v=' + ID, 'not_youtube'],
    ['https://www.youtube.com:8443/watch?v=' + ID, 'not_youtube'],
    ['https://www.youtube.com/watch?v=short', 'invalid'],
    ['https://www.youtube.com/watch?v=' + ID + 'X', 'invalid'],
    ['https://www.youtube.com/watch', 'invalid'],
    ['https://www.youtube.com/embed/' + ID, 'invalid'],
    ['https://www.youtube.com/channel/abc', 'invalid'],
    ['https://www.youtube.com/playlist?list=PL123', 'invalid'],
    ['https://youtu.be/', 'invalid'],
    ['https://youtu.be/' + ID + '/extra', 'invalid'],
    ['javascript:alert(1)', 'invalid'],
    ['ftp://youtube.com/watch?v=' + ID, 'invalid'],
    ['', 'invalid'],
    ['not a url at all', 'invalid'],
  ])('%s', (input, reason) => {
    const r = parseYouTubeUrl(input)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe(reason)
  })
  it('embed refuses a bad id', () => {
    expect(() => youTubeEmbedUrl('bad"id')).toThrow()
  })
})
