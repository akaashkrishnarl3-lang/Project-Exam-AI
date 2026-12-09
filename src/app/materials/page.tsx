"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Eye,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";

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

  const [showModal, setShowModal] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [uploadMode, setUploadMode] = useState<"file" | "paste">("paste");
  const [title, setTitle] = useState("");
  const [textContent, setTextContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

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
        if (subData.subjects.length > 0) {
          setSelectedSubject((prev) => prev || subData.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Fetch materials error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [matRes, subRes] = await Promise.all([
          fetch("/api/materials"),
          fetch("/api/subjects"),
        ]);

        if (!cancelled && matRes.ok) {
          const matData = await matRes.json();
          setMaterials(matData.materials);
        }
        if (!cancelled && subRes.ok) {
          const subData = await subRes.json();
          setSubjects(subData.subjects);
          if (subData.subjects.length > 0) {
            setSelectedSubject((prev) => prev || subData.subjects[0].id);
          }
        }
      } catch (err) {
        console.error("Fetch materials error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      let res: Response;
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

  const currentSubObj = subjects.find((s) => s.id === selectedSubject);
  const availableTopics = currentSubObj ? currentSubObj.units.flatMap((u) => u.topics) : [];

  return (
    <DashboardLayout>
      <PageHeader
        title="Study Materials"
        description="Upload lecture notes, textbooks, and transcripts to ground AI quizzes and tutoring."
        actions={
          <Button onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Upload Study Material</span>
          </Button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No Study Materials Uploaded Yet"
          description="Attach PDF notes or text summaries to your subjects so Achievex can generate grounded questions and cited tutor explanations."
          action={<Button onClick={() => setShowModal(true)}>Upload First Note</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materials.map((mat) => (
            <Card key={mat.id} interactive className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-brand-soft text-brand flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-ink truncate">{mat.filename}</h3>
                      <p className="text-xs text-ink-muted">
                        {new Date(mat.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(mat.id)}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer focus-ring"
                    title="Delete Note"
                    aria-label={`Delete ${mat.filename}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  <Badge variant="accent">{mat.subject.name}</Badge>
                  {mat.topic && <Badge variant="neutral">{mat.topic.name}</Badge>}
                </div>

                <p className="text-xs text-ink-muted mt-3 line-clamp-3 leading-relaxed">
                  {mat.summary || `${mat.extractedText.slice(0, 160)}...`}
                </p>
              </div>

              <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMaterial(mat)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Preview Text</span>
                </button>

                <Link
                  href={`/quiz/generate?subjectId=${mat.subject.id}${
                    mat.topic ? `&topicId=${mat.topic.id}` : ""
                  }`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Generate Quiz</span>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Material Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Add Study Material"
        subtitle="Attach course slides, lecture summaries, or reference notes."
      >
        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mat-subject" className="block text-xs font-medium text-ink mb-1.5">
                Subject
              </label>
              <Select
                id="mat-subject"
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setSelectedTopic("");
                }}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="mat-topic" className="block text-xs font-medium text-ink mb-1.5">
                Topic (Optional)
              </label>
              <Select
                id="mat-topic"
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
              >
                <option value="">All Topics / General</option>
                {availableTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-line">
            <button
              type="button"
              onClick={() => setUploadMode("paste")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                uploadMode === "paste" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
              }`}
            >
              Type / Paste Notes
            </button>
            <button
              type="button"
              onClick={() => setUploadMode("file")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                uploadMode === "file" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
              }`}
            >
              Upload File (PDF/DOCX/TXT/Image)
            </button>
          </div>

          {uploadMode === "paste" ? (
            <>
              <div>
                <label htmlFor="mat-title" className="block text-xs font-medium text-ink mb-1.5">
                  Note Title
                </label>
                <Input
                  id="mat-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Chapter 3 Summary Notes"
                />
              </div>

              <div>
                <label htmlFor="mat-content" className="block text-xs font-medium text-ink mb-1.5">
                  Content
                </label>
                <Textarea
                  id="mat-content"
                  rows={6}
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="Paste key definitions, formulas, or lecture notes..."
                  className="font-mono text-xs"
                />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="mat-file" className="block text-xs font-medium text-ink mb-1.5">
                Select File
              </label>
              <input
                id="mat-file"
                type="file"
                accept=".pdf,.docx,.doc,.txt,.md,.markdown,.pptx,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-ink-muted file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-line file:text-xs file:font-medium file:bg-surface-secondary file:text-ink hover:file:bg-line cursor-pointer"
              />
            </div>
          )}

          <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploading}>
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Save Material</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Preview Material Modal */}
      <Modal
        isOpen={Boolean(previewMaterial)}
        onClose={() => setPreviewMaterial(null)}
        title={previewMaterial?.filename || "Material Preview"}
        subtitle={
          previewMaterial
            ? `${previewMaterial.subject.name}${
                previewMaterial.topic ? ` • ${previewMaterial.topic.name}` : ""
              }`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        <pre className="text-xs font-mono text-ink whitespace-pre-wrap leading-relaxed bg-surface-secondary p-4 rounded-xl border border-line">
          {previewMaterial?.extractedText}
        </pre>
      </Modal>
    </DashboardLayout>
  );
}
