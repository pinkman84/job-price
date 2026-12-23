import { useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { backend } from '../backend'
import { messageOf, useLive } from '../hooks'
import type { Props } from '../navigation'
import { OptionFace, SwipeCard, type SwipeCardHandle } from '../SwipeCard'
import { color } from '../theme'
import type { Option } from '../types'
import { Body, Button, ErrorText, styles, Title } from '../ui'

export function Swipe({ navigation, route }: Props<'Swipe'>) {
  const { groupId } = route.params
  const { data: round, error, reload } = useLive(() => backend.getRound(groupId))
  // Swipes made here, so the next card shows at once instead of waiting for the server.
  const [done, setDone] = useState<string[]>([])
  const [swipeError, setSwipeError] = useState<string | null>(null)
  const card = useRef<SwipeCardHandle>(null)

  if (round === undefined) return <View style={styles.screen}><ErrorText>{error}</ErrorText></View>

  const key = (option: Option) => `${round?.id}:${option.id}`
  const remaining = round?.deck.filter((o) => !round.swiped.includes(o.id) && !done.includes(key(o))) ?? []
  const [current, next] = remaining

  if (!round || !current) {
    return (
      <View style={styles.screen}>
        <Title>That’s everything</Title>
        <Body>We’ll let you know if there’s a match while the others finish swiping.</Body>
        <Button label="See results" onPress={() => navigation.replace('Results', { groupId })} />
      </View>
    )
  }

  const swipe = async (liked: boolean) => {
    const id = key(current)
    setDone((d) => [...d, id])
    try {
      await backend.swipe(round.id, current.id, liked)
      setSwipeError(null)
    } catch (e) {
      setDone((d) => d.filter((x) => x !== id)) // didn't save, so bring the card back
      setSwipeError(messageOf(e))
      void reload()
    }
  }

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: color.paper }}>
      <View style={[styles.screen, { flex: 1 }]}>
        <Text style={local.count}>{remaining.length} to go</Text>
        <ErrorText>{swipeError}</ErrorText>
        <View style={{ flex: 1 }}>
          {next && <View style={[StyleSheet.absoluteFill, { transform: [{ scale: 0.95 }] }]}><OptionFace option={next} /></View>}
          <SwipeCard key={key(current)} ref={card} option={current} onSwipe={swipe} />
        </View>
        <View style={local.buttons}>
          <Choice label="Not tonight" background={color.wash} text={color.ink} onPress={() => card.current?.fling(false)} />
          <Choice label="Yes please" background={color.yes} text="#FFFFFF" onPress={() => card.current?.fling(true)} />
        </View>
      </View>
    </SafeAreaView>
  )
}

function Choice({ label, background, text, onPress }: {
  label: string; background: string; text: string; onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [local.choice, { backgroundColor: background, opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={{ color: text, fontSize: 18, fontWeight: '900' }}>{label}</Text>
    </Pressable>
  )
}

const local = StyleSheet.create({
  count: { fontSize: 15, fontWeight: '700', color: color.muted, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12 },
  choice: { flex: 1, minHeight: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
})
