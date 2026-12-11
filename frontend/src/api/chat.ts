export type ProviderId = "local" | "gemini"

export interface ChatProvider {
  id: ProviderId
  name: string
  configured: boolean
}

export interface ProvidersResponse {
  enabled: boolean
  providers: ChatProvider[]
}

export interface Exchange {
  user: string
  assistant: string
}

export const QUESTION_LIMIT = 4096

interface ChatRequest {
  term_slug: string
  provider: ProviderId
  question: string
  include_code: boolean
  history: Exchange[]
  gemini_confirmed: boolean
}

export class ChatRequestError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

export async function getChatProviders(): Promise<ProvidersResponse> {
  const response = await fetch("/api/chat/providers")
  if (!response.ok) throw new Error("Could not load chat providers.")
  return response.json()
}

export async function streamChat(request: ChatRequest, signal: AbortSignal, onChunk: (text: string) => void) {
  const response = await fetch("/api/chat/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    const message = typeof error?.detail === "string" ? error.detail : "Chat could not start. Try again."
    throw new ChatRequestError(message, response.status)
  }
  if (!response.body) throw new ChatRequestError("The chat stream is unavailable. Try again.")

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        if (!line.trim()) continue
        const data = JSON.parse(line)
        if (data.event === "chunk" && typeof data.text === "string") {
          onChunk(data.text)
        } else if (data.event === "done") {
          return
        } else if (data.event === "error" && typeof data.message === "string") {
          throw new ChatRequestError(data.message)
        } else {
          throw new ChatRequestError("The chat stream returned an invalid event. Try again.")
        }
      }
      if (done) throw new ChatRequestError("The reply was interrupted. Try again.")
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
