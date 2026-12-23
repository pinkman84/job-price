import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { backend } from '../backend'
import { useLive } from '../hooks'
import type { Props } from '../navigation'
import { cardColors, color } from '../theme'
import type { Option } from '../types'
import { Body, ErrorText, Heading, styles, Title } from '../ui'

export function Results({ route }: Props<'Results'>) {
  const { groupId } = route.params
  const { data: round, error } = useLive(() => backend.getRound(groupId))
  if (!round) return <View style={styles.screen}><ErrorText>{error}</ErrorText></View>

  const { matches, members, deck } = round
  const waiting = members.filter((m) => m.swiped < deck.length)
  const nearMisses = round.votes.filter((v) => v.likes < members.length).slice(0, 3)

  return (
    <ScrollView style={{ backgroundColor: color.paper }} contentContainerStyle={styles.screen}>
      <ErrorText>{error}</ErrorText>
      {matches.length > 0 ? (
        <>
          <Title>You all fancy</Title>
          {matches.map((option) => <Row key={option.id} option={option} />)}
        </>
      ) : (
        <Title>{waiting.length ? 'No match yet' : 'No perfect match'}</Title>
      )}

      {waiting.length > 0 && (
        <>
          <Heading>Still swiping</Heading>
          {waiting.map((m) => (
            <Body key={m.id}>{`${m.name}: ${m.swiped} of ${deck.length}`}</Body>
          ))}
        </>
      )}

      {!waiting.length && !matches.length && nearMisses.length > 0 && (
        <>
          <Heading>Closest you got</Heading>
          {nearMisses.map(({ option, likes }) => (
            <Row key={option.id} option={option} note={`${likes} of ${members.length} said yes`} />
          ))}
        </>
      )}
      {!waiting.length && !matches.length && !nearMisses.length && (
        <Body>Nobody fancied anything. Beans on toast?</Body>
      )}
    </ScrollView>
  )
}

function Row({ option, note = option.tagline }: { option: Option; note?: string }) {
  const { background, text } = cardColors(option.category)
  return (
    <View style={[local.row, { backgroundColor: background }]}>
      <Text style={local.emoji}>{option.emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[local.name, { color: text }]}>{option.name}</Text>
        <Text style={[local.note, { color: text }]}>{note}</Text>
      </View>
    </View>
  )
}

const local = StyleSheet.create({
  row: { ...styles.row, borderRadius: 22, padding: 16 },
  emoji: { fontSize: 40, lineHeight: 50 },
  name: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  note: { fontSize: 15, fontWeight: '600' },
})
