import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { backend, isDemo } from '../backend'
import { useLive } from '../hooks'
import type { Props } from '../navigation'
import { PushPrompt } from '../PushPrompt'
import { color } from '../theme'
import type { GroupSummary } from '../types'
import { Body, Button, ErrorText, styles, Title } from '../ui'

function status({ round, members }: GroupSummary) {
  if (members.length < 2) return 'Waiting for someone to join'
  if (!round) return 'Nothing on tonight'
  const matches = round.matchCount === 1 ? '1 match' : `${round.matchCount} matches`
  if (round.myRemaining) {
    return round.matchCount ? `${matches} so far` : `${round.startedBy} started a round`
  }
  return round.matchCount ? matches : 'Waiting for the others'
}

export function Groups({ navigation }: Props<'Groups'>) {
  const { data: groups, error } = useLive(() => backend.getGroups())

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.paper }}>
      <ScrollView contentContainerStyle={styles.screen}>
        <Title>What do you fancy?</Title>
        {isDemo && <Body>Demo: your friends here are pretend, and nothing is saved.</Body>}
        <ErrorText>{error}</ErrorText>
        {groups?.length === 0 && <Body>Start a group with your partner or your mates to get going.</Body>}
        {!!groups?.length && <PushPrompt />}
        {groups?.map((group) => {
          const live = !!group.round?.myRemaining
          const text = live ? '#FFFFFF' : color.ink
          return (
            <Pressable
              key={group.id}
              accessibilityRole="button"
              onPress={() => navigation.navigate('Group', { groupId: group.id })}
              style={({ pressed }) => [
                local.group,
                { backgroundColor: live ? color.brand : color.wash, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[local.name, { color: text }]}>{group.name}</Text>
              <Text style={[local.detail, { color: text }]} numberOfLines={1}>
                {group.members.map((m) => m.name).join(', ')}
              </Text>
              <View style={{ height: 14 }} />
              <Text style={[local.status, { color: text }]}>{status(group)}</Text>
            </Pressable>
          )
        })}
        <Button
          kind="secondary"
          label="Start or join a group"
          onPress={() => navigation.navigate('NewGroup')}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

const local = StyleSheet.create({
  group: { borderRadius: 24, padding: 20 },
  name: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  detail: { fontSize: 15, marginTop: 2 },
  status: { fontSize: 16, fontWeight: '700' },
})
