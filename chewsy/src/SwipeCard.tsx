import { type Ref, useImperativeHandle, useRef } from 'react'
import { Animated, PanResponder, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { cardColors, color } from './theme'
import type { Option } from './types'

const SWIPE_DISTANCE = 110
const SWIPE_SPEED = 0.6

export type SwipeCardHandle = { fling: (liked: boolean) => void }

export function OptionFace({ option }: { option: Option }) {
  const { background, text } = cardColors(option.category)
  return (
    <View style={[local.face, { backgroundColor: background }]}>
      <View style={local.picture}>
        <Text style={local.emoji}>{option.emoji}</Text>
      </View>
      <Text style={[local.name, { color: text }]} adjustsFontSizeToFit numberOfLines={3}>{option.name}</Text>
      <Text style={[local.tagline, { color: text }]}>{option.tagline}</Text>
    </View>
  )
}

export function SwipeCard({
  option, onSwipe, ref,
}: {
  option: Option
  onSwipe: (liked: boolean) => void
  ref?: Ref<SwipeCardHandle>
}) {
  const { width } = useWindowDimensions()
  const position = useRef(new Animated.ValueXY()).current
  const gone = useRef(false)

  const fling = (liked: boolean) => {
    if (gone.current) return
    gone.current = true
    Animated.timing(position, {
      toValue: { x: (liked ? 1 : -1) * width * 1.3, y: 40 },
      duration: 220,
      useNativeDriver: false,
    }).start(() => onSwipe(liked))
  }
  // The gesture handlers are created once, so they go through a ref to reach the latest props.
  const flingRef = useRef(fling)
  flingRef.current = fling
  useImperativeHandle(ref, () => ({ fling: (liked) => flingRef.current(liked) }), [])

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6,
      onPanResponderMove: (_, g) => !gone.current && position.setValue({ x: g.dx, y: g.dy * 0.4 }),
      onPanResponderRelease: (_, g) => {
        const flicked = Math.abs(g.vx) > SWIPE_SPEED && Math.sign(g.vx) === Math.sign(g.dx)
        if (Math.abs(g.dx) > SWIPE_DISTANCE || flicked) flingRef.current(g.dx > 0)
        else if (!gone.current) Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start()
      },
      onPanResponderTerminate: () => {
        if (!gone.current) Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start()
      },
    }),
  ).current

  const fade = (from: number, to: number) =>
    position.x.interpolate({ inputRange: [from, to].sort((a, b) => a - b), outputRange: from < to ? [0, 1] : [1, 0], extrapolate: 'clamp' })

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        StyleSheet.absoluteFill,
        local.draggable,
        {
          transform: [
            ...position.getTranslateTransform(),
            { rotate: position.x.interpolate({ inputRange: [-300, 300], outputRange: ['-12deg', '12deg'] }) },
          ],
        },
      ]}
    >
      <OptionFace option={option} />
      <Animated.View style={[local.stamp, { left: 20, backgroundColor: color.yes, opacity: fade(20, 100) }]}>
        <Text style={local.stampText}>Yes please</Text>
      </Animated.View>
      <Animated.View style={[local.stamp, { right: 20, backgroundColor: color.ink, opacity: fade(-20, -100) }]}>
        <Text style={local.stampText}>Not tonight</Text>
      </Animated.View>
    </Animated.View>
  )
}

const local = StyleSheet.create({
  // userSelect/touchAction only matter in a browser, where dragging would select text or scroll.
  draggable: { userSelect: 'none', touchAction: 'none', cursor: 'grab' } as object,
  face: { flex: 1, borderRadius: 32, padding: 26, overflow: 'hidden' },
  picture: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 150, lineHeight: 185 },
  name: { fontSize: 50, lineHeight: 52, fontWeight: '900', letterSpacing: -2 },
  tagline: { fontSize: 19, fontWeight: '600', marginTop: 6 },
  stamp: { position: 'absolute', top: 22, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 },
  stampText: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
})
