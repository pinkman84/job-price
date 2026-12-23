import { useEffect, useState } from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'
import { messageOf, useAction } from './hooks'
import { getPushState, turnOnPush } from './push'
import { color } from './theme'
import type { PushState } from './types'
import { Button, ErrorText } from './ui'

/** Asks for notifications in our own words first, because the system only lets an app ask once. */
export function PushPrompt() {
  const [state, setState] = useState<PushState>('unavailable')
  const [checkError, setCheckError] = useState<string | null>(null)
  const { busy, error, act } = useAction()

  useEffect(() => {
    const check = () =>
      getPushState().then(
        (s) => {
          setState(s)
          setCheckError(null)
        },
        (e) => setCheckError(`Notifications aren't working: ${messageOf(e)}`),
      )
    void check()
    // They may have just come back from the settings app.
    const listener = AppState.addEventListener('change', (s) => s === 'active' && void check())
    return () => listener.remove()
  }, [])

  if (state === 'on' || state === 'unavailable') return <ErrorText>{checkError}</ErrorText>
  return (
    <View style={local.card}>
      <Text style={local.text}>Find out when someone wants the same thing as you</Text>
      <ErrorText>{error ?? checkError}</ErrorText>
      <Button
        label={state === 'blocked' ? 'Open settings' : 'Turn on notifications'}
        disabled={busy}
        onPress={() => act(async () => setState(await turnOnPush(state)))}
      />
    </View>
  )
}

const local = StyleSheet.create({
  card: { borderRadius: 24, padding: 20, gap: 14, borderWidth: 2, borderColor: color.line },
  text: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: color.ink },
})
