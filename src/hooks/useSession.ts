import { useQuery } from '@tanstack/react-query'
import { api } from '../api/opendota'
import { fetchMe, fetchSteamFriends } from '../api/session'

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
    staleTime: Infinity,
    retry: false,
  })
}

export function useSteamFriends(enabled: boolean) {
  return useQuery({
    queryKey: ['steamFriends'],
    queryFn: fetchSteamFriends,
    enabled,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })
}

export function usePeers(accountId: string) {
  return useQuery({
    queryKey: ['peers', accountId],
    queryFn: () => api.peers(accountId),
    enabled: !!accountId,
    staleTime: 1000 * 60 * 10,
  })
}
