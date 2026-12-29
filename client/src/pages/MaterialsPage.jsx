import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  Sparkles,
  Trash2,
  Search,
  Edit3,
  BookOpen,
  Lightbulb,
  List,
} from 'lucide-react';
import { api } from '../lib/apiClient';
import { useToast } from '../context/ToastContext';
import { formatBytes } from '../lib/validators';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSpinner,
  Modal,
  Select,
  Textarea,
} from '../components/ui';

export function MaterialsPage() {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [materials, setMaterials] = useState([]);
  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubjectId, setUploadSubjectId] = useState('');
  const [generatingId, setGeneratingId] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeNote, setActiveNote] = useState(null);

  const [editingNote, setEditingNote] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', summary: '', conceptsText: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [matRes, notesRes, subjRes] = await Promise.all([
        api.get('/materials'),
        api.get('/notes'),
        api.get('/subjects'),
      ]);
      setMaterials(matRes.materials || []);
      const fetchedNotes = notesRes.notes || [];
      setNotes(fetchedNotes);
      setSubjects(subjRes.subjects || []);
      setActiveNote((prev) =>
        prev ? fetchedNotes.find((n) => n.id === prev.id) || fetchedNotes[0] || null : fetchedNotes[0] || null
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFileUpload = async (file) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.txt')) {
      toast.error('Only .pdf and .txt files are supported.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File exceeds the 10 MB size limit.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    if (uploadTitle.trim()) formData.append('title', uploadTitle.trim());
    if (uploadSubjectId) formData.append('subject_id', uploadSubjectId);

    setUploading(true);
    try {
      const res = await api.upload('/materials', formData);
      toast.success(
        `Uploaded "${res.material.title}" (${res.extracted_char_count.toLocaleString()} chars extracted)!`
      );
      setUploadTitle('');
      setUploadSubjectId('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateNotes = async (material) => {
    setGeneratingId(material.id);
    try {
      const res = await api.post('/notes', {
        material_id: material.id,
        subject_id: material.subject_id || null,
      });
      toast.success('Smart notes generated with Gemini AI!');
      setNotes((prev) => [res.note, ...prev]);
      setActiveNote(res.note);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGeneratingId(null);
    }
  };

  const openEditNote = (note) => {
    setEditingNote(note);
    setEditForm({
      title: note.title,
      summary: note.summary,
      conceptsText: (note.key_concepts || []).join('\n'),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingNote) return;
    setSavingEdit(true);
    try {
      const concepts = editForm.conceptsText
        .split('\n')
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await api.patch(`/notes/${editingNote.id}`, {
        title: editForm.title.trim(),
        summary: editForm.summary.trim(),
        key_concepts: concepts,
      });
      setNotes((prev) => prev.map((n) => (n.id === res.note.id ? res.note : n)));
      setActiveNote(res.note);
      setEditingNote(null);
      toast.success('Smart note updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'material') {
        await api.delete(`/materials/${deleteTarget.item.id}`);
        toast.success('Material deleted.');
      } else {
        await api.delete(`/notes/${deleteTarget.item.id}`);
        toast.success('Note deleted.');
        if (activeNote?.id === deleteTarget.item.id) setActiveNote(null);
      }
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const filteredNotes = notes.filter((n) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      n.title.toLowerCase().includes(q) ||
      n.summary.toLowerCase().includes(q) ||
      (n.key_concepts || []).some((c) => String(c).toLowerCase().includes(q))
    );
  });

  if (loading) return <LoadingSpinner label="Loading study materials and notes..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
          Materials & Smart Notes
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
          Upload PDF or TXT study materials and convert them into structured revision notes.
        </p>
      </div>

      {/* Upload Section */}
      <Card className="p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <Input
            id="upload-title"
            label="Custom Title (optional)"
            placeholder="e.g. Microeconomics Lecture 5"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
          />
          <Select
            id="upload-subject"
            label="Assign Subject (optional)"
            value={uploadSubjectId}
            onChange={(e) => setUploadSubjectId(e.target.value)}
          >
            <option value="">General</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            handleFileUpload(dropped);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
            dragActive
              ? 'border-[#3B82F6] bg-[#EFF6FF] dark:bg-blue-950/40'
              : 'border-[#E7E2DA] dark:border-[#334155] bg-[#FAF8F5] dark:bg-[#0B1120] hover:border-[#60A5FA]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files?.[0])}
          />
          <UploadCloud className="w-10 h-10 text-[#3B82F6] dark:text-[#60A5FA] mx-auto mb-2.5" />
          <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            {uploading ? 'Uploading and extracting text...' : 'Click or drag & drop PDF / TXT file here'}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
            Maximum file size: 10 MB · Text is extracted server-side for AI grounding
          </p>
        </div>
      </Card>

      {/* Materials Library */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Uploaded Library ({materials.length})
          </h3>
        </div>
        {materials.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No materials uploaded yet"
            description="Upload a lecture PDF or TXT file above to generate smart notes, quizzes, and flashcards."
          />
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {materials.map((mat) => (
              <div
                key={mat.id}
                className="rounded-2xl border border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5]/70 dark:bg-[#0B1120]/70 p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#3B82F6] dark:text-[#60A5FA] flex items-center justify-center shrink-0 uppercase text-xs font-extrabold">
                    {mat.file_type}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {mat.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                      {mat.file_name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {mat.subjects && <Badge tone="neutral">{mat.subjects.name}</Badge>}
                      <Badge tone="blue">{formatBytes(mat.file_size_bytes)}</Badge>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    loading={generatingId === mat.id}
                    onClick={() => handleGenerateNotes(mat)}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Notes
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setDeleteTarget({ type: 'material', item: mat })}
                    aria-label="Delete material"
                  >
                    <Trash2 className="w-4 h-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Saved Smart Notes Viewer */}
      <div className="grid xl:grid-cols-3 gap-5">
        <Card className="p-5 flex flex-col gap-3 max-h-[680px]">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Saved Notes ({filteredNotes.length})
            </h3>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search notes or concepts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] dark:border-[#334155] bg-[#FAF8F5] dark:bg-[#0B1120] pl-9 pr-3 py-2 text-xs text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/50"
            />
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredNotes.length === 0 ? (
              <p className="text-xs text-center text-[#64748B] py-10">
                No smart notes yet. Click "Generate Notes" on any uploaded material.
              </p>
            ) : (
              filteredNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setActiveNote(note)}
                  className={`w-full text-left rounded-xl border p-3.5 transition ${
                    activeNote?.id === note.id
                      ? 'border-[#3B82F6] bg-[#EFF6FF] dark:bg-blue-950/50'
                      : 'border-[#E7E2DA] dark:border-[#1E293B] hover:bg-[#FAF8F5] dark:hover:bg-[#1E293B]/60'
                  }`}
                >
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {note.title}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-2 mt-1">
                    {note.summary}
                  </p>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card className="xl:col-span-2 p-6 min-h-[420px]">
          {!activeNote ? (
            <EmptyState
              icon={BookOpen}
              title="Select a smart note to read"
              description="Generate notes from your uploaded PDF/TXT files and revisit structured summaries, key concepts, and definitions here."
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E7E2DA] dark:border-[#1E293B] pb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {activeNote.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {activeNote.subjects && <Badge tone="blue">{activeNote.subjects.name}</Badge>}
                    {activeNote.study_materials && (
                      <Badge tone="neutral">{activeNote.study_materials.title}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => openEditNote(activeNote)}>
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="dangerOutline"
                    size="sm"
                    onClick={() => setDeleteTarget({ type: 'note', item: activeNote })}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </Button>
                </div>
              </div>

              {/* Quick Revision Summary */}
              <div className="rounded-2xl bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-900/60 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#93C5FD] mb-1.5">
                  Quick Revision Summary
                </h4>
                <p className="text-sm text-[#1E293B] dark:text-[#E2E8F0] leading-relaxed">
                  {activeNote.summary}
                </p>
              </div>

              {/* Key Concepts */}
              {activeNote.key_concepts?.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2 mb-2.5">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    Key Concepts
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {activeNote.key_concepts.map((c, idx) => (
                      <Badge key={idx} tone="neutral" className="py-1 px-3">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Definitions */}
              {activeNote.definitions?.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2 mb-2.5">
                    <BookOpen className="w-4 h-4 text-[#3B82F6]" />
                    Key Definitions
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {activeNote.definitions.map((d, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] p-3.5"
                      >
                        <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {d.term}
                        </p>
                        <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1 leading-relaxed">
                          {d.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Structured Sections */}
              {activeNote.structured_notes?.length > 0 && (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2">
                    <List className="w-4 h-4 text-emerald-500" />
                    Structured Notes
                  </h4>
                  {activeNote.structured_notes.map((sec, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] p-4 space-y-2"
                    >
                      <h5 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {sec.heading}
                      </h5>
                      <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#334155] dark:text-[#CBD5E1]">
                        {(sec.bullets || []).map((b, bIdx) => (
                          <li key={bIdx} className="leading-relaxed">
                            {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Note Editor Modal */}
      <Modal
        open={Boolean(editingNote)}
        onClose={() => setEditingNote(null)}
        title="Edit Smart Note"
        description="Customize the title, summary, or key concepts for your revision."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            id="edit-note-title"
            label="Title"
            value={editForm.title}
            onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
            required
          />
          <Textarea
            id="edit-note-summary"
            label="Quick Revision Summary"
            rows={4}
            value={editForm.summary}
            onChange={(e) => setEditForm((p) => ({ ...p, summary: e.target.value }))}
            required
          />
          <Textarea
            id="edit-note-concepts"
            label="Key Concepts (one per line)"
            rows={5}
            value={editForm.conceptsText}
            onChange={(e) => setEditForm((p) => ({ ...p, conceptsText: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setEditingNote(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={deleteTarget?.type === 'material' ? 'Delete Study Material' : 'Delete Smart Note'}
        message={
          deleteTarget?.type === 'material'
            ? `Delete "${deleteTarget.item.title}"? Associated smart notes linked to this material will also be removed.`
            : `Delete the smart note "${deleteTarget?.item?.title}"?`
        }
      />
    </div>
  );
}
