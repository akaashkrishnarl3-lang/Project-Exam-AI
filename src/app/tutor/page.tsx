"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Bot,
  Send,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  Plus,
  Trash2,
  MessageSquare,
  History,
  MoreVertical,
  Edit2,
  Check,
  X,
  ChevronLeft,
  Calendar,
} from "lucide-react";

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
    "Hello! I am your **PrepAI Personal Tutor**. I can explain challenging concepts step-by-step, clarify exam mistakes, and provide illustrative examples.\n\nI prioritize your uploaded syllabus documents and lecture notes. If an answer relies on general knowledge rather than your notes, I will clearly flag it.",
  isGroundedInMaterial: true,
  citedSources: ["PrepAI Adaptive Learning Core"],
  keyTakeaways: [
    "Ask about any weak topic to see detailed decompositions.",
  ],
};

export default function TutorPage() {
  // Conversation History state
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [showMobileHistory, setShowMobileHistory] = useState(false);

  // Active chat state
  const [messages, setMessages] = useState<Message[]>([DEFAULT_WELCOME_MESSAGE]);
  const [inputQuery, setInputQuery] = useState("");
  const [loadingTutor, setLoadingTutor] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Subject context state
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicName, setSelectedTopicName] = useState("");

  // Rename inline state
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Fetch available subjects for context selection
  const fetchSubjects = useCallback(async () => {
    try {
      const res = await fetch("/api/subjects");
      if (res.ok) {
        const data = await res.json();
        const list: Subject[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.subjects)
          ? data.subjects
          : [];
        setSubjects(list);
      }
    } catch (err) {
      console.error("Fetch subjects error:", err);
    }
  }, []);

  // 2. Fetch conversation list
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
    fetchSubjects();
    fetchConversations();
  }, [fetchSubjects, fetchConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loadingTutor]);

  // 3. Open a previous conversation and load its messages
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

  // 4. Start New Chat
  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([DEFAULT_WELCOME_MESSAGE]);
    setInputQuery("");
    setShowMobileHistory(false);
  };

  // 5. Delete conversation
  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this chat conversation?")) return;

    try {
      const res = await fetch(`/api/tutor/conversations/${convId}`, {
        method: "DELETE",
      });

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

  // 6. Rename conversation
  const handleStartRename = (conv: ConversationItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConvId(conv.id);
    setEditingTitle(conv.title);
  };

  const handleSaveRename = async (convId: string, e: React.MouseEvent) => {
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

  // 7. Send message and maintain context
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

      // If a new conversation was created on the server, set it as active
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

      // Refresh lightweight conversation sidebar list
      fetchConversations();
    } catch (err: unknown) {
      const errorMsg: Message = {
        role: "assistant",
        content: "I encountered an error retrieving that explanation. Please try asking again.",
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoadingTutor(false);
    }
  };

  // Group conversations into Today, Yesterday, and Earlier
  const groupConversations = () => {
    const today: ConversationItem[] = [];
    const yesterday: ConversationItem[] = [];
    const earlier: ConversationItem[] = [];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

    for (const c of conversations) {
      const cTime = new Date(c.updatedAt).getTime();
      if (cTime >= startOfToday) {
        today.push(c);
      } else if (cTime >= startOfYesterday) {
        yesterday.push(c);
      } else {
        earlier.push(c);
      }
    }

    return { today, yesterday, earlier };
  };

  const { today, yesterday, earlier } = groupConversations();

  const activeSubObj = (Array.isArray(subjects) ? subjects : []).find((s) => s.id === selectedSubjectId);
  const activeTopics = activeSubObj ? activeSubObj.units.flatMap((u) => u.topics) : [];

  return (
    <DashboardLayout>
      <div className="flex h-[calc(100vh-140px)] gap-4 relative">
        {/* ======================================================== */}
        {/* 1. CHAT HISTORY SIDEBAR                                 */}
        {/* ======================================================== */}
        <div
          className={`w-72 bg-[#0c1222] border border-slate-800 rounded-2xl flex flex-col overflow-hidden transition-all duration-200 z-20 ${
            showMobileHistory
              ? "absolute inset-y-0 left-0 shadow-2xl flex"
              : "hidden md:flex flex-shrink-0"
          }`}
        >
          {/* Sidebar Top: New Chat CTA */}
          <div className="p-3.5 border-b border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-300 font-bold text-xs uppercase tracking-wider">
                <History className="w-3.5 h-3.5 text-purple-400" />
                <span>Chat History</span>
              </div>
              {showMobileHistory && (
                <button
                  type="button"
                  onClick={() => setShowMobileHistory(false)}
                  className="p-1 text-slate-400 hover:text-white md:hidden"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              className="w-full py-2.5 px-3 rounded-xl font-bold text-xs bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-purple-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ New Chat</span>
            </button>
          </div>

          {/* Conversations Scroll Area */}
          <div className="flex-1 overflow-y-auto p-2 space-y-4 text-xs">
            {loadingConversations ? (
              <div className="py-8 text-center text-slate-500 space-y-2">
                <Loader2 className="w-4 h-4 animate-spin mx-auto text-purple-400" />
                <span>Loading history...</span>
              </div>
            ) : conversations.length === 0 ? (
              <div className="py-12 px-4 text-center text-slate-500 space-y-2">
                <MessageSquare className="w-8 h-8 text-slate-700 mx-auto" />
                <p className="font-semibold text-slate-400">No conversations yet.</p>
                <p className="text-[11px] leading-relaxed">
                  Ask your AI Tutor anything about your syllabus or past exam mistakes.
                </p>
              </div>
            ) : (
              <>
                {/* Group: Today */}
                {today.length > 0 && (
                  <div className="space-y-1">
                    <span className="px-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Today
                    </span>
                    {today.map((conv) => renderConversationRow(conv))}
                  </div>
                )}

                {/* Group: Yesterday */}
                {yesterday.length > 0 && (
                  <div className="space-y-1">
                    <span className="px-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Yesterday
                    </span>
                    {yesterday.map((conv) => renderConversationRow(conv))}
                  </div>
                )}

                {/* Group: Earlier */}
                {earlier.length > 0 && (
                  <div className="space-y-1">
                    <span className="px-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Earlier
                    </span>
                    {earlier.map((conv) => renderConversationRow(conv))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. MAIN ACTIVE CHAT VIEWPORT                            */}
        {/* ======================================================== */}
        <div className="flex-1 flex flex-col bg-[#0b101d] border border-slate-800 rounded-2xl overflow-hidden min-w-0">
          {/* Header & Context Bar */}
          <div className="p-3.5 sm:px-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0 bg-slate-900/40">
            <div className="flex items-center gap-2.5">
              {/* Mobile Drawer Trigger */}
              <button
                type="button"
                onClick={() => setShowMobileHistory(true)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white md:hidden"
                title="View Chat History"
              >
                <History className="w-4 h-4 text-purple-400" />
              </button>

              <div className="w-8 h-8 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
                <Bot className="w-4 h-4" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold text-white truncate">
                    {activeConversationId
                      ? conversations.find((c) => c.id === activeConversationId)?.title || "PrepAI Tutor"
                      : "PrepAI Tutor Session"}
                  </h1>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 hidden sm:inline-block">
                    Grounded in Notes
                  </span>
                </div>
              </div>
            </div>

            {/* Context Selector */}
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="text-slate-400 font-medium hidden sm:inline">Context:</span>
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedTopicName("");
                }}
                className="bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none"
              >
                <option value="">All Subjects</option>
                {(Array.isArray(subjects) ? subjects : []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedTopicName}
                onChange={(e) => setSelectedTopicName(e.target.value)}
                className="bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none max-w-[140px] truncate"
              >
                <option value="">All Topics</option>
                {activeTopics.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {loadingMessages ? (
              <div className="py-24 text-center text-slate-500 space-y-2">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-purple-400" />
                <span className="text-xs">Loading conversation messages...</span>
              </div>
            ) : (
              messages.map((m, idx) => {
                const isUser = m.role === "user";

                return (
                  <div
                    key={idx}
                    className={`flex gap-3.5 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-2xl rounded-2xl p-5 space-y-3 ${
                        isUser
                          ? "bg-indigo-600 text-white font-medium shadow-md shadow-indigo-600/20 self-end"
                          : "glass-card border border-slate-800 text-slate-200"
                      }`}
                    >
                      {/* Grounding Status Indicator */}
                      {!isUser && m.citedSources && m.citedSources.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 pb-2 border-b border-slate-800">
                          {m.isGroundedInMaterial ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">
                                Grounded in notes: {m.citedSources.join(", ")}
                              </span>
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                              <span className="text-amber-400">
                                General Knowledge: not found in uploaded study notes
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      {/* Message Content */}
                      <div className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed font-sans">
                        {m.content}
                      </div>

                      {/* Key Takeaways */}
                      {!isUser && m.keyTakeaways && m.keyTakeaways.length > 0 && (
                        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 pt-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">
                            Key Exam Takeaways
                          </span>
                          <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                            {m.keyTakeaways.map((k, kIdx) => (
                              <li key={kIdx}>{k}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    </div>

                    {isUser && (
                      <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {loadingTutor && (
              <div className="flex gap-3.5 justify-start">
                <div className="w-8 h-8 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="glass-card p-4 rounded-2xl flex items-center gap-2 text-xs text-indigo-300">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>Reviewing study notes and generating multi-turn explanation...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 border-t border-slate-800 flex items-center gap-2 bg-slate-900/60 flex-shrink-0">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              placeholder="Ask anything about your syllabus, lecture notes, or past quiz mistakes..."
              className="flex-1 bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
            />

            <button
              onClick={() => handleSend()}
              disabled={!inputQuery.trim() || loadingTutor}
              className="p-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-purple-600/20 disabled:opacity-40 transition-all cursor-pointer"
              title="Send Message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );

  // Helper function to render an individual conversation in the sidebar
  function renderConversationRow(conv: ConversationItem) {
    const isActive = activeConversationId === conv.id;
    const isEditing = editingConvId === conv.id;

    return (
      <div
        key={conv.id}
        onClick={() => !isEditing && handleSelectConversation(conv.id)}
        className={`group p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer select-none ${
          isActive
            ? "bg-purple-950/40 border-purple-500/40 text-purple-200"
            : "bg-slate-900/40 border-transparent hover:bg-slate-900/80 hover:border-slate-800 text-slate-300"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <MessageSquare
            className={`w-3.5 h-3.5 flex-shrink-0 ${
              isActive ? "text-purple-400" : "text-slate-500 group-hover:text-slate-400"
            }`}
          />

          {isEditing ? (
            <div className="flex items-center gap-1 flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveRename(conv.id, e as any);
                  if (e.key === "Escape") setEditingConvId(null);
                }}
                autoFocus
                className="w-full bg-slate-950 border border-purple-500/60 rounded px-1.5 py-0.5 text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={(e) => handleSaveRename(conv.id, e)}
                className="p-0.5 text-emerald-400 hover:text-emerald-300"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingConvId(null);
                }}
                className="p-0.5 text-slate-400 hover:text-slate-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate leading-tight">{conv.title}</p>
              {conv.subjectName && (
                <span className="text-[10px] text-slate-500 block truncate">
                  {conv.subjectName}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Hover Action Buttons */}
        {!isEditing && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => handleStartRename(conv, e)}
              className="p-1 text-slate-500 hover:text-purple-400 rounded transition-colors"
              title="Rename conversation"
            >
              <Edit2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => handleDeleteConversation(conv.id, e)}
              className="p-1 text-slate-500 hover:text-red-400 rounded transition-colors"
              title="Delete conversation"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  }
}
