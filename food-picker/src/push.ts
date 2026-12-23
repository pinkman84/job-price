import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { useEffect } from 'react'
import { Linking, Platform } from 'react-native'
import { backend, isDemo } from './backend'
import type { PushState, PushTap } from './types'

// Added to app.json by `eas init`. Without it Expo can't issue a push address for this device.
const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId

Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    // With the app open a match already fills the screen, so only new rounds need a banner.
    const show = request.content.data?.type !== 'match'
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false }
  },
})

async function register() {
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId })
  await backend.savePushToken(data)
}

/** Checks the current permission and, if it's already on, makes sure the server knows this device. */
export async function getPushState(): Promise<PushState> {
  if (isDemo || !projectId) return 'unavailable'
  if (Platform.OS === 'android') {
    // Android drops pushes sent to a channel that doesn't exist, and Android 13+ won't show its
    // permission prompt without one. Older versions never prompt, so do this on every check.
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Matches and new rounds',
      importance: Notifications.AndroidImportance.HIGH,
    })
  }
  const permission = await Notifications.getPermissionsAsync()
  if (!permission.granted) return permission.canAskAgain ? 'ask' : 'blocked'
  await register()
  return 'on'
}

export async function turnOnPush(state: PushState): Promise<PushState> {
  if (state === 'blocked') {
    await Linking.openSettings() // the system won't show its prompt twice
    return state
  }
  await Notifications.requestPermissionsAsync()
  return getPushState()
}

/** Calls back when someone taps a notification, including the tap that opened the app. */
export function usePushTaps(onTap: (tap: PushTap) => void, ready: boolean) {
  const response = Notifications.useLastNotificationResponse()
  useEffect(() => {
    if (!ready || !response) return
    const { type, groupId } = response.notification.request.content.data ?? {}
    if ((type === 'match' || type === 'round') && typeof groupId === 'string') onTap({ type, groupId })
    Notifications.clearLastNotificationResponse() // so it isn't followed again next time
  }, [response, ready, onTap])
}
