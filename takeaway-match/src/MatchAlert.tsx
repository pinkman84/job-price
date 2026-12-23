import { useEffect, useRef, useState } from 'react'
import { Modal, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { backend } from './backend'
import { OptionFace } from './SwipeCard'
import { color } from './theme'
import type { Match } from './types'
import { Button } from './ui'

/** Sits above every screen, so a match shows up wherever you are in the app. */
export function MatchAlert({ onSeeMatches }: { onSeeMatches: (groupId: string) => void }) {
  const [queue, setQueue] = useState<Match[]>([])
  const seen = useRef(new Set<string>())

  useEffect(
    () =>
      backend.subscribe(async (event) => {
        if (event.type !== 'match') return
        // The person who completes a match hears about it twice: from their swipe and the live feed.
        const key = `${event.roundId}:${event.optionId}`
        if (seen.current.has(key)) return
        seen.current.add(key)
        try {
          const match = await backend.getMatch(event.roundId, event.optionId)
          if (match) setQueue((q) => [...q, match])
        } catch {
          // Offline just now. The match is still listed on the group's screen.
        }
      }),
    [],
  )

  const match = queue[0]
  if (!match) return null
  const dismiss = () => setQueue((q) => q.slice(1))

  return (
    <Modal visible animationType="slide" onRequestClose={dismiss}>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.brand }}>
        <View style={local.content}>
          <Text accessibilityRole="header" style={local.title}>It’s a match</Text>
          <Text style={local.group}>Everyone in {match.groupName} fancies this</Text>
          <View style={{ flex: 1 }}><OptionFace option={match.option} /></View>
          <Button
            kind="secondary"
            label="See matches"
            onPress={() => {
              setQueue([])
              onSeeMatches(match.groupId)
            }}
          />
          <Button label="Carry on" onPress={dismiss} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

const local = StyleSheet.create({
  content: { flex: 1, padding: 20, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontSize: 52, lineHeight: 56, fontWeight: '900', letterSpacing: -2, color: '#FFFFFF' },
  group: { fontSize: 18, fontWeight: '600', color: '#FFFFFF', marginBottom: 8 },
})
