import type { FriendsResponse, Me } from './types'

// Our own Vercel functions in api/. Under plain `vite` they don't exist, and
// the dev server answers with index.html, so anything but JSON means signed out.
async function getJson<T>(path: string): Promise<{ status: number; data: T | null }> {
  const res = await fetch(path, { credentials: 'same-origin' })
  const isJson = res.headers.get('content-type')?.includes('application/json')
  return { status: res.status, data: isJson && res.ok ? ((await res.json()) as T) : null }
}

export async function fetchMe(): Promise<Me | null> {
  try {
    return (await getJson<Me>('/api/me')).data
  } catch {
    return null
  }
}

export type SteamFriendsState = FriendsResponse | { status: 'unavailable' }

export async function fetchSteamFriends(): Promise<SteamFriendsState> {
  const { data } = await getJson<FriendsResponse>('/api/friends')
  return data ?? { status: 'unavailable' }
}

export const loginHref = '/api/auth/login'
export const logoutHref = '/api/auth/logout'
