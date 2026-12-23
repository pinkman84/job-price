import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import type { Backend, BackendEvent, Option } from '../types'

const OPTION = 'id, name, tagline, category, emoji, groupId:group_id'

/** Supabase returns errors instead of throwing them; this throws, so callers can use try/catch. */
async function run<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export function createSupabaseBackend(url: string, key: string): Backend {
  const db = createClient(url, key, {
    auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  const listeners = new Set<(event: BackendEvent) => void>()
  const emit = (event: BackendEvent) => listeners.forEach((listener) => listener(event))

  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      db.auth.startAutoRefresh()
      emit({ type: 'change' }) // catch up on anything missed in the background
    } else {
      db.auth.stopAutoRefresh()
    }
  })

  async function myId() {
    const { data } = await db.auth.getSession()
    return data.session?.user.id ?? null
  }

  return {
    async getMe() {
      const id = await myId()
      if (!id) return null
      return run(db.from('profiles').select('id, name').eq('id', id).maybeSingle())
    },

    async signIn(name) {
      if (!(await myId())) {
        const { error } = await db.auth.signInAnonymously()
        if (error) throw new Error(error.message)
      }
      await run(db.rpc('set_name', { new_name: name }))
      return { id: (await myId())!, name: name.trim() }
    },

    async getGroups() {
      const me = await myId()
      const groups = (await run(
        db
          .from('groups')
          .select(
            `id, name, region, code,
             group_members (profiles (id, name)),
             rounds (id, started_by, round_members (user_id), round_options (count))`,
          )
          .eq('rounds.open', true)
          .order('created_at'),
      )) as any[]

      const roundIds = groups.flatMap((g) => g.rounds.map((r: any) => r.id))
      const [matches, swipes] = roundIds.length
        ? await Promise.all([
            run(db.from('matches').select('round_id').in('round_id', roundIds)),
            run(db.from('swipes').select('round_id').in('round_id', roundIds)), // only ever my own
          ])
        : [[], []]
      const countFor = (rows: { round_id: string }[] | null, id: string) =>
        (rows ?? []).filter((row) => row.round_id === id).length

      return groups.map((g) => {
        const members = g.group_members.map((m: any) => m.profiles)
        const round = g.rounds[0]
        const included = round?.round_members.some((m: any) => m.user_id === me)
        return {
          id: g.id,
          name: g.name,
          region: g.region,
          code: g.code,
          members,
          round: round
            ? {
                id: round.id,
                startedBy: members.find((m: any) => m.id === round.started_by)?.name ?? 'Someone',
                matchCount: countFor(matches, round.id),
                myRemaining: included ? round.round_options[0].count - countFor(swipes, round.id) : 0,
              }
            : null,
        }
      })
    },

    createGroup: (name, region) =>
      run(db.rpc('create_group', { group_name: name, group_region: region })),

    joinGroup: (code) => run(db.rpc('join_group', { invite_code: code })),

    async getLocalOptions(groupId) {
      const options = await run(
        db.from('options').select(OPTION).eq('group_id', groupId).eq('active', true).order('name'),
      )
      return options ?? []
    },

    async addLocalOption(groupId, name) {
      await run(db.rpc('add_group_option', { gid: groupId, option_name: name }))
    },

    async removeLocalOption(optionId) {
      await run(db.rpc('remove_group_option', { oid: optionId }))
    },

    async startRound(groupId) {
      await run(db.rpc('start_round', { gid: groupId }))
    },

    async getRound(groupId) {
      const round = (await run(
        db
          .from('rounds')
          .select('id, round_members (profiles (id, name))')
          .eq('group_id', groupId)
          .eq('open', true)
          .maybeSingle(),
      )) as any
      if (!round) return null

      const [cards, swipes, matches, progress, votes] = await Promise.all([
        run(db.from('round_options').select(`options (${OPTION})`).eq('round_id', round.id).order('position')),
        run(db.from('swipes').select('option_id').eq('round_id', round.id)),
        run(db.from('matches').select('option_id').eq('round_id', round.id).order('created_at')),
        run(db.rpc('round_progress', { rid: round.id })),
        run(db.rpc('round_votes', { rid: round.id })),
      ])
      const deck = (cards as any[]).map((c) => c.options as Option)
      const byId = (id: string) => deck.find((o) => o.id === id)!

      return {
        id: round.id,
        members: round.round_members.map(({ profiles }: any) => ({
          ...profiles,
          swiped: (progress as any[]).find((p) => p.user_id === profiles.id)?.swiped ?? 0,
        })),
        deck,
        swiped: (swipes ?? []).map((s) => s.option_id),
        matches: (matches ?? []).map((m) => byId(m.option_id)),
        votes: (votes as any[])
          .map((v) => ({ option: byId(v.option_id), likes: v.likes as number }))
          .sort((a, b) => b.likes - a.likes),
      }
    },

    async swipe(roundId, optionId, liked) {
      const matched = await run(db.rpc('swipe', { rid: roundId, oid: optionId, is_liked: liked }))
      if (matched) emit({ type: 'match', roundId, optionId })
    },

    async getMatch(roundId, optionId) {
      const [round, option] = await Promise.all([
        run(db.from('rounds').select('groups (id, name)').eq('id', roundId).maybeSingle()),
        run(db.from('options').select(OPTION).eq('id', optionId).maybeSingle()),
      ])
      const group = (round as any)?.groups
      return group && option ? { groupId: group.id, groupName: group.name, option } : null
    },

    async savePushToken(token) {
      await run(db.rpc('save_push_token', { device_token: token }))
    },

    subscribe(listener) {
      listeners.add(listener)
      const changed = () => listener({ type: 'change' })
      const channel = db
        .channel(`updates-${Math.random()}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches' }, ({ new: row }) =>
          listener({ type: 'match', roundId: row.round_id, optionId: row.option_id }),
        )
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rounds' }, changed)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_members' }, changed)
        .subscribe((status) => status === 'SUBSCRIBED' && changed())
      return () => {
        listeners.delete(listener)
        db.removeChannel(channel)
      }
    },
  }
}
