import { createNavigationContainerRef, DefaultTheme, NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { backend } from './src/backend'
import { messageOf } from './src/hooks'
import { MatchAlert } from './src/MatchAlert'
import type { Screens } from './src/navigation'
import { usePushTaps } from './src/push'
import { Group } from './src/screens/Group'
import { Groups } from './src/screens/Groups'
import { NewGroup } from './src/screens/NewGroup'
import { Results } from './src/screens/Results'
import { Swipe } from './src/screens/Swipe'
import { Welcome } from './src/screens/Welcome'
import { color } from './src/theme'
import type { Member, PushTap } from './src/types'
import { Button, ErrorText, styles } from './src/ui'

const Stack = createNativeStackNavigator<Screens>()
const navigation = createNavigationContainerRef<Screens>()
const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: color.paper, card: color.paper, text: color.ink, primary: color.brand },
}

function openFromPush({ type, groupId }: PushTap) {
  navigation.navigate(type === 'match' ? 'Results' : 'Swipe', { groupId })
}

export default function App() {
  const [navigationReady, setNavigationReady] = useState(false)
  usePushTaps(openFromPush, navigationReady)
  const [me, setMe] = useState<Member | null>()
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    backend.getMe().then(setMe, (e) => setError(messageOf(e)))
  }, [])
  useEffect(load, [load])

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {me === undefined ? (
        <View style={[styles.screen, { flex: 1, justifyContent: 'center' }]}>
          {error ? (
            <>
              <ErrorText>{error}</ErrorText>
              <Button label="Try again" onPress={load} />
            </>
          ) : (
            <ActivityIndicator color={color.brand} />
          )}
        </View>
      ) : me === null ? (
        <Welcome onDone={setMe} />
      ) : (
        <NavigationContainer ref={navigation} onReady={() => setNavigationReady(true)} theme={theme} documentTitle={{ enabled: false }}>
          <Stack.Navigator screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }}>
            <Stack.Screen name="Groups" component={Groups} options={{ headerShown: false }} />
            <Stack.Screen name="NewGroup" component={NewGroup} options={{ title: '' }} />
            <Stack.Screen name="Group" component={Group} options={{ title: '' }} />
            <Stack.Screen name="Swipe" component={Swipe} options={{ title: 'What do you fancy?' }} />
            <Stack.Screen name="Results" component={Results} options={{ title: '' }} />
          </Stack.Navigator>
          <MatchAlert onSeeMatches={(groupId) => navigation.navigate('Results', { groupId })} />
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  )
}
