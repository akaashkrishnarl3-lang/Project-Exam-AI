"use client";

import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  BookOpen,
  Plus,
  Calendar,
  Clock,
  Trash2,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Zap,
  Upload,
  AlertCircle,
  Loader2,
  Check,
} from "lucide-react";
import Link from "next/link";
import SyllabusImportModal from "@/components/SyllabusImportModal";

interface Topic {
  id: string;
  name: string;
  description?: string;
}

interface Unit {
  id: string;
  name: string;
  order: number;
  topics: Topic[];
}

interface Subject {
  id: string;
  name: string;
  description?: string;
  examDate?: string;
  daysRemaining?: number | null;
  dailyStudyMinutes: number;
  targetScore: number;
  unitsCount: number;
  topicsCount: number;
  materialsCount: number;
  units?: Unit[];
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);

  // New Subject Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [newSubName, setNewSubName] = useState("");
  const [newSubDesc, setNewSubDesc] = useState("");
  const [newSubExamDate, setNewSubExamDate] = useState("");
  const [newSubStudyMins, setNewSubStudyMins] = useState("60");
  const [newSubTarget, setNewSubTarget] = useState("85");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Add Unit / Topic state
  const [activeUnitInput, setActiveUnitInput] = useState<string | null>(null);
  const [newUnitName, setNewUnitName] = useState("");
  const [activeTopicInput, setActiveTopicInput] = useState<{ unitId: string; subjectId: string } | null>(null);
  const [newTopicName, setNewTopicName] = useState("");

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await fetch("/api/subjects");
      if (res.ok) {
        const data = await res.json();
        setSubjects(data.subjects);
        if (data.subjects.length > 0 && !expandedSubject) {
          setExpandedSubject(data.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Fetch subjects error:", err);
    } finally {
      setLoading(false);
    }
  }, [expandedSubject]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSubName,
          description: newSubDesc,
          examDate: newSubExamDate || null,
          dailyStudyMinutes: parseInt(newSubStudyMins) || 60,
          targetScore: parseInt(newSubTarget) || 85,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to create subject");
      }

      setShowAddModal(false);
      setNewSubName("");
      setNewSubDesc("");
      setNewSubExamDate("");
      fetchSubjects();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error creating subject");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubject = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}" and all its syllabus units, questions, and materials?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/subjects/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSubjects((prev) => prev.filter((s) => s.id !== id));
      }
    } catch (err) {
      console.error("Delete subject error:", err);
    }
  };

  const handleAddUnit = async (subjectId: string) => {
    if (!newUnitName.trim()) return;

    try {
      const res = await fetch(`/api/subjects/${subjectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addUnit: { name: newUnitName.trim() } }),
      });

      if (res.ok) {
        setNewUnitName("");
        setActiveUnitInput(null);
        fetchSubjects();
      }
    } catch (err) {
      console.error("Add unit error:", err);
    }
  };

  const handleAddTopic = async (subjectId: string, unitId: string) => {
    if (!newTopicName.trim()) return;

    try {
      const res = await fetch(`/api/subjects/${subjectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addTopic: { unitId, name: newTopicName.trim() } }),
      });

      if (res.ok) {
        setNewTopicName("");
        setActiveTopicInput(null);
        fetchSubjects();
      }
    } catch (err) {
      console.error("Add topic error:", err);
    }
  };

  return (
    <DashboardLayout>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Subject Management
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Organize your subjects, exam schedules, units, and hierarchical topics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>AI Syllabus Import</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Subject</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-800/40" />
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-2xl">
          <BookOpen className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white">No Subjects Created Yet</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto mt-1 mb-6">
            Get started by adding your first subject or importing a full syllabus document with our AI extractor.
          </p>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => setShowAddModal(true)}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 cursor-pointer"
            >
              Add Subject Manually
            </button>
            <button
              onClick={() => setShowImportModal(true)}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Syllabus PDF</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {subjects.map((sub) => {
            const isExpanded = expandedSubject === sub.id;

            return (
              <div
                key={sub.id}
                className="glass-card rounded-2xl transition-all border border-slate-800/80 overflow-hidden"
              >
                {/* Subject Header Bar */}
                <div
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-800/30 transition-colors"
                  onClick={() => setExpandedSubject(isExpanded ? null : sub.id)}
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <button className="p-1 rounded-md text-slate-400 mt-0.5 sm:mt-0">
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-indigo-400" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <span>{sub.name}</span>
                        {sub.daysRemaining !== null && sub.daysRemaining !== undefined && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {sub.daysRemaining} days left
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{sub.description || "No description provided."}</p>
                    </div>
                  </div>

                  {/* Quick stats and actions */}
                  <div className="flex items-center gap-3 sm:gap-6 text-xs text-slate-400 self-end sm:self-auto">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      <span>{sub.dailyStudyMinutes} mins/day</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                      <span>{sub.topicsCount} Topics</span>
                    </div>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/quiz/generate?subjectId=${sub.id}`}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1"
                      >
                        <Zap className="w-3 h-3" />
                        <span>Quiz</span>
                      </Link>

                      <button
                        onClick={() => handleDeleteSubject(sub.id, sub.name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Collapsible Units & Topics Tree */}
                {isExpanded && (
                  <div className="px-5 pb-6 pt-2 border-t border-slate-800/60 bg-slate-900/30">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        Units & Topics Structure
                      </span>
                      <button
                        onClick={() => setActiveUnitInput(sub.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:underline cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        <span>Add Unit</span>
                      </button>
                    </div>

                    {/* Inline add unit form */}
                    {activeUnitInput === sub.id && (
                      <div className="mb-4 p-3 rounded-xl bg-slate-900/90 border border-indigo-500/30 flex items-center gap-3">
                        <input
                          type="text"
                          value={newUnitName}
                          onChange={(e) => setNewUnitName(e.target.value)}
                          placeholder="e.g. Unit 3: Advanced Algorithms"
                          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-indigo-500"
                        />
                        <button
                          onClick={() => handleAddUnit(sub.id)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => {
                            setActiveUnitInput(null);
                            setNewUnitName("");
                          }}
                          className="px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    <div className="space-y-3">
                      {sub.units && sub.units.length > 0 ? (
                        sub.units.map((unit) => (
                          <div
                            key={unit.id}
                            className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="text-xs font-bold text-slate-200">
                                {unit.name}
                              </h4>
                              <button
                                onClick={() => setActiveTopicInput({ unitId: unit.id, subjectId: sub.id })}
                                className="text-[11px] font-semibold text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Topic</span>
                              </button>
                            </div>

                            {/* Inline add topic input */}
                            {activeTopicInput?.unitId === unit.id && (
                              <div className="my-2 p-2.5 rounded-lg bg-slate-800/90 border border-indigo-500/30 flex items-center gap-2">
                                <input
                                  type="text"
                                  value={newTopicName}
                                  onChange={(e) => setNewTopicName(e.target.value)}
                                  placeholder="New Topic Name (e.g. Dijkstra's Algorithm)"
                                  className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-100 outline-none focus:border-indigo-500"
                                />
                                <button
                                  onClick={() => handleAddTopic(sub.id, unit.id)}
                                  className="px-2.5 py-1 rounded bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500"
                                >
                                  Add
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveTopicInput(null);
                                    setNewTopicName("");
                                  }}
                                  className="text-xs text-slate-400 hover:text-white px-1"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}

                            {unit.topics.length === 0 ? (
                              <p className="text-[11px] text-slate-500 italic">No topics in this unit yet.</p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mt-2">
                                {unit.topics.map((top) => (
                                  <div
                                    key={top.id}
                                    className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 flex items-center justify-between group/topic"
                                  >
                                    <span className="text-xs text-slate-300 font-medium truncate">
                                      {top.name}
                                    </span>
                                    <Link
                                      href={`/quiz/generate?subjectId=${sub.id}&topicId=${top.id}`}
                                      className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold opacity-0 group-hover/topic:opacity-100 transition-opacity ml-2 flex-shrink-0"
                                    >
                                      Test &rarr;
                                    </Link>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-500 italic">No units registered yet.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE SUBJECT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass-card p-6 md:p-8 rounded-2xl shadow-2xl relative border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-1">Add New Subject</h3>
            <p className="text-xs text-slate-400 mb-6">
              Define course parameters, target score, and upcoming examination date.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject Name</label>
                <input
                  type="text"
                  required
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="e.g. Operating Systems"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={newSubDesc}
                  onChange={(e) => setNewSubDesc(e.target.value)}
                  placeholder="Course goals, textbook references, or scope..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Exam Date</label>
                  <input
                    type="date"
                    value={newSubExamDate}
                    onChange={(e) => setNewSubExamDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Score (%)</label>
                  <input
                    type="number"
                    min="50"
                    max="100"
                    value={newSubTarget}
                    onChange={(e) => setNewSubTarget(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Daily Study Time (Minutes)</label>
                <input
                  type="number"
                  min="15"
                  max="360"
                  step="15"
                  value={newSubStudyMins}
                  onChange={(e) => setNewSubStudyMins(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Subject</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SYLLABUS PDF IMPORT MODAL */}
      <SyllabusImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={fetchSubjects}
        existingSubjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
      />
    </DashboardLayout>
  );
}
