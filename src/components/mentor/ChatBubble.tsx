import { Fragment, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import type { ChatMessage } from '@/types/app'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { UserAvatar } from '@/components/layout/UserAvatar'
import { cn } from '@/utils/cn'

/** Renders **bold** segments safely as React nodes (no HTML injection). */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-bold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

/** Minimal markdown: paragraphs, bulleted and numbered lists, bold. */
function RichText({ content }: { content: string }) {
  const blocks = content.trim().split(/\n{2,}/)
  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, i) => {
        const lines = block.split('\n')
        if (lines.every((l) => /^\s*[-*]\s/.test(l))) {
          return (
            <ul key={i} className="flex list-disc flex-col gap-1.5 pl-5 marker:text-primary">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*[-*]\s/, ''))}</li>
              ))}
            </ul>
          )
        }
        if (lines.every((l) => /^\s*\d+\.\s/.test(l))) {
          return (
            <ol key={i} className="flex list-decimal flex-col gap-1.5 pl-5 marker:font-semibold marker:text-primary-strong">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*\d+\.\s/, ''))}</li>
              ))}
            </ol>
          )
        }
        return <p key={i}>{inline(block)}</p>
      })}
    </div>
  )
}

export function MentorAvatar({ className }: { className?: string }) {
  return (
    <span className={cn('ai-gradient flex size-8 shrink-0 items-center justify-center rounded-lg text-primary-foreground dark:text-[#0a111d]', className)} aria-hidden="true">
      <Sparkles className="size-4" />
    </span>
  )
}

export function ChatBubble({ message }: { message: ChatMessage }) {
  const { profile } = usePreferences()
  const isUser = message.role === 'user'
  return (
    <li className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
      {isUser ? <UserAvatar name={profile.name} className="size-8 text-xs" /> : <MentorAvatar />}
      <div className={cn('flex max-w-[85%] flex-col gap-1 md:max-w-[75%]', isUser && 'items-end')}>
        <span className="sr-only">{isUser ? 'You said:' : 'Mentor replied:'}</span>
        {!isUser && message.engineVersion && (
          <p className="px-1 text-xs font-medium text-muted-foreground">
            {message.engineVersion === 'mentor-openrouter-v1'
              ? 'AI-generated - verify important information'
              : 'Rule-based response'}
          </p>
        )}
        <div
          className={cn(
            'rounded-2xl px-4 py-3 text-sm leading-relaxed',
            isUser
              ? 'rounded-tr-md bg-inverse text-inverse-foreground'
              : 'rounded-tl-md border border-border bg-card text-foreground/90 shadow-card',
          )}
        >
          {isUser ? <p className="whitespace-pre-wrap">{message.content}</p> : <RichText content={message.content} />}
        </div>
      </div>
    </li>
  )
}

export function TypingIndicator() {
  return (
    <li className="flex gap-3" aria-live="polite">
      <MentorAvatar />
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3.5 shadow-card">
        <span className="sr-only">The mentor is writing a reply</span>
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-pulse-dot rounded-full bg-ai" style={{ animationDelay: `${i * 0.15}s` }} aria-hidden="true" />
        ))}
      </div>
    </li>
  )
}
