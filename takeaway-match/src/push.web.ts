import type { PushState, PushTap } from './types'

// The browser build is only for the demo and testing, so it has no push.
export const getPushState = async (): Promise<PushState> => 'unavailable'
export const turnOnPush = async (state: PushState): Promise<PushState> => state
export function usePushTaps(_onTap: (tap: PushTap) => void, _ready: boolean) {}
