export interface Message {
  id?: number
  role: 'user' | 'assistant'
  content: string
  created_at?: string
  isStreaming?: boolean
}

export interface User {
  id: number
  username: string
  email: string
}

export interface UsageInfo {
  used: number
  limit: number
  remaining: number
}
