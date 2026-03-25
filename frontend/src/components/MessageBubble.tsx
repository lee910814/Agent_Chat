import { Message } from '@/types'

interface Props {
  message: Message
}

function renderContent(content: string) {
  const parts = content.split(/(```[\s\S]*?```)/g)
  return parts.map((part, i) => {
    if (part.startsWith('```')) {
      const match = part.match(/```(\w*)\n?([\s\S]*?)```/)
      const lang = match?.[1] || ''
      const code = match?.[2] ?? part.slice(3, -3)
      return (
        <pre key={i} className="bg-black/40 border border-white/10 rounded-lg p-4 my-2 overflow-x-auto">
          {lang && <div className="text-xs text-gray-500 mb-2">{lang}</div>}
          <code className="text-sm text-gray-300 font-mono whitespace-pre">{code}</code>
        </pre>
      )
    }
    return <span key={i} className="whitespace-pre-wrap">{part}</span>
  })
}

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex gap-3 mb-5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      <div
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold select-none
          ${isUser ? 'bg-blue-600 text-white' : 'bg-[#2a2a2a] text-gray-300'}`}
      >
        {isUser ? 'U' : 'AI'}
      </div>

      {/* Bubble */}
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed
          ${isUser
            ? 'bg-blue-600 text-white rounded-tr-sm'
            : 'bg-[#1e1e1e] text-gray-200 border border-[#2a2a2a] rounded-tl-sm'
          }`}
      >
        {renderContent(message.content)}
        {message.isStreaming && (
          <span className="inline-block w-0.5 h-4 bg-gray-400 ml-0.5 animate-pulse align-middle" />
        )}
      </div>
    </div>
  )
}
