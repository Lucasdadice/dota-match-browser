import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadPositions, type Positions } from './positions'

const KEY = ['positions', '42']

const segment = (from: number, to: number) => ({
  type: 'segment', from, to, tickRate: 30,
  players: [{ playerId: 0, heroName: 'Axe', positions: Array.from({ length: to - from + 1 }, (_, i) => [from + i, 1, 2]), health: [], stats: [] }],
  buildings: [], laneCreeps: [], camps: [],
})
const start = { type: 'start', matchId: 42, openDotaDuration: 100, startTime: 1 }
const end = { type: 'end', duration: 149, parseMs: 5 }

/** A streamed response the test feeds line by line. */
function stubStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start(c) { controller = c } })
  const fetchMock = vi.fn(async (_url: string) =>
    new Response(body as BodyInit, { headers: { 'Content-Type': 'application/x-ndjson' } }))
  vi.stubGlobal('fetch', fetchMock)
  return {
    fetchMock,
    send: (...msgs: object[]) => { for (const m of msgs) controller.enqueue(new TextEncoder().encode(JSON.stringify(m) + '\n')) },
    close: () => controller.close(),
  }
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
const load = (client: QueryClient) =>
  client.fetchQuery({ queryKey: KEY, queryFn: () => loadPositions(client, 'http://parser', '42') })
const shown = (client: QueryClient) => client.getQueryData<Positions>(KEY)

afterEach(() => vi.unstubAllGlobals())

describe('loadPositions', () => {
  it('publishes each segment while loading', async () => {
    const client = newClient()
    const s = stubStream()
    const loading = load(client)
    s.send(start, segment(0, 29))
    await vi.waitFor(() => expect(shown(client)?.loadedTo).toBe(29))
    expect(client.getQueryState(KEY)).toMatchObject({ status: 'success', fetchStatus: 'fetching' })
    s.send(segment(30, 149))
    await vi.waitFor(() => expect(shown(client)?.loadedTo).toBe(149))
    s.send(end)
    s.close()
    await loading
    expect(s.fetchMock).toHaveBeenCalledWith('http://parser/positions/42?stream=1')
  })

  it('ends complete', async () => {
    const client = newClient()
    const s = stubStream()
    s.send(start, segment(0, 29), segment(30, 149), end)
    s.close()
    await load(client)
    expect(shown(client)).not.toHaveProperty('loadedTo')
    expect(shown(client)?.duration).toBe(149)
    expect(shown(client)?.players[0].positions).toHaveLength(150)
  })

  it('takes a plain JSON answer (a cached match, or an older parser)', async () => {
    const client = newClient()
    const whole = { matchId: 42, duration: 149, tickRate: 30, players: [] }
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(whole)))
    await load(client)
    expect(shown(client)).toEqual(whole)
  })

  it.each([
    ['an error line', [{ type: 'error', error: 'parse_failed', message: 'connection lost' }]],
    ['an early stop', []],
  ])('keeps the loaded part when the stream breaks with %s', async (_name, last) => {
    const client = newClient()
    const s = stubStream()
    s.send(start, segment(0, 29), ...last)
    s.close()
    await expect(load(client)).rejects.toMatchObject({ code: 'parse_failed' })
    expect(client.getQueryState(KEY)?.status).toBe('error')
    expect(shown(client)?.loadedTo).toBe(29)
  })

  it('a retry carries on from the loaded part', async () => {
    const client = newClient()
    const broken = stubStream()
    broken.send(start, segment(0, 29), segment(30, 149))
    broken.close()
    await expect(load(client)).rejects.toThrow()

    const seen: Array<number | undefined> = []
    const off = client.getQueryCache().subscribe(() => seen.push(shown(client)?.loadedTo))
    const s = stubStream()
    s.send(start, segment(0, 29), segment(30, 149), segment(150, 269), { ...end, duration: 269 })
    s.close()
    await load(client)
    off()
    expect(seen.filter((v) => v !== undefined && v < 149)).toEqual([])
    expect(shown(client)?.players[0].positions.map((p) => p[0])).toEqual(Array.from({ length: 270 }, (_, i) => i))
  })

  it('does not replace complete data with partial data', async () => {
    const client = newClient()
    const s = stubStream()
    const loading = load(client)
    const whole: Positions = { matchId: 42, duration: 149, tickRate: 30, players: [] }
    client.setQueryData(KEY, whole) // the cache probe answered meanwhile
    s.send(start, segment(0, 29), segment(30, 149))
    await new Promise((r) => setTimeout(r, 20))
    expect(shown(client)).toEqual(whole)
    s.send(end)
    s.close()
    await loading
    expect(shown(client)?.players).toHaveLength(1)
  })

  it('a 410 is replay_unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 410 })))
    await expect(load(newClient())).rejects.toMatchObject({ code: 'replay_unavailable' })
  })
})
