import { memo, useEffect, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import { ChatRequestError, QUESTION_LIMIT, streamChat } from "../api/chat"
import type { ChatProvider, Exchange, ProviderId } from "../api/chat"
import { deleteSavedChat, isSavedChatChange, listSavedChats, saveChat, SavedChatConflict } from "../lib/chatStorage"
import type { SavedChat } from "../lib/chatStorage"
import type { TermDetail } from "../types"

interface Turn extends Exchange {
  includeCode: boolean
  status: "streaming" | "complete" | "interrupted" | "failed"
  error?: string
}

interface Conversation {
  turns: Turn[]
  draft: string
  includeCode: boolean
  saved?: SavedChat
}

interface Selection {
  provider: ProviderId | ""
  chat: Conversation
}

interface ActiveRequest {
  provider: ProviderId
  controller: AbortController
  previous: Turn[]
  chat: Conversation
  turn: Turn
}

interface PendingQuestion {
  question: string
  includeCode: boolean
  retry: boolean
}

const blank = (): Conversation => ({ turns: [], draft: "", includeCode: false })
const selections = new Map<string, ProviderId>()
const conversations = new Map<string, Conversation>()
const encoder = new TextEncoder()
let geminiConfirmed = false

const providerLabel: Record<ProviderId, string> = { local: "Local", gemini: "Google Gemini" }
const control = "chat-control rounded-md border border-line bg-bg px-2.5 py-1.5 text-fg2 hover:border-accent hover:text-fg disabled:opacity-55 disabled:hover:border-line"

function sessionKey(slug: string, provider: ProviderId) {
  return `${slug}:${provider}`
}

function getSelection(slug: string, providers: ChatProvider[]): Selection {
  const last = selections.get(slug)
  const provider = last && providers.some(item => item.id === last && item.configured)
    ? last : providers.some(item => item.id === "local" && item.configured) ? "local" : ""
  return { provider, chat: provider ? conversations.get(sessionKey(slug, provider)) ?? blank() : blank() }
}

function completed(turns: Turn[]): Exchange[] {
  return turns.filter(turn => turn.status === "complete").map(({ user, assistant }) => ({ user, assistant }))
}

function snapshot(request: ActiveRequest): Conversation {
  return { ...request.chat, turns: [...request.previous, { ...request.turn }] }
}

const Answer = memo(function Answer({ text }: { text: string }) {
  return (
    <div className="chat-answer">
      <ReactMarkdown skipHtml disallowedElements={["img", "a"]} unwrapDisallowed>{text}</ReactMarkdown>
    </div>
  )
})

interface TermChatProps {
  term: TermDetail
  providers: ChatProvider[]
  codeTab: boolean
  panelId: string
  onClose: () => void
  onStaleTerm: () => void
}

export function TermChat({ term, providers, codeTab, panelId, onClose, onStaleTerm }: TermChatProps) {
  const slug = term.slug
  // A rename changes the slug. The glossary row's identity stays the same.
  const libraryKey = `${term.id}:${term.created_at}`
  const [selection, setSelection] = useState(() => getSelection(slug, providers))
  const { provider, chat } = selection
  const [savedChats, setSavedChats] = useState<SavedChat[]>([])
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [renaming, setRenaming] = useState<{ record: SavedChat; title: string } | null>(null)
  const [storageMessage, setStorageMessage] = useState("")
  const [status, setStatus] = useState("")
  const [pending, setPending] = useState<PendingQuestion | null>(null)
  const active = useRef<ActiveRequest | null>(null)
  const providerControl = useRef<HTMLSelectElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  const closeControl = useRef<HTMLButtonElement>(null)
  const cancelConsent = useRef<HTMLButtonElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)

  const hasProviders = providers.some(item => item.configured)
  const configured = providers.some(item => item.id === provider && item.configured)
  const lastTurn = chat.turns.at(-1)
  const generating = lastTurn?.status === "streaming"
  const completeCount = chat.turns.filter(turn => turn.status === "complete").length
  const dirty = completeCount > (chat.saved?.exchanges.length ?? 0)
  const tooLong = encoder.encode(chat.draft.trim()).length > QUESTION_LIMIT

  useEffect(() => {
    const refresh = () => {
      try {
        setSavedChats(listSavedChats(libraryKey))
      } catch {
        setStorageMessage("Saved chats are unavailable. Check this browser’s site storage settings.")
      }
    }
    refresh()
    const onStorage = (event: StorageEvent) => { if (isSavedChatChange(event, libraryKey)) refresh() }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [libraryKey])

  useEffect(() => {
    const input = composer.current?.disabled ? null : composer.current
    const target = input ?? providerControl.current ?? closeControl.current
    target?.focus()
  }, [])

  useEffect(() => {
    if (pending) cancelConsent.current?.focus()
  }, [pending])

  useEffect(() => {
    const node = transcript.current
    if (node && followLatest.current) node.scrollTop = node.scrollHeight
  }, [chat.turns])

  useEffect(() => () => {
    const request = active.current
    if (!request) return
    active.current = null
    request.controller.abort()
    request.turn.status = "interrupted"
    conversations.set(sessionKey(slug, request.provider), snapshot(request))
  }, [slug])

  function select(id: Selection["provider"], next: Conversation) {
    if (id) {
      selections.set(slug, id)
      conversations.set(sessionKey(slug, id), next)
    } else {
      selections.delete(slug)
    }
    setSelection({ provider: id, chat: next })
  }

  function stop() {
    const request = active.current
    if (!request) return
    active.current = null
    request.controller.abort()
    request.turn.status = "interrupted"
    select(request.provider, snapshot(request))
    setStatus("Reply stopped.")
  }

  function close() {
    stop()
    onClose()
  }

  function switchProvider(id: Selection["provider"]) {
    stop()
    setPending(null)
    setStatus("")
    followLatest.current = true
    select(id, id ? conversations.get(sessionKey(slug, id)) ?? blank() : blank())
  }

  async function send(submission: PendingQuestion, confirmed: boolean) {
    if (!provider || !configured || active.current) return
    const previous = submission.retry ? chat.turns.slice(0, -1) : chat.turns
    const turn: Turn = { user: submission.question, assistant: "", includeCode: submission.includeCode, status: "streaming" }
    const request: ActiveRequest = {
      provider, controller: new AbortController(), previous, turn,
      chat: { ...chat, draft: submission.retry ? chat.draft : "" },
    }
    active.current = request
    followLatest.current = true
    select(provider, snapshot(request))
    setStatus("Generating a reply…")
    // Send completed exchanges from this conversation only.
    try {
      await streamChat({
        term_slug: slug,
        provider,
        question: submission.question,
        include_code: submission.includeCode,
        history: completed(previous).slice(-4),
        gemini_confirmed: provider === "gemini" && confirmed,
      }, request.controller.signal, text => {
        if (active.current !== request) return
        turn.assistant += text
        select(provider, snapshot(request))
      })
      if (active.current !== request) return
      active.current = null
      turn.status = "complete"
      select(provider, snapshot(request))
      setStatus("Reply complete.")
    } catch (error) {
      if (active.current !== request) return
      active.current = null
      turn.status = "failed"
      turn.error = error instanceof ChatRequestError ? error.message : "Chat disconnected. Try again."
      select(provider, snapshot(request))
      setStatus(`Reply failed. ${turn.error}`)
      if (error instanceof ChatRequestError && error.status === 404) onStaleTerm()
    }
  }

  function submit(submission: PendingQuestion) {
    if (!configured || active.current || !submission.question || encoder.encode(submission.question).length > QUESTION_LIMIT) return
    if (provider === "gemini" && !geminiConfirmed) {
      setPending(submission)
      return
    }
    void send(submission, geminiConfirmed)
  }

  function chooseStarter(question: string, includeCode = false) {
    select(provider, { ...chat, draft: question, includeCode })
    composer.current?.focus()
  }

  function storageFailed(error: unknown) {
    if (error instanceof SavedChatConflict) {
      setStorageMessage(error.message)
      setSavedChats(listSavedChats(libraryKey))
      return
    }
    setStorageMessage("Could not update browser storage. Check its availability or free space and try again.")
  }

  function persist() {
    if (!provider || !dirty || generating) return
    const exchanges = completed(chat.turns)
    const title = chat.saved?.title ?? exchanges[0].user.replace(/\s+/g, " ").slice(0, 80)
    try {
      const saved = saveChat(libraryKey, provider, title, exchanges, chat.saved)
      select(provider, { ...chat, saved })
      setSavedChats(listSavedChats(libraryKey))
      setStorageMessage("Chat saved in this browser.")
    } catch (error) {
      storageFailed(error)
    }
  }

  function openSaved(record: SavedChat) {
    const key = sessionKey(slug, record.provider)
    const current = conversations.get(key)
    if (current?.saved?.revision !== record.revision && current &&
        (current.draft.trim() || current.turns.length > (current.saved?.exchanges.length ?? 0)) &&
        !window.confirm("Open this saved chat and replace the unsaved work for this provider?")) return
    stop()
    const latest = conversations.get(key)
    setPending(null)
    setStatus("")
    setStorageMessage("")
    followLatest.current = true
    select(record.provider, latest?.saved?.revision === record.revision ? latest : {
      ...blank(), saved: record,
      turns: record.exchanges.map(exchange => ({ ...exchange, status: "complete", includeCode: false })),
    })
    setLibraryOpen(false)
    requestAnimationFrame(() => {
      if (composer.current?.disabled) providerControl.current?.focus()
      else composer.current?.focus()
    })
  }

  function updateTitle() {
    const title = renaming?.title.trim()
    if (!renaming || !title) return
    try {
      const { record } = renaming
      const saved = saveChat(libraryKey, record.provider, title, record.exchanges, record)
      const working = conversations.get(sessionKey(slug, record.provider))
      if (working?.saved?.revision === record.revision) {
        if (provider === record.provider) select(provider, { ...working, saved })
        else conversations.set(sessionKey(slug, record.provider), { ...working, saved })
      }
      setRenaming(null)
      setSavedChats(listSavedChats(libraryKey))
      setStorageMessage("Chat renamed.")
    } catch (error) {
      storageFailed(error)
    }
  }

  function removeSaved(record: SavedChat) {
    if (!window.confirm(`Delete saved chat “${record.title}” from this browser?`)) return
    try {
      deleteSavedChat(libraryKey, record)
      const working = conversations.get(sessionKey(slug, record.provider))
      if (working?.saved?.id === record.id) {
        if (provider === record.provider) select(provider, blank())
        else conversations.delete(sessionKey(slug, record.provider))
      }
      setSavedChats(listSavedChats(libraryKey))
      setStorageMessage("Saved chat deleted.")
    } catch (error) {
      storageFailed(error)
    }
  }

  const retryable = lastTurn?.status === "failed" || lastTurn?.status === "interrupted"
  const hasCode = Boolean(term.example_code)
  const dns = slug === "dns-record"
  return (
    <section
      id={panelId} data-term-chat aria-labelledby={`${panelId}-title`}
      className="term-chat-panel min-w-0 self-start bg-bg2 p-4 text-left font-mono text-[12px] text-fg"
      onKeyDown={event => {
        if (event.key !== "Escape") return
        event.preventDefault()
        event.stopPropagation()
        close()
      }}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 id={`${panelId}-title`} className="text-[15px] font-semibold leading-snug">Ask about {term.name}</h2>
        <button ref={closeControl} type="button" className={control} onClick={close}>Close</button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {hasProviders && <label className="flex items-center gap-2 text-fg2">
          Provider
          <select ref={providerControl} className={control} value={provider} onChange={event => switchProvider(event.target.value as Selection["provider"])}>
            <option value="">Choose provider</option>
            {providers.filter(item => item.configured || item.id === provider).map(item => (
              <option key={item.id} value={item.id} disabled={!item.configured}>{item.name}{!item.configured && " (unavailable)"}</option>
            ))}
          </select>
        </label>}
        <button type="button" className={control} disabled={!provider} onClick={() => {
          stop()
          setPending(null)
          select(provider, blank())
          setStatus("New chat started.")
          setStorageMessage("")
          composer.current?.focus()
        }}>New chat</button>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={control} aria-expanded={libraryOpen} aria-controls={`${panelId}-saved`} onClick={() => {
          setLibraryOpen(!libraryOpen)
          setRenaming(null)
        }}>Saved chats ({savedChats.length})</button>
        {completeCount > 0 && <button type="button" className={control} disabled={!dirty || Boolean(generating)} onClick={persist}>
          {chat.saved ? "Save changes" : "Save chat"}
        </button>}
      </div>
      {storageMessage && <p role="status" className="mt-2 text-fg2">{storageMessage}</p>}
      {libraryOpen && <div id={`${panelId}-saved`} className="mt-2 max-h-64 overflow-auto rounded-md border border-line px-2.5">
        {savedChats.length === 0 && <p className="py-2 text-fg2">Saved chats for this term appear here.</p>}
        <ul className="divide-y divide-line">
          {savedChats.map(record => <li key={record.id} className="py-2.5">
            {renaming?.record.id === record.id ? <form className="flex flex-wrap gap-1" onSubmit={event => { event.preventDefault(); updateTitle() }}>
              <input autoFocus aria-label="Chat title" maxLength={80} className={`${control} w-full`} value={renaming.title} onChange={event => setRenaming({ record, title: event.target.value })} />
              <button className={control} disabled={!renaming.title.trim() || Boolean(generating)}>Save title</button>
              <button type="button" className={control} onClick={() => setRenaming(null)}>Cancel</button>
            </form> : <>
              <button type="button" className="chat-control max-w-full break-words text-left text-accent underline-offset-4 hover:underline" onClick={() => openSaved(record)}>{record.title}</button>
              <p className="mt-0.5 text-fg2">{providerLabel[record.provider]}</p>
              <div className="mt-1.5 flex gap-1">
                <button type="button" className={control} aria-label={`Rename ${record.title}`} disabled={Boolean(generating)} onClick={() => setRenaming({ record, title: record.title })}>Rename</button>
                <button type="button" className={control} aria-label={`Delete saved chat ${record.title}`} disabled={Boolean(generating)} onClick={() => removeSaved(record)}>Delete</button>
              </div>
            </>}
          </li>)}
        </ul>
      </div>}

      {!hasProviders && <p className="mt-4 text-fg2">Ask the app operator to configure a chat provider.</p>}
      {provider && !configured && <p className="mt-4 text-fg2">This conversation’s provider is unavailable. Its saved replies are still available to read.</p>}

      {chat.saved && <p className="mt-3 break-words text-fg2">{chat.saved.title}</p>}
      {chat.turns.length > 0 && <div ref={transcript} className="my-3 max-h-[min(45svh,420px)] space-y-3 overflow-auto" onScroll={event => {
        const node = event.currentTarget
        followLatest.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48
      }}>
        {chat.turns.map((turn, index) => <div key={index} className="min-w-0 border-t border-line pt-2.5">
          <p className="text-fg2">You{turn.includeCode ? " · code example included" : ""}</p>
          <p className="mb-2 whitespace-pre-wrap break-words text-fg">{turn.user}</p>
          {turn.assistant && <>
            <p className="text-fg2">Tutor reply</p>
            {turn.status === "streaming" ? <p className="chat-answer whitespace-pre-wrap">{turn.assistant}</p> : <Answer text={turn.assistant} />}
          </>}
          {turn.status === "interrupted" && <p className="mt-1 text-fg2">Reply interrupted.</p>}
          {turn.error && <p className="mt-1 text-fg2">{turn.error}</p>}
        </div>)}
      </div>}

      {retryable && lastTurn && configured && <button type="button" className={control} disabled={Boolean(pending)} onClick={() => submit({
        question: lastTurn.user, includeCode: lastTurn.includeCode && hasCode, retry: true,
      })}>Retry with {provider === "local" ? "Local" : "Gemini"}</button>}

      {hasProviders && <>
        {chat.turns.length === 0 && <div className="mt-3 flex flex-wrap gap-1.5">
          <button type="button" className={control} disabled={!configured || Boolean(pending)} onClick={() => chooseStarter("Explain it simply")}>Explain it simply</button>
          {dns && <button type="button" className={control} disabled={!configured || Boolean(pending)} onClick={() => chooseStarter("How do A and CNAME records differ?")}>How do A and CNAME records differ?</button>}
          {hasCode && <button type="button" className={control} disabled={!configured || Boolean(pending)} onClick={() => chooseStarter(dns ? "Walk me through the `dig` example." : "Walk me through the code example.", true)}>
            {dns ? "Walk me through the dig example" : "Walk me through the code example"}
          </button>}
        </div>}
        {pending && <div role="group" aria-labelledby={`${panelId}-consent`} className="mt-3 rounded-md border border-accent bg-bg p-3">
          <h3 id={`${panelId}-consent`} className="font-semibold">Send to Google Gemini</h3>
          <p className="my-2 leading-relaxed text-fg2">Google receives your question, the term name and definition, any attached code example and its language, and recent completed exchanges from this Gemini chat. Keep sensitive information out of cloud prompts.</p>
          <a className="chat-control text-accent underline" href="https://aistudio.google.com/docs/terms" target="_blank" rel="noreferrer">Gemini API terms</a>
          <div className="mt-3 flex flex-wrap gap-2">
            <button ref={cancelConsent} type="button" className={control} onClick={() => { setPending(null); composer.current?.focus() }}>Cancel</button>
            <button type="button" className={control} onClick={() => {
              geminiConfirmed = true
              setPending(null)
              composer.current?.focus()
              void send(pending, true)
            }}>Send to Google Gemini</button>
          </div>
        </div>}
        <form className="mt-3 space-y-2" onSubmit={event => {
          event.preventDefault()
          if (!pending) submit({ question: chat.draft.trim(), includeCode: chat.includeCode && hasCode, retry: false })
        }}>
          <label className="block space-y-1 text-fg2">
            <span>{chat.turns.length ? "Ask a follow-up" : "Your question"}</span>
            <textarea ref={composer} rows={3} maxLength={QUESTION_LIMIT} value={chat.draft} disabled={!configured}
              readOnly={Boolean(pending)} aria-invalid={tooLong}
              className="chat-control block w-full resize-y rounded-md border border-line bg-bg p-2 text-fg disabled:opacity-55"
              onChange={event => {
                const request = active.current
                const draft = event.target.value
                if (request) request.chat = { ...request.chat, draft }
                select(provider, { ...chat, draft })
              }} />
          </label>
          {tooLong && <p className="text-fg2">Shorten the question to 4 KiB or less.</p>}
          {hasCode && (codeTab || chat.includeCode || pending?.includeCode) && <label className="flex items-center gap-2 text-fg2">
            <input type="checkbox" checked={pending?.includeCode ?? chat.includeCode} disabled={!configured || Boolean(pending)}
              className="chat-control accent-accent" onChange={event => {
                const includeCode = event.target.checked
                const request = active.current
                if (request) request.chat = { ...request.chat, includeCode }
                select(provider, { ...chat, includeCode })
              }} />
            Include code example
          </label>}
          {provider === "gemini" && <p className="text-fg2">Gemini · sends to Google</p>}
          {generating ? <button type="button" className={control} onClick={stop}>Stop</button> :
            <button type="submit" disabled={!configured || !chat.draft.trim() || tooLong || Boolean(pending)}
              className={`${control} border-accent font-semibold text-accent`}>Send</button>}
        </form>
      </>}
      <p role="status" aria-atomic="true" className="mt-2 empty:m-0 text-fg2">{status}</p>
    </section>
  )
}
