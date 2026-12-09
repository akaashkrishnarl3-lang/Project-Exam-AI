"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Edit2,
  History,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Badge, Button, Select } from "@/components/ui/primitives";

interface Message {
  id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  isGroundedInMaterial?: boolean;
  citedSources?: string[];
  keyTakeaways?: string[];
}

interface Subject {
  id: string;
  name: string;
  units: {
    id: string;
    name: string;
    topics: { id: string; name: string }[];
  }[];
}

interface ConversationItem {
  id: string;
  title: string;
  subjectId?: string | null;
  subjectName?: string | null;
  topicId?: string | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_WELCOME_MESSAGE: Message = {
  role: "assistant",
  content:
    "Hello! I am your Achievex Personal Tutor. Ask about any syllabus topic, difficult concept, or past quiz mistake.\n\nI prioritize your uploaded study materials and lecture notes. Whenever an explanation relies on general academic knowledge rather than your notes, I will label it clearly.",
  isGroundedInMaterial: true,
  citedSources: ["Achievex Adaptive Learning Core"],
  keyTakeaways: [
    "Select a subject and topic above to focus explanations on your syllabus.",
  ],
};

export default function TutorPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [showMobileHistory, setShowMobileHistory] = useState(false);

  const [messages, setMessages] = useState<Message[]>([DEFAULT_WELCOME_MESSAGE]);
  const [inputQuery, setInputQuery] = useState("");
  const [loadingTutor, setLoadingTutor] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicName, setSelectedTopicName] = useState("");

  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/tutor/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch (err) {
      console.error("Fetch conversations error:", err);
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [subRes, convRes] = await Promise.all([
          fetch("/api/subjects"),
          fetch("/api/tutor/conversations"),
        ]);
        if (!cancelled && subRes.ok) {
          const data = await subRes.json();
          const list: Subject[] = Array.isArray(data)
            ? data
            : Array.isArray(data?.subjects)
              ? data.subjects
              : [];
          setSubjects(list);
        }
        if (!cancelled && convRes.ok) {
          const data = await convRes.json();
          setConversations(data.conversations || []);
        }
      } catch (err) {
        console.error("Init tutor error:", err);
      } finally {
        if (!cancelled) setLoadingConversations(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loadingTutor]);

  const handleSelectConversation = async (convId: string) => {
    if (activeConversationId === convId) return;

    setActiveConversationId(convId);
    setShowMobileHistory(false);
    setLoadingMessages(true);

    try {
      const res = await fetch(`/api/tutor/conversations/${convId}`);
      if (res.ok) {
        const data = await res.json();
        const conv = data.conversation;
        if (conv.messages && conv.messages.length > 0) {
          setMessages(conv.messages);
        } else {
          setMessages([DEFAULT_WELCOME_MESSAGE]);
        }
        if (conv.subjectId) {
          setSelectedSubjectId(conv.subjectId);
        }
      } else {
        setMessages([DEFAULT_WELCOME_MESSAGE]);
      }
    } catch (err) {
      console.error("Load conversation error:", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([DEFAULT_WELCOME_MESSAGE]);
    setInputQuery("");
    setShowMobileHistory(false);
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this chat conversation?")) return;

    try {
      const res = await fetch(`/api/tutor/conversations/${convId}`, { method: "DELETE" });
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        if (activeConversationId === convId) {
          handleNewChat();
        }
      }
    } catch (err) {
      console.error("Delete conversation error:", err);
    }
  };

  const handleStartRename = (conv: ConversationItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConvId(conv.id);
    setEditingTitle(conv.title);
  };

  const handleSaveRename = async (convId: string, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (!editingTitle.trim()) {
      setEditingConvId(null);
      return;
    }

    try {
      const res = await fetch(`/api/tutor/conversations/${convId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editingTitle.trim() }),
      });

      if (res.ok) {
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title: editingTitle.trim() } : c))
        );
      }
    } catch (err) {
      console.error("Rename conversation error:", err);
    } finally {
      setEditingConvId(null);
    }
  };

  const handleSend = async () => {
    if (!inputQuery.trim() || loadingTutor) return;

    const query = inputQuery.trim();
    const userMsg: Message = { role: "user", content: query };
    setMessages((prev) => [...prev, userMsg]);
    setInputQuery("");
    setLoadingTutor(true);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          conversationId: activeConversationId || undefined,
          subjectId: selectedSubjectId || undefined,
          topic: selectedTopicName || undefined,
          chatHistory: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Tutor response failed");
      }

      if (data.conversationId && data.conversationId !== activeConversationId) {
        setActiveConversationId(data.conversationId);
      }

      const botMsg: Message = {
        role: "assistant",
        content: data.answer,
        isGroundedInMaterial: data.isGroundedInMaterial,
        citedSources: data.citedSources || [],
        keyTakeaways: data.keyTakeaways || [],
      };

      setMessages((prev) => [...prev, botMsg]);
      fetchConversations();
    } catch {
      const errorMsg: Message = {
        role: "assistant",
        content: "I encountered an error retrieving that explanation. Please try asking again.",
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoadingTutor(false);
    }
  };

  const groupConversations = () => {
    const today: ConversationItem[] = [];
    const yesterday: ConversationItem[] = [];
    const earlier: ConversationItem[] = [];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

    for (const c of conversations) {
      const cTime = new Date(c.updatedAt).getTime();
      if (cTime >= startOfToday) today.push(c);
      else if (cTime >= startOfYesterday) yesterday.push(c);
      else earlier.push(c);
    }

    return { today, yesterday, earlier };
  };

  const { today, yesterday, earlier } = groupConversations();
  const activeSubObj = (Array.isArray(subjects) ? subjects : []).find(
    (s) => s.id === selectedSubjectId
  );
  const activeTopics = activeSubObj ? activeSubObj.units.flatMap((u) => u.topics) : [];

  function renderConversationRow(conv: ConversationItem) {
    const isActive = activeConversationId === conv.id;
    const isEditing = editingConvId === conv.id;

    return (
      <div
        key={conv.id}
        onClick={() => !isEditing && handleSelectConversation(conv.id)}
        className={`group p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer select-none ${isActive
            ? "bg-brand-soft border-brand/30 text-ink"
            : "bg-transparent border-transparent hover:bg-surface-secondary text-ink-muted hover:text-ink"
          }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <MessageSquare
            className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? "text-brand" : "text-ink-muted"}`}
            aria-hidden="true"
          />

          {isEditing ? (
            <div
              className="flex items-center gap-1 flex-1 min-w-0"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveRename(conv.id, e);
                  if (e.key === "Escape") setEditingConvId(null);
                }}
                autoFocus
                className="w-full bg-surface border border-brand rounded px-1.5 py-0.5 text-xs text-ink outline-none"
              />
              <button
                type="button"
                onClick={(e) => handleSaveRename(conv.id, e)}
                aria-label="Save conversation title"
                className="p-0.5 text-success hover:opacity-80 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingConvId(null);
                }}
                aria-label="Cancel rename"
                className="p-0.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate leading-tight text-ink">{conv.title}</p>
              {conv.subjectName && (
                <span className="text-[11px] text-ink-muted block truncate">
                  {conv.subjectName}
                </span>
              )}
            </div>
          )}
        </div>

        {!isEditing && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => handleStartRename(conv, e)}
              className="p-1 text-ink-muted hover:text-brand rounded transition-colors cursor-pointer"
              title="Rename conversation"
              aria-label="Rename conversation"
            >
              <Edit2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => handleDeleteConversation(conv.id, e)}
              className="p-1 text-ink-muted hover:text-danger rounded transition-colors cursor-pointer"
              title="Delete conversation"
              aria-label="Delete conversation"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="flex h-[calc(100vh-136px)] gap-4 relative">
        {/* Chat History Sidebar */}
        <div
          className={`w-72 surface-card flex flex-col overflow-hidden z-20 ${showMobileHistory
              ? "absolute inset-y-0 left-0 shadow-xl flex"
              : "hidden md:flex flex-shrink-0"
            }`}
        >
          <div className="p-3.5 border-b border-line space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-ink-muted font-semibold text-xs uppercase tracking-wider">
                <History className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                <span>Conversations</span>
              </div>
              {showMobileHistory && (
                <button
                  type="button"
                  onClick={() => setShowMobileHistory(false)}
                  aria-label="Close history"
                  className="p-1 text-ink-muted hover:text-ink md:hidden cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <Button type="button" onClick={handleNewChat} className="w-full" size="sm">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Chat</span>
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-4 text-xs">
            {loadingConversations ? (
              <div className="py-8 text-center text-ink-muted space-y-2">
                <Loader2 className="w-4 h-4 animate-spin mx-auto text-brand" aria-hidden="true" />
                <span>Loading history...</span>
              </div>
            ) : conversations.length === 0 ? (
              <div className="py-12 px-4 text-center text-ink-muted space-y-2">
                <MessageSquare className="w-7 h-7 mx-auto opacity-50" aria-hidden="true" />
                <p className="font-medium text-ink">No conversations yet</p>
                <p className="text-xs leading-relaxed">
                  Ask your AI Tutor about your syllabus or past quiz mistakes.
                </p>
              </div>
            ) : (
              <>
                {today.length > 0 && (
                  <div className="space-y-1">
                    <span className="px-2 text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                      Today
                    </span>
                    {today.map((conv) => renderConversationRow(conv))}
                  </div>
                )}

                {yesterday.length > 0 && (
                  <div className="space-y-1">
                    <span className="px-2 text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                      Yesterday
                    </span>
                    {yesterday.map((conv) => renderConversationRow(conv))}
                  </div>
                )}

                {earlier.length > 0 && (
                  <div className="space-y-1">
                    <span className="px-2 text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                      Earlier
                    </span>
                    {earlier.map((conv) => renderConversationRow(conv))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Main Chat Viewport */}
        <div className="flex-1 flex flex-col surface-card overflow-hidden min-w-0">
          {/* Header & Context Bar */}
          <div className="p-3.5 sm:px-5 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0 bg-surface-secondary/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setShowMobileHistory(true)}
                className="p-1.5 rounded-lg bg-surface border border-line text-ink-muted hover:text-ink md:hidden cursor-pointer"
                title="View Chat History"
                aria-label="View chat history"
              >
                <History className="w-4 h-4 text-brand" />
              </button>

              <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-semibold text-ink truncate">
                  {activeConversationId
                    ? conversations.find((c) => c.id === activeConversationId)?.title || "Achievex Tutor"
                    : "Achievex Tutor"}
                </h1>
                <Badge variant="accent" className="hidden sm:inline-flex">
                  Grounded in Notes
                </Badge>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="text-ink-muted font-medium hidden sm:inline">Context:</span>
              <Select
                aria-label="Filter tutor by subject"
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedTopicName("");
                }}
                className="w-auto py-1 text-xs"
              >
                <option value="">All Subjects</option>
                {(Array.isArray(subjects) ? subjects : []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter tutor by topic"
                value={selectedTopicName}
                onChange={(e) => setSelectedTopicName(e.target.value)}
                className="w-auto py-1 text-xs max-w-[160px]"
              >
                <option value="">All Topics</option>
                {activeTopics.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {loadingMessages ? (
              <div className="py-24 text-center text-ink-muted space-y-2">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand" aria-hidden="true" />
                <span className="text-xs">Loading conversation messages...</span>
              </div>
            ) : (
              messages.map((m, idx) => {
                const isUser = m.role === "user";

                return (
                  <div
                    key={idx}
                    className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" aria-hidden="true" />
                      </div>
                    )}

                    <div
                      className={`max-w-2xl rounded-2xl p-4 sm:p-5 space-y-3 ${isUser
                          ? "bg-brand text-white"
                          : "bg-surface-secondary border border-line text-ink"
                        }`}
                    >
                      {!isUser && m.citedSources && m.citedSources.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[11px] font-medium pb-2 border-b border-line">
                          {m.isGroundedInMaterial ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                              <span className="text-success">
                                Grounded in notes: {m.citedSources.join(", ")}
                              </span>
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-3.5 h-3.5 text-warning" aria-hidden="true" />
                              <span className="text-warning">
                                General academic knowledge (not in uploaded notes)
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      <div className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                        {m.content}
                      </div>

                      {!isUser && m.keyTakeaways && m.keyTakeaways.length > 0 && (
                        <div className="p-3 rounded-xl bg-surface border border-line space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand block">
                            Key Takeaways
                          </span>
                          <ul className="list-disc list-inside text-xs text-ink-muted space-y-1">
                            {m.keyTakeaways.map((k, kIdx) => (
                              <li key={kIdx}>{k}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {isUser && (
                      <div className="w-8 h-8 rounded-lg bg-brand text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                        <User className="w-4 h-4" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {loadingTutor && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="p-4 rounded-2xl bg-surface-secondary border border-line flex items-center gap-2 text-xs text-ink-muted">
                  <Loader2 className="w-4 h-4 animate-spin text-brand" aria-hidden="true" />
                  <span>Consulting study notes and preparing explanation...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 border-t border-line flex items-center gap-2 bg-surface flex-shrink-0">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              placeholder="Ask about your syllabus, notes, or quiz mistakes..."
              aria-label="Ask AI Tutor"
              className="flex-1 bg-surface-secondary border border-line rounded-xl px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand focus-ring"
            />

            <Button
              type="button"
              onClick={() => handleSend()}
              disabled={!inputQuery.trim() || loadingTutor}
              title="Send Message"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
