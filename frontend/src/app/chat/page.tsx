'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import ChatWindow from '@/components/ChatWindow'
import MessageInput from '@/components/MessageInput'
import { useAuth } from '@/contexts/AuthContext'
import { streamChat, getChatHistory, clearChatHistory, getUsage } from '@/lib/api'
import { Message, UsageInfo } from '@/types'

export default function ChatPage() {
  const { user, isLoading, logout } = useAuth()
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [usage, setUsage] = useState<UsageInfo | null>(null)

  // Auth guard
  useEffect(() => {
    if (!isLoading && !user) router.replace('/login')
  }, [user, isLoading, router])

  // Load history & usage on mount
  useEffect(() => {
    if (!user) return
    getChatHistory()
      .then((history) =>
        setMessages(
          history.map((m) => ({
            id: m.id,
            role: m.role as 'user' | 'assistant',
            content: m.content,
            created_at: m.created_at,
          }))
        )
      )
      .catch(() => {})

    getUsage().then(setUsage).catch(() => {})
  }, [user])

  const refreshUsage = useCallback(() => {
    getUsage().then(setUsage).catch(() => {})
  }, [])

  const handleSend = useCallback(
    async (message: string) => {
      if (isStreaming) return

      const history = messages.map((m) => ({ role: m.role, content: m.content }))
      const userMsg: Message = { role: 'user', content: message }
      const assistantMsg: Message = { role: 'assistant', content: '', isStreaming: true }

      setMessages((prev) => [...prev, userMsg, assistantMsg])
      setIsStreaming(true)

      try {
        let fullContent = ''
        for await (const chunk of streamChat(message, history)) {
          fullContent += chunk
          setMessages((prev) => {
            const updated = [...prev]
            updated[updated.length - 1] = {
              ...updated[updated.length - 1],
              content: fullContent,
            }
            return updated
          })
        }
        // Mark streaming done
        setMessages((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            isStreaming: false,
          }
          return updated
        })
        refreshUsage()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Error occurred'
        setMessages((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: msg,
            isStreaming: false,
          }
          return updated
        })
      } finally {
        setIsStreaming(false)
      }
    },
    [messages, isStreaming, refreshUsage]
  )

  const handleClearHistory = async () => {
    if (!confirm('대화 기록을 모두 삭제할까요?')) return
    await clearChatHistory()
    setMessages([])
  }

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0f0f0f]">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const limitReached = usage ? usage.remaining === 0 : false

  return (
    <div className="flex flex-col h-screen bg-[#0f0f0f]">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-[#1e1e1e]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
            </svg>
          </div>
          <span className="font-semibold text-white text-sm">Agent Chat</span>
        </div>

        <div className="flex items-center gap-4">
          {/* Usage dots */}
          {usage && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-gray-500">
              <div className="flex gap-0.5">
                {Array.from({ length: usage.limit }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-1.5 h-3.5 rounded-full transition-colors ${
                      i < usage.used ? 'bg-blue-500' : 'bg-[#2a2a2a]'
                    }`}
                  />
                ))}
              </div>
              <span>
                {usage.remaining}/{usage.limit} 남음
              </span>
            </div>
          )}

          {/* User badge */}
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <div className="w-7 h-7 bg-[#2a2a2a] rounded-full flex items-center justify-center text-xs font-medium">
              {user.username[0].toUpperCase()}
            </div>
            <span className="hidden sm:inline text-xs">{user.username}</span>
          </div>

          {/* Clear history */}
          <button
            onClick={handleClearHistory}
            title="대화 기록 삭제"
            className="text-gray-600 hover:text-gray-300 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            title="로그아웃"
            className="text-gray-600 hover:text-red-400 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      {/* Chat area */}
      <ChatWindow messages={messages} />

      {/* Rate limit warning */}
      {limitReached && (
        <div className="mx-4 mb-2 py-2.5 px-4 bg-amber-900/20 border border-amber-800/50 rounded-xl text-amber-400 text-sm text-center">
          오늘 메시지 한도에 도달했습니다. 내일 다시 시도해주세요.
        </div>
      )}

      {/* Input */}
      <MessageInput
        onSend={handleSend}
        disabled={isStreaming || limitReached}
        placeholder={
          limitReached
            ? '오늘 메시지 한도에 도달했습니다'
            : isStreaming
            ? '응답 생성 중...'
            : '메시지를 입력하세요... (Enter 전송)'
        }
      />
    </div>
  )
}
