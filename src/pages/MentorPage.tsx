import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, RotateCcw, ShieldCheck } from 'lucide-react'
import type { ChatMessage } from '@/types/app'
import { MENTOR_STATUS, SUGGESTED_QUESTIONS, mentorService } from '@/services/mentorService'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { ChatBubble, MentorAvatar, TypingIndicator } from '@/components/mentor/ChatBubble'

const MAX_LENGTH = 500

const createMessage = (role: ChatMessage['role'], content: string): ChatMessage => ({
  id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  role,
  content,
  createdAt: new Date().toISOString(),
})

export default function MentorPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [allowExternalAi, setAllowExternalAi] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listEnd = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    listEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, pending, error])

  async function send(history: ChatMessage[]) {
    setPending(true)
    setError(null)
    try {
      const reply = await mentorService.ask(history, allowExternalAi)
      setMessages([...history, reply])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The mentor could not respond. Please try again later.')
    } finally {
      setPending(false)
    }
  }

  function ask(text: string) {
    const content = text.trim().slice(0, MAX_LENGTH)
    if (!content || pending) return
    const history = [...messages, createMessage('user', content)]
    setMessages(history)
    setDraft('')
    void send(history)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    ask(draft)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return
      e.preventDefault()
      ask(draft)
    }
  }

  function reset() {
    setMessages([])
    setAllowExternalAi(false)
    setDraft('')
    setError(null)
    inputRef.current?.focus()
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] w-full max-w-3xl flex-col gap-4 animate-rise md:h-[calc(100dvh-8.5rem)]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <MentorAvatar className="size-10" />
          <div className="flex flex-col">
            <h1 className="text-xl font-extrabold tracking-tight">AI Money Mentor</h1>
            <p className="text-sm text-muted-foreground">Plain-language answers about everyday money topics.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="ai">
            {MENTOR_STATUS === 'demo'
              ? 'Demo responses'
              : allowExternalAi
                ? 'AI requested'
                : 'Rule-based assistant'}
          </Badge>
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={reset} disabled={pending}>
              <RotateCcw aria-hidden="true" />
              New chat
            </Button>
          )}
        </div>
      </header>

      {MENTOR_STATUS !== 'demo' && (
        <div className="rounded-xl border border-border bg-card p-3">
          <label className="flex items-start gap-3 text-sm font-medium">
            <input
              type="checkbox"
              checked={allowExternalAi}
              disabled={pending || (!allowExternalAi && messages.length > 0)}
              onChange={(event) => setAllowExternalAi(event.target.checked)}
              aria-describedby="mentor-ai-privacy"
              className="mt-1 size-4 shrink-0 accent-primary"
            />
            <span>Enable optional AI responses</span>
          </label>

          <p
            id="mentor-ai-privacy"
            className="mt-2 text-xs leading-relaxed text-muted-foreground"
          >
            When enabled, up to 10 recent chat messages may be sent
            to OpenRouter and its model providers. Saved financial
            records are not automatically shared. Avoid entering
            personal or sensitive information. AI answers may be
            inaccurate, and local answers are used when necessary.
          </p>

          {!allowExternalAi && messages.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Start a new chat to enable external AI responses.
            </p>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border border-border bg-muted/30 p-4 md:p-6">
        {messages.length === 0 ? (
          <div className="m-auto flex w-full max-w-lg flex-col items-center gap-5 py-6 text-center">
            <MentorAvatar className="size-12 rounded-xl [&_svg]:size-6" />
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-bold text-balance">What would you like to understand?</h2>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                Ask about budgeting, saving, debt or financial terms. Pick a question below or write your own.
              </p>
            </div>
            <ul className="grid w-full gap-2 sm:grid-cols-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => ask(q)}
                    className="h-full w-full rounded-xl border border-border bg-card px-4 py-3 text-left text-sm font-medium transition-colors hover:border-ai/50 hover:bg-ai-soft focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol className="flex flex-col gap-5" aria-label="Conversation" aria-live="polite">
            {messages.map((m) => (
              <ChatBubble key={m.id} message={m} />
            ))}
            {pending && <TypingIndicator />}
            {error && (
              <li role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive">
                <span className="font-medium">{error}</span>
                <Button variant="secondary" size="sm" onClick={() => send(messages)}>
                  Try again
                </Button>
              </li>
            )}
          </ol>
        )}
        <div ref={listEnd} />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <div className="flex items-end gap-2 rounded-2xl border border-input bg-card p-2 shadow-card focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
          <label htmlFor="mentor-input" className="sr-only">
            Ask the mentor a question
          </label>
          <textarea
            id="mentor-input"
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Ask about budgeting, saving or a money term…"
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" variant="ai" size="icon" disabled={!draft.trim() || pending} aria-label="Send question">
            <ArrowUp />
          </Button>
        </div>
        <p className="flex items-start gap-1.5 px-1 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Educational information only — not personal financial, legal or tax advice. For decisions about your situation, consult a qualified professional.
        </p>
      </form>
    </div>
  )
}
