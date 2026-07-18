'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  MessageSquare,
  Plus,
  Trash2,
  Loader2,
  Wrench,
  Sparkles,
  Search,
  FileText,
  Library,
  CheckCircle2,
  ListChecks,
  Briefcase,
  Activity,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: string | null;
  toolCallId?: string | null;
  createdAt?: string;
}

interface ToolEvent {
  name: string;
  args?: any;
  result?: any;
}

const TOOL_LABELS: Record<string, { label: string; icon: any }> = {
  list_projects: { label: 'Listing your projects', icon: Briefcase },
  get_project: { label: 'Loading project details', icon: FileText },
  list_requirements: { label: 'Searching requirements', icon: ListChecks },
  get_requirement: { label: 'Loading requirement', icon: ListChecks },
  search_content_library: { label: 'Searching content library', icon: Library },
  generate_response_draft: { label: 'Drafting response', icon: Sparkles },
  project_status_summary: { label: 'Summarizing your portfolio', icon: Activity },
};

const SUGGESTIONS = [
  'Summarize all my open requirements',
  'Which projects have the closest deadlines?',
  'Search content library for security & compliance',
  'What should I work on next?',
];

export function ChatClient() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingTools, setStreamingTools] = useState<ToolEvent[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const fetchConversations = useCallback(async () => {
    try {
      const r = await fetch('/api/chat/conversations');
      if (r.ok) {
        const data = await r.json();
        setConversations(data.conversations ?? []);
      }
    } catch {}
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    setLoadingMessages(true);
    try {
      const r = await fetch(`/api/chat/conversations/${id}`);
      if (r.ok) {
        const data = await r.json();
        setActiveId(id);
        const msgs = (data.conversation?.messages ?? []) as ChatMsg[];
        // Filter out tool messages from display (their role is 'tool', shown via tool indicators)
        setMessages(msgs.filter((m) => m.role !== 'tool'));
        setStreamingTools([]);
        setStreamingText('');
      }
    } catch {} finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streamingTools, streamingText]);

  const newConversation = () => {
    setActiveId(null);
    setMessages([]);
    setStreamingTools([]);
    setStreamingText('');
    inputRef.current?.focus();
  };

  const deleteConversation = async (id: string) => {
    if (!confirm('Delete this conversation? This cannot be undone.')) return;
    try {
      const r = await fetch(`/api/chat/conversations/${id}`, { method: 'DELETE' });
      if (r.ok) {
        toast.success('Conversation deleted');
        if (activeId === id) {
          newConversation();
        }
        fetchConversations();
      }
    } catch {
      toast.error('Failed to delete');
    }
  };

  const sendMessage = async (text?: string) => {
    const messageText = (text ?? input).trim();
    if (!messageText || sending) return;
    setSending(true);
    setStreamingTools([]);
    setStreamingText('');
    setInput('');

    // Optimistic user message
    const userMsg: ChatMsg = {
      id: 'tmp-user-' + Date.now(),
      role: 'user',
      content: messageText,
    };
    setMessages((m) => [...m, userMsg]);

    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText, conversationId: activeId }),
      });
      if (!r.ok || !r.body) {
        toast.error('Chat request failed');
        setSending(false);
        return;
      }
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let resolvedConversationId: string | null = null;
      let collectedTools: ToolEvent[] = [];
      let finalText = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // SSE events separated by \n\n
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          const eventLine = part.split('\n').find((l) => l.startsWith('event: '));
          const dataLine = part.split('\n').find((l) => l.startsWith('data: '));
          if (!eventLine || !dataLine) continue;
          const event = eventLine.substring(7).trim();
          let data: any = {};
          try {
            data = JSON.parse(dataLine.substring(6));
          } catch {}
          if (event === 'start') {
            resolvedConversationId = data?.conversationId ?? null;
            if (resolvedConversationId && resolvedConversationId !== activeId) {
              setActiveId(resolvedConversationId);
            }
          } else if (event === 'tool_call') {
            collectedTools.push({ name: data?.name, args: data?.args });
            setStreamingTools([...collectedTools]);
          } else if (event === 'tool_result') {
            const idx = collectedTools.findIndex((t) => t.name === data?.name && t.result === undefined);
            if (idx >= 0) {
              collectedTools[idx] = { ...collectedTools[idx], result: data?.result };
              setStreamingTools([...collectedTools]);
            }
          } else if (event === 'message') {
            finalText = data?.content ?? '';
            setStreamingText(finalText);
          } else if (event === 'error') {
            toast.error(data?.message ?? 'Chat error');
          } else if (event === 'done') {
            // commit assistant message to message list, clear streaming
            const assistantMsg: ChatMsg = {
              id: 'tmp-asst-' + Date.now(),
              role: 'assistant',
              content: finalText,
            };
            setMessages((prev) => [...prev, assistantMsg]);
            setStreamingText('');
            setStreamingTools([]);
            fetchConversations();
          }
        }
      }
    } catch (e: any) {
      toast.error('Connection error');
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex-1 max-w-[1400px] w-full mx-auto px-2 sm:px-4 py-4 flex gap-4 min-h-0">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-72 shrink-0 bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-border">
          <button
            onClick={newConversation}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 && (
            <div className="text-center text-xs text-muted-foreground py-8 px-2">
              No conversations yet. Start by asking about your projects!
            </div>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              className={cn(
                'group flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer text-sm transition-colors',
                activeId === c.id ? 'bg-accent text-accent-foreground' : 'hover:bg-muted text-foreground'
              )}
              onClick={() => loadConversation(c.id)}
            >
              <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate">{c.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(c.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition"
                aria-label="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* Main chat area */}
      <main className="flex-1 flex flex-col bg-card border border-border rounded-xl shadow-sm overflow-hidden min-h-0">
        {/* Header */}
        <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-muted/30">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <div>
              <div className="font-semibold text-sm">Proposal IQ Assistant</div>
              <div className="text-xs text-muted-foreground">
                Ask anything about your projects, requirements, or content
              </div>
            </div>
          </div>
          <div className="md:hidden">
            <button
              onClick={newConversation}
              className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-primary text-primary-foreground"
            >
              <Plus className="h-3 w-3" /> New
            </button>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.length === 0 && !sending && (
            <div className="max-w-2xl mx-auto text-center pt-8 pb-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Sparkles className="h-7 w-7 text-primary" />
              </div>
              <h2 className="text-2xl font-bold mb-2">How can I help you with your proposals?</h2>
              <p className="text-sm text-muted-foreground mb-6">
                I can search your projects, draft responses, find content library items, and more.
              </p>
              <div className="grid sm:grid-cols-2 gap-2 text-left">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(s)}
                    className="px-4 py-3 rounded-xl border border-border hover:border-primary/40 hover:bg-accent transition-all text-sm"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loadingMessages && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((m, i) => (
              <motion.div
                key={m.id ?? i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn('flex gap-3', m.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                {m.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div
                  className={cn(
                    'rounded-2xl px-4 py-2.5 max-w-[80%] text-sm',
                    m.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-foreground'
                  )}
                >
                  {m.role === 'assistant' ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Live tool calls */}
          {sending && streamingTools.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-3"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Wrench className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 space-y-1.5 max-w-[80%]">
                {streamingTools.map((t, i) => {
                  const meta = TOOL_LABELS[t.name] ?? { label: t.name, icon: Wrench };
                  const Icon = meta.icon;
                  const isComplete = t.result !== undefined;
                  return (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted text-xs"
                    >
                      <Icon className="h-3.5 w-3.5 text-primary" />
                      <span className="flex-1">{meta.label}</span>
                      {isComplete ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      ) : (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Live streaming response */}
          {sending && streamingText && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4 text-primary" />
              </div>
              <div className="rounded-2xl px-4 py-2.5 max-w-[80%] text-sm bg-muted text-foreground">
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingText}</ReactMarkdown>
                </div>
              </div>
            </motion.div>
          )}

          {sending && !streamingText && streamingTools.length === 0 && (
            <div className="flex items-center gap-2 text-muted-foreground text-sm pl-11">
              <Loader2 className="h-4 w-4 animate-spin" /> Thinking...
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-border p-3 sm:p-4 bg-background/50">
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask about projects, requirements, or content library..."
              className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
              rows={1}
              disabled={sending}
              style={{ maxHeight: '160px' }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || sending}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
          <div className="text-[11px] text-muted-foreground mt-1.5 px-1">
            Press Enter to send, Shift+Enter for new line
          </div>
        </div>
      </main>
    </div>
  );
}
