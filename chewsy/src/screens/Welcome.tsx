import { useState } from 'react'
import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { backend } from '../backend'
import { useAction } from '../hooks'
import { color } from '../theme'
import type { Member } from '../types'
import { Body, Button, ErrorText, Field, styles, Title } from '../ui'

export function Welcome({ onDone }: { onDone: (me: Member) => void }) {
  const [name, setName] = useState('')
  const { busy, error, act } = useAction()
  const submit = () => name.trim() && act(async () => onDone(await backend.signIn(name)))

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.paper }}>
      <ScrollView
        contentContainerStyle={[styles.screen, { flexGrow: 1, justifyContent: 'center' }]}
        keyboardShouldPersistTaps="handled"
      >
        <Title>What do you fancy for dinner?</Title>
        <Body>Everyone swipes. When you all like the same thing, dinner is sorted.</Body>
        <Field
          accessibilityLabel="Your name"
          placeholder="Your name"
          value={name}
          onChangeText={setName}
          onSubmitEditing={submit}
          maxLength={40}
          autoComplete="given-name"
          returnKeyType="go"
        />
        <ErrorText>{error}</ErrorText>
        <Button label="Get started" onPress={submit} disabled={busy || !name.trim()} />
      </ScrollView>
    </SafeAreaView>
  )
}
