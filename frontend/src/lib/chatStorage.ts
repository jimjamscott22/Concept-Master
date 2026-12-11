import type { Exchange, ProviderId } from "../api/chat"

export interface SavedChat {
  id: string
  revision: string
  title: string
  provider: ProviderId
  exchanges: Exchange[]
  updatedAt: number
}

const prefix = "concept-master.chat.v1:"
const termPrefix = (slug: string) => `${prefix}${encodeURIComponent(slug)}:`
const recordKey = (slug: string, id: string) => `${termPrefix(slug)}${id}`

function parseRecord(key: string): SavedChat | null {
  const raw = localStorage.getItem(key)
  if (!raw) return null
  try {
    const chat = JSON.parse(raw)
    if (typeof chat?.id !== "string" || !key.endsWith(`:${chat.id}`) || typeof chat.revision !== "string" ||
        typeof chat.title !== "string" || !["local", "gemini"].includes(chat.provider) ||
        !Number.isFinite(chat.updatedAt) || !Array.isArray(chat.exchanges) || !chat.exchanges.length ||
        !chat.exchanges.every((row: Exchange) => typeof row?.user === "string" && typeof row?.assistant === "string")) {
      return null
    }
    return chat
  } catch (error) {
    if (error instanceof SyntaxError) return null
    throw error
  }
}

export function listSavedChats(slug: string): SavedChat[] {
  const records: SavedChat[] = []
  const start = termPrefix(slug)
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)
    if (!key?.startsWith(start)) continue
    const record = parseRecord(key)
    if (record) records.push(record)
  }
  return records.sort((a, b) => b.updatedAt - a.updatedAt)
}

function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), word => word.toString(16).padStart(8, "0")).join("")
}

export class SavedChatConflict extends Error {}

function checkRevision(slug: string, existing: SavedChat) {
  const key = recordKey(slug, existing.id)
  if (parseRecord(key)?.revision !== existing.revision) {
    throw new SavedChatConflict("This saved chat changed in another tab. Reopen it to see the latest copy.")
  }
  return key
}

export function saveChat(slug: string, provider: ProviderId, title: string, exchanges: Exchange[], existing?: SavedChat): SavedChat {
  const id = existing?.id ?? newId()
  const key = existing ? checkRevision(slug, existing) : recordKey(slug, id)
  const record = { id, revision: newId(), title, provider, exchanges, updatedAt: Date.now() }
  localStorage.setItem(key, JSON.stringify(record))
  return record
}

export function deleteSavedChat(slug: string, existing: SavedChat) {
  localStorage.removeItem(checkRevision(slug, existing))
}

export function isSavedChatChange(event: StorageEvent, slug: string) {
  return event.key === null || event.key.startsWith(termPrefix(slug))
}
