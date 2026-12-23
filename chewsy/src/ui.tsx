import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native'
import { color } from './theme'

export function Button({
  label, onPress, kind = 'primary', disabled,
}: {
  label: string
  onPress: () => void
  kind?: 'primary' | 'secondary'
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'secondary' && styles.secondary,
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      <Text style={[styles.buttonText, kind === 'secondary' && { color: color.ink }]}>{label}</Text>
    </Pressable>
  )
}

export function Field(props: TextInputProps & { accessibilityLabel: string }) {
  return <TextInput placeholderTextColor={color.muted} {...props} style={[styles.field, props.style]} />
}

export function Title({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.title}>{children}</Text>
}

export function Heading({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>
}

export function Body({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null
  return <View accessibilityRole="alert"><Text style={styles.error}>{children}</Text></View>
}

export const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontSize: 36, lineHeight: 40, fontWeight: '900', color: color.ink, letterSpacing: -1 },
  heading: { fontSize: 20, fontWeight: '800', color: color.ink, marginTop: 12 },
  body: { fontSize: 16, lineHeight: 23, color: color.muted },
  error: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: '#B3123A' },
  button: {
    minHeight: 54, paddingHorizontal: 22, borderRadius: 16, backgroundColor: color.brand,
    alignItems: 'center', justifyContent: 'center',
  },
  secondary: { backgroundColor: color.wash },
  buttonText: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  field: {
    minHeight: 54, paddingHorizontal: 16, borderRadius: 16, borderWidth: 2, borderColor: color.line,
    fontSize: 17, color: color.ink, backgroundColor: color.paper,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})
