"use client";

import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  FolderOpen,
  Upload,
  FileText,
  Trash2,
  Zap,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  Plus,
} from "lucide-react";
import Link from "next/link";

interface Material {
  id: string;
  filename: string;
  fileType: string;
  extractedText: string;
  summary?: string;
  createdAt: string;
  subject: { id: string; name: string };
  topic?: { id: string; name: string } | null;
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

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload modal state
  const [showModal, setShowModal] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [uploadMode, setUploadMode] = useState<"file" | "paste">("paste");
  const [title, setTitle] = useState("");
  const [textContent, setTextContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Preview modal
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [matRes, subRes] = await Promise.all([
        fetch("/api/materials"),
        fetch("/api/subjects"),
      ]);

      if (matRes.ok) {
        const matData = await matRes.json();
        setMaterials(matData.materials);
      }
      if (subRes.ok) {
        const subData = await subRes.json();
        setSubjects(subData.subjects);
        if (subData.subjects.length > 0 && !selectedSubject) {
          setSelectedSubject(subData.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Fetch materials error:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedSubject]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      let res;
      if (uploadMode === "file" && file) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("subjectId", selectedSubject);
        if (selectedTopic) formData.append("topicId", selectedTopic);
        res = await fetch("/api/materials", { method: "POST", body: formData });
      } else {
        if (!textContent.trim()) throw new Error("Please enter study notes content.");
        res = await fetch("/api/materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subjectId: selectedSubject,
            topicId: selectedTopic || null,
            title: title || "Lecture Note",
            content: textContent,
          }),
        });
      }

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Upload failed");
      }

      setShowModal(false);
      setTitle("");
      setTextContent("");
      setFile(null);
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error uploading material");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this study material?")) return;
    try {
      const res = await fetch(`/api/materials?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setMaterials((prev) => prev.filter((m) => m.id !== id));
      }
    } catch (err) {
      console.error("Delete material error:", err);
    }
  };

  // Find topics for currently selected subject
  const currentSubObj = subjects.find((s) => s.id === selectedSubject);
  const availableTopics = currentSubObj ? currentSubObj.units.flatMap((u) => u.topics) : [];

  return (
    <DashboardLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Study Material Management
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Upload notes, textbooks, and lecture transcripts to ground AI questions and tutoring.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Upload Study Material</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-slate-800/40" />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-2xl">
          <FolderOpen className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white">No Study Materials Uploaded Yet</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto mt-1 mb-6">
            Attach PDF notes or text summaries to your subjects. The AI tutor and question generator will use them as ground truth!
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30"
          >
            Upload First Note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materials.map((mat) => (
            <div
              key={mat.id}
              className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-4 hover:border-indigo-500/40 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white line-clamp-1">{mat.filename}</h3>
                      <p className="text-[11px] text-slate-400">
                        {new Date(mat.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(mat.id)}
                    className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                    title="Delete Note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {mat.subject.name}
                  </span>
                  {mat.topic && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {mat.topic.name}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-400 mt-3 line-clamp-3 leading-relaxed">
                  {mat.summary || mat.extractedText.slice(0, 160) + "..."}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                <button
                  onClick={() => setPreviewMaterial(mat)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white font-medium cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  <span>Preview Text</span>
                </button>

                <Link
                  href={`/quiz/generate?subjectId=${mat.subject.id}${mat.topic ? `&topicId=${mat.topic.id}` : ""}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-400 hover:text-indigo-300 hover:underline"
                >
                  <Zap className="w-3 h-3" />
                  <span>Generate Questions</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* UPLOAD MATERIAL MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass-card p-6 md:p-8 rounded-2xl shadow-2xl relative border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-1">Add Study Material</h3>
            <p className="text-xs text-slate-400 mb-6">
              Attach course slides, lecture summaries, or exam notes.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleUpload} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => {
                      setSelectedSubject(e.target.value);
                      setSelectedTopic("");
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Topic (Optional)</label>
                  <select
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                  >
                    <option value="">All Topics / General</option>
                    {availableTopics.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Mode switch */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setUploadMode("paste")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    uploadMode === "paste" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Type / Paste Notes
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode("file")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    uploadMode === "file" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Upload File (PDF/TXT)
                </button>
              </div>

              {uploadMode === "paste" ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Note Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Chapter 3 Summary Notes"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Content</label>
                    <textarea
                      rows={6}
                      value={textContent}
                      onChange={(e) => setTextContent(e.target.value)}
                      placeholder="Paste key definitions, formulas, or bullet points..."
                      className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none font-mono leading-relaxed"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Select File</label>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
                  />
                </div>
              )}

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Save Material</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PREVIEW CONTENT MODAL */}
      {previewMaterial && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[80vh] flex flex-col glass-card p-6 md:p-8 rounded-2xl shadow-2xl relative border border-slate-700">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-white">{previewMaterial.filename}</h3>
                <p className="text-xs text-indigo-400">{previewMaterial.subject.name} {previewMaterial.topic && `• ${previewMaterial.topic.name}`}</p>
              </div>
              <button
                onClick={() => setPreviewMaterial(null)}
                className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto my-4 pr-2">
              <pre className="text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
                {previewMaterial.extractedText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
