import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { backend } from '../backend'
import { useAction } from '../hooks'
import type { Props } from '../navigation'
import { REGIONS } from '../regions'
import { color } from '../theme'
import { Body, Button, ErrorText, Field, Heading, styles } from '../ui'

export function NewGroup({ navigation }: Props<'NewGroup'>) {
  const [name, setName] = useState('')
  const [region, setRegion] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const create = useAction()
  const join = useAction()
  const open = (groupId: string) => navigation.replace('Group', { groupId })

  return (
    <ScrollView
      style={{ backgroundColor: color.paper }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Heading>Start a group</Heading>
      <Field
        accessibilityLabel="Group name"
        placeholder="Us two, Game day..."
        value={name}
        onChangeText={setName}
        maxLength={40}
      />
      <Body>Where are you? This adds regional favourites. Skip it if you're not sure.</Body>
      <View style={local.chips}>
        {REGIONS.map((r) => {
          const selected = r === region
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setRegion(selected ? null : r)}
              style={[local.chip, selected && { backgroundColor: color.ink }]}
            >
              <Text style={[local.chipText, selected && { color: '#FFFFFF' }]}>{r}</Text>
            </Pressable>
          )
        })}
      </View>
      <ErrorText>{create.error}</ErrorText>
      <Button
        label="Create group"
        disabled={create.busy || !name.trim()}
        onPress={() => create.act(async () => open(await backend.createGroup(name, region)))}
      />

      <Heading>Join with a code</Heading>
      <Field
        accessibilityLabel="Invite code"
        placeholder="6-character code"
        value={code}
        onChangeText={setCode}
        maxLength={6}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <ErrorText>{join.error}</ErrorText>
      <Button
        kind="secondary"
        label="Join group"
        disabled={join.busy || code.trim().length < 6}
        onPress={() => join.act(async () => open(await backend.joinGroup(code)))}
      />
    </ScrollView>
  )
}

const local = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: color.wash, justifyContent: 'center' },
  chipText: { fontSize: 15, fontWeight: '700', color: color.ink },
})
