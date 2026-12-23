import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { backend } from '../backend'
import { useAction, useLive } from '../hooks'
import type { Props } from '../navigation'
import { color } from '../theme'
import { Body, Button, ErrorText, Field, Heading, styles } from '../ui'

export function Group({ navigation, route }: Props<'Group'>) {
  const { groupId } = route.params
  const { data, error, reload } = useLive(async () => {
    const [groups, places] = await Promise.all([backend.getGroups(), backend.getLocalOptions(groupId)])
    return { group: groups.find((g) => g.id === groupId), places }
  })
  const [place, setPlace] = useState('')
  const start = useAction()
  const edit = useAction()
  const group = data?.group

  useEffect(() => navigation.setOptions({ title: group?.name ?? '' }), [navigation, group?.name])

  if (!data || !group) {
    return (
      <View style={styles.screen}>
        <ErrorText>{error}</ErrorText>
        {data && <Body>This group isn't available any more.</Body>}
      </View>
    )
  }

  const { round, members } = group
  const alone = members.length < 2
  const startRound = () =>
    start.act(async () => {
      await backend.startRound(groupId)
      navigation.navigate('Swipe', { groupId })
    })
  const addPlace = () =>
    place.trim() &&
    edit.act(async () => {
      await backend.addLocalOption(groupId, place)
      setPlace('')
      await reload()
    })
  // Sharing isn't available everywhere, and closing the share sheet isn't a failure:
  // the code is on screen either way.
  const invite = () =>
    Share.share({ message: `Join "${group.name}" and help pick dinner. Use code ${group.code}` }).catch(() => {})

  return (
    <ScrollView
      style={{ backgroundColor: color.paper }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <ErrorText>{error ?? start.error}</ErrorText>
      {round && round.myRemaining > 0 && (
        <Button label={`Swipe ${round.myRemaining} options`} onPress={() => navigation.navigate('Swipe', { groupId })} />
      )}
      {round && (
        <Button
          kind="secondary"
          label={round.matchCount ? `See matches (${round.matchCount})` : 'See how it’s going'}
          onPress={() => navigation.navigate('Results', { groupId })}
        />
      )}
      <Button
        kind={round || alone ? 'secondary' : 'primary'}
        label={round ? 'Start a new round' : 'What do we fancy?'}
        disabled={alone || start.busy}
        onPress={startRound}
      />
      {round && <Body>A new round replaces the current one for everybody.</Body>}

      <Heading>{alone ? 'Invite someone to begin' : 'Who’s in'}</Heading>
      {!alone && <Body>{members.map((m) => m.name).join(', ')}</Body>}
      <View style={local.invite}>
        <View style={{ flex: 1 }}>
          <Text style={local.codeLabel}>Invite code</Text>
          <Text selectable style={local.code}>{group.code}</Text>
        </View>
        <Button label="Share" onPress={invite} />
      </View>

      <Heading>Your local places</Heading>
      <Body>Add takeaways near you. They join the next round, for this group only.</Body>
      {data.places.map((option) => (
        <View key={option.id} style={styles.row}>
          <Text style={local.place}>{option.name}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${option.name}`}
            style={local.remove}
            onPress={() => edit.act(async () => {
              await backend.removeLocalOption(option.id)
              await reload()
            })}
          >
            <Text style={local.removeText}>Remove</Text>
          </Pressable>
        </View>
      ))}
      <ErrorText>{edit.error}</ErrorText>
      <View style={styles.row}>
        <Field
          accessibilityLabel="Local place name"
          placeholder="Name of the place"
          value={place}
          onChangeText={setPlace}
          onSubmitEditing={addPlace}
          maxLength={60}
          style={{ flex: 1, minWidth: 0 }}
        />
        <Button kind="secondary" label="Add" disabled={edit.busy || !place.trim()} onPress={addPlace} />
      </View>
    </ScrollView>
  )
}

const local = StyleSheet.create({
  invite: { ...styles.row, backgroundColor: color.wash, borderRadius: 20, padding: 16 },
  codeLabel: { fontSize: 14, color: color.muted },
  code: { fontSize: 28, fontWeight: '900', letterSpacing: 3, color: color.ink },
  place: { flex: 1, fontSize: 17, fontWeight: '700', color: color.ink },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  removeText: { fontSize: 15, fontWeight: '700', color: color.brand },
})
