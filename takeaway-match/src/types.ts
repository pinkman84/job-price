export type Option = {
  id: string
  name: string
  tagline: string
  category: string
  emoji: string
  /** Set when this is a local place the group added for itself. */
  groupId: string | null
}

export type Member = { id: string; name: string }

export type GroupSummary = {
  id: string
  name: string
  region: string | null
  code: string
  members: Member[]
  round: {
    id: string
    startedBy: string
    matchCount: number
    /** Cards I still have to swipe. 0 if I've finished, or joined after the round started. */
    myRemaining: number
  } | null
}

export type Round = {
  id: string
  members: (Member & { swiped: number })[]
  deck: Option[]
  /** Option ids I've already swiped. */
  swiped: string[]
  matches: Option[]
  /** Best supported options first. Empty until everyone has finished. */
  votes: { option: Option; likes: number }[]
}

export type Match = { groupId: string; groupName: string; option: Option }

export type BackendEvent =
  | { type: 'match'; roundId: string; optionId: string }
  /** Something in one of my groups changed: reload what's on screen. */
  | { type: 'change' }

/** 'unavailable' means the demo, a browser, or a build without an Expo project. */
export type PushState = 'on' | 'ask' | 'blocked' | 'unavailable'
export type PushTap = { type: 'match' | 'round'; groupId: string }

export interface Backend {
  getMe(): Promise<Member | null>
  signIn(name: string): Promise<Member>
  getGroups(): Promise<GroupSummary[]>
  createGroup(name: string, region: string | null): Promise<string>
  joinGroup(code: string): Promise<string>
  getLocalOptions(groupId: string): Promise<Option[]>
  addLocalOption(groupId: string, name: string): Promise<void>
  removeLocalOption(optionId: string): Promise<void>
  startRound(groupId: string): Promise<void>
  /** The group's open round, or null if there isn't one. */
  getRound(groupId: string): Promise<Round | null>
  swipe(roundId: string, optionId: string, liked: boolean): Promise<void>
  getMatch(roundId: string, optionId: string): Promise<Match | null>
  savePushToken(token: string): Promise<void>
  /** Returns a function that stops listening. */
  subscribe(listener: (event: BackendEvent) => void): () => void
}
