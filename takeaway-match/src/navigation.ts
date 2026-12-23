import type { NativeStackScreenProps } from '@react-navigation/native-stack'

export type Screens = {
  Groups: undefined
  NewGroup: undefined
  Group: { groupId: string }
  Swipe: { groupId: string }
  Results: { groupId: string }
}
export type Props<Name extends keyof Screens> = NativeStackScreenProps<Screens, Name>
