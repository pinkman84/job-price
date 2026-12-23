import catalogue from '../../data/options.json'
import type { Backend, BackendEvent, GroupSummary, Member, Option } from '../types'

// Runs entirely on this device with pretend friends, so the app can be tried without a server.
// Nothing is saved: restarting the app starts again.

type DemoRound = {
  id: string
  memberIds: string[]
  startedBy: string
  deck: Option[]
  likes: Map<string, Set<string>>
  swiped: string[]
  matches: string[]
}
type DemoGroup = Omit<GroupSummary, 'round'> & { round: DemoRound | null }

const FRIENDS: Member[] = ['Sam', 'Priya', 'Callum', 'Jess'].map((name) => ({ id: name, name }))
const FRIEND_LIKES = 0.6

export function createDemoBackend(): Backend {
  const listeners = new Set<(event: BackendEvent) => void>()
  const emit = (event: BackendEvent) => listeners.forEach((listener) => listener(event))
  let me: Member | null = null
  let nextId = 1
  const id = () => `demo-${nextId++}`

  const options: (Option & { region: string | null })[] = catalogue.map((o) => ({
    ...o,
    id: id(),
    groupId: null,
  }))
  const groups: DemoGroup[] = []

  const findGroup = (groupId: string) => groups.find((g) => g.id === groupId)!
  const findRound = (roundId: string) => groups.find((g) => g.round?.id === roundId)

  function addGroup(name: string, region: string | null, members: Member[]) {
    const group: DemoGroup = { id: id(), name, region, code: 'DEMO42', members, round: null }
    groups.push(group)
    return group
  }

  function openRound(group: DemoGroup, startedBy: string) {
    const deck = options
      .filter((o) => (o.groupId ? o.groupId === group.id : !o.region || o.region === group.region))
      .map((option) => ({ option, order: Math.random() }))
      .sort((a, b) => a.order - b.order)
      .map(({ option }) => option)
    group.round = {
      id: id(),
      memberIds: group.members.map((m) => m.id),
      startedBy,
      deck,
      likes: new Map(deck.map((o) => [o.id, new Set<string>()])),
      swiped: [],
      matches: [],
    }
  }

  return {
    getMe: async () => me,

    async signIn(name) {
      me = { id: 'me', name: name.trim() }
      if (!groups.length) {
        addGroup('Us two', null, [me, FRIENDS[0]])
        openRound(addGroup('Game day', 'Scotland', [me, ...FRIENDS.slice(1)]), 'Callum')
      }
      return me
    },

    getGroups: async () =>
      groups.map((g) => ({
        ...g,
        round: g.round && {
          id: g.round.id,
          startedBy: g.members.find((m) => m.id === g.round!.startedBy)!.name,
          matchCount: g.round.matches.length,
          myRemaining: g.round.deck.length - g.round.swiped.length,
        },
      })),

    async createGroup(name, region) {
      const group = addGroup(name.trim(), region, [me!])
      setTimeout(() => {
        group.members = [...group.members, FRIENDS[0]]
        emit({ type: 'change' })
      }, 2500)
      return group.id
    },

    async joinGroup() {
      throw new Error('Joining needs the live version. In this demo, start a group instead.')
    },

    getLocalOptions: async (groupId) => options.filter((o) => o.groupId === groupId),

    async addLocalOption(groupId, name) {
      const clean = name.trim()
      if (options.some((o) => o.groupId === groupId && o.name.toLowerCase() === clean.toLowerCase())) return
      options.push({
        id: id(), name: clean, tagline: 'Your local', category: 'local', emoji: '📍', groupId, region: null,
      })
    },

    async removeLocalOption(optionId) {
      options.splice(options.findIndex((o) => o.id === optionId), 1)
    },

    async startRound(groupId) {
      const group = findGroup(groupId)
      if (group.members.length < 2) throw new Error('Invite someone first')
      openRound(group, 'me')
    },

    async getRound(groupId) {
      const { round, members } = findGroup(groupId)
      if (!round) return null
      const byId = (optionId: string) => round.deck.find((o) => o.id === optionId)!
      return {
        id: round.id,
        deck: round.deck,
        swiped: [...round.swiped],
        matches: round.matches.map(byId),
        members: members
          .filter((m) => round.memberIds.includes(m.id))
          .map((m) => ({ ...m, swiped: round.swiped.length })),
        votes:
          round.swiped.length < round.deck.length
            ? []
            : [...round.likes]
                .map(([optionId, likes]) => ({ option: byId(optionId), likes: likes.size }))
                .filter((v) => v.likes > 0)
                .sort((a, b) => b.likes - a.likes),
      }
    },

    async swipe(roundId, optionId, liked) {
      const round = findRound(roundId)?.round
      if (!round) throw new Error('This round has ended')
      round.swiped.push(optionId)
      const likes = round.likes.get(optionId)!
      if (liked) likes.add('me')
      // Bigger groups agree less often, so nudge friends to keep the demo interesting.
      const friends = round.memberIds.filter((m) => m !== 'me')
      const everyone = Math.random() < FRIEND_LIKES
      friends.forEach((m) => (everyone || Math.random() < 0.3) && likes.add(m))
      if (likes.size < round.memberIds.length) return
      round.matches.push(optionId)
      setTimeout(() => emit({ type: 'match', roundId, optionId }), 700)
    },

    async getMatch(roundId, optionId) {
      const group = findRound(roundId)
      const option = group?.round?.deck.find((o) => o.id === optionId)
      return group && option ? { groupId: group.id, groupName: group.name, option } : null
    },

    savePushToken: async () => {},

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
