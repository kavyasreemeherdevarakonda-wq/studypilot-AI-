import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Sparkles,
  Plus,
  Trash2,
  Send,
  Paperclip,
  HelpCircle,
  Loader2,
  X,
  PanelLeftOpen,
  Bot,
  User,
} from 'lucide-react';
import { api } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Button, Card, ConfirmDialog } from '../components/ui';

const QUICK_PROMPTS = [
  'Explain this concept step-by-step with an analogy',
  'Give me 3 key exam takeaways I must remember',
  'Quiz me with a challenging practice question',
  'Summarize the main differences and edge cases',
];

export function AssistantPage() {
  const { profile } = useAuth();
  const toast = useToast();

  const [conversations, setConversations] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [explanationLevel, setExplanationLevel] = useState(profile?.preferred_level || 'Intermediate');
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [includePractice, setIncludePractice] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const messagesEndRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    if (profile?.preferred_level) {
      setExplanationLevel(profile.preferred_level);
    }
  }, [profile?.preferred_level]);

  const loadInitial = useCallback(async () => {
    try {
      const [convRes, matRes] = await Promise.all([
        api.get('/chat/conversations'),
        api.get('/materials'),
      ]);
      const convList = convRes.conversations || [];
      setConversations(convList);
      setMaterials(matRes.materials || []);
      if (convList.length > 0) {
        setActiveConvId(convList[0].id);
        setExplanationLevel(convList[0].explanation_level || profile?.preferred_level || 'Intermediate');
        setSelectedMaterialId(convList[0].material_id || '');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [toast, profile?.preferred_level]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadMessages = useCallback(
    async (convId) => {
      if (!convId) {
        setMessages([]);
        return;
      }
      setLoadingMsgs(true);
      try {
        const res = await api.get(`/chat/conversations/${convId}/messages`);
        setMessages(res.messages || []);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoadingMsgs(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    if (activeConvId) {
      loadMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const createNewChat = async ({ skipFetch = false } = {}) => {
    try {
      const res = await api.post('/chat/conversations', {
        title: 'New Study Chat',
        material_id: selectedMaterialId || null,
        explanation_level: explanationLevel,
      });
      const conv = res.conversation;
      if (skipFetch) skipNextFetchRef.current = true;
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(conv.id);
      setMessages([]);
      setMobileSidebarOpen(false);
      return conv;
    } catch (err) {
      toast.error(err.message);
      return null;
    }
  };

  const handleSelectConversation = (conv) => {
    setActiveConvId(conv.id);
    setExplanationLevel(conv.explanation_level || 'Intermediate');
    setSelectedMaterialId(conv.material_id || '');
    setMobileSidebarOpen(false);
  };

  const handleSend = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setSending(true);
    let targetConvId = activeConvId;

    try {
      if (!targetConvId) {
        const created = await createNewChat({ skipFetch: true });
        if (!created) {
          setSending(false);
          return;
        }
        targetConvId = created.id;
      }

      if (!textOverride) setInput('');

      // Optimistic user bubble
      const tempId = `temp-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          role: 'user',
          content,
          explanation_level: explanationLevel,
          created_at: new Date().toISOString(),
        },
      ]);

      const res = await api.post(`/chat/conversations/${targetConvId}/messages`, {
        content,
        explanation_level: explanationLevel,
        material_id: selectedMaterialId || null,
        include_practice_question: includePractice,
      });

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        res.userMessage,
        res.assistantMessage,
      ]);

      if (res.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
        );
      }
    } catch (err) {
      toast.error(err.message);
      // Restore input on error so user doesn't lose prompt
      if (!textOverride) setInput(content);
      // Remove optimistic message on failure if needed by reloading
      if (targetConvId) loadMessages(targetConvId);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/chat/conversations/${deleteTarget.id}`);
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (activeConvId === deleteTarget.id) {
        setActiveConvId(null);
        setMessages([]);
      }
      toast.success('Conversation deleted.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const SidebarInner = () => (
    <div className="flex flex-col h-full">
      <div className="p-3.5 border-b border-[#E7E2DA] dark:border-[#1E293B]">
        <Button onClick={() => createNewChat()} className="w-full" size="sm">
          <Plus className="w-4 h-4" />
          New Study Chat
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {loadingList ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#3B82F6]" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="text-xs text-center text-[#64748B] dark:text-[#94A3B8] py-8 px-3">
            No conversations yet. Start asking StudyPilot AI!
          </p>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === activeConvId;
            return (
              <div
                key={conv.id}
                onClick={() => handleSelectConversation(conv)}
                className={`group flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 cursor-pointer transition ${
                  active
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-[#93C5FD]'
                    : 'hover:bg-[#FAF8F5] dark:hover:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{conv.title}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[10px] opacity-75">{conv.explanation_level}</span>
                    {conv.study_materials && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] opacity-75 truncate">
                        <Paperclip className="w-2.5 h-2.5" />
                        {conv.study_materials.title}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(conv);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-[#64748B] hover:text-rose-500 transition"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-8.5rem)] min-h-[540px] flex gap-4 relative">
      {/* Desktop Conversation Sidebar */}
      <Card className="hidden md:flex flex-col w-64 shrink-0 overflow-hidden">
        <SidebarInner />
      </Card>

      {/* Mobile Conversation Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-sm"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#111827] border-r border-[#E7E2DA] dark:border-[#1E293B] shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E7E2DA] dark:border-[#1E293B]">
              <span className="text-sm font-bold">Conversations</span>
              <button type="button" onClick={() => setMobileSidebarOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <SidebarInner />
            </div>
          </div>
        </div>
      )}

      {/* Main Chat Panel */}
      <Card className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Controls Header */}
        <div className="border-b border-[#E7E2DA] dark:border-[#1E293B] px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5]/60 dark:bg-[#0B1120]/40">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="md:hidden p-2 rounded-xl border border-[#E7E2DA] dark:border-[#334155] bg-white dark:bg-[#111827]"
              aria-label="Open chat history"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            <div className="inline-flex rounded-xl bg-[#F2ECE4] dark:bg-[#0B1120] p-1">
              {['Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setExplanationLevel(lvl)}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition ${
                    explanationLevel === lvl
                      ? 'bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#93C5FD] shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Material Context Picker */}
            <div className="flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] dark:border-[#334155] bg-white dark:bg-[#0B1120] px-2.5 py-1.5">
              <Paperclip className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
              <select
                value={selectedMaterialId}
                onChange={(e) => setSelectedMaterialId(e.target.value)}
                className="bg-transparent text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none max-w-[160px] truncate"
                aria-label="Attach study material context"
              >
                <option value="">No file attached</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Practice question toggle */}
            <button
              type="button"
              onClick={() => setIncludePractice((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                includePractice
                  ? 'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]'
                  : 'bg-white dark:bg-[#0B1120] border-[#E7E2DA] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8]'
              }`}
              title="Ask StudyPilot to append a practice question"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Practice Q</span>
            </button>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {loadingMsgs ? (
            <div className="flex items-center justify-center h-full text-sm text-[#64748B] gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#3B82F6]" />
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  Ask StudyPilot AI anything
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                  Powered by Google Gemini. Choose <strong>Beginner</strong>,{' '}
                  <strong>Intermediate</strong>, or <strong>Advanced</strong> mode and optionally
                  attach an uploaded PDF/TXT for grounded answers.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 w-full">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="text-left rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5] dark:bg-[#0B1120] hover:border-[#60A5FA] px-3.5 py-2.5 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm ${
                      isUser
                        ? 'bg-[#3B82F6] text-white rounded-tr-sm'
                        : 'bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] rounded-tl-sm'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <div className="pilot-markdown">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>
                    )}
                    {msg.explanation_level && !isUser && (
                      <div className="mt-2 pt-2 border-t border-[#E7E2DA]/70 dark:border-[#1E293B] flex items-center justify-between">
                        <Badge tone="blue">{msg.explanation_level} Mode</Badge>
                      </div>
                    )}
                  </div>
                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-[#F2ECE4] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] px-4 py-3 flex items-center gap-2 text-sm text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                <span>Thinking at {explanationLevel} level...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t border-[#E7E2DA] dark:border-[#1E293B] p-3.5 sm:p-4 bg-white dark:bg-[#111827] flex items-end gap-2.5"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              selectedMaterialId
                ? 'Ask a question grounded in your attached material...'
                : 'Ask a concept, formula, or exam question...'
            }
            className="flex-1 max-h-36 rounded-xl border border-[#E7E2DA] dark:border-[#334155] bg-[#FAF8F5] dark:bg-[#0B1120] px-4 py-2.5 text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/50 resize-none"
          />
          <Button type="submit" loading={sending} disabled={!input.trim()} className="shrink-0">
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Conversation"
        message={`Delete "${deleteTarget?.title}" and all messages inside it?`}
      />
    </div>
  );
}
