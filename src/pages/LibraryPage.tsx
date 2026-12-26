import React, { useMemo, useState } from 'react';
import { BookOpen, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  Modal,
  PageMeta,
} from '../components/ui/Primitives';
import { useGrantStore } from '../store/useGrantStore';
import type { AnswerLibraryItem } from '../types/grantpilot';

export const LibraryPage: React.FC = () => {
  const { state, permissions, addLibraryItem, updateLibraryItem, deleteLibraryItem } =
    useGrantStore();
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnswerLibraryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnswerLibraryItem | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Organization');
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');

  const allTags = useMemo(() => {
    const s = new Set<string>();
    state.library.forEach((item) => item.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [state.library]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.library
      .filter((i) => (activeTag === 'ALL' ? true : i.tags.includes(activeTag)))
      .filter((i) =>
        !q
          ? true
          : i.title.toLowerCase().includes(q) ||
            i.content.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q) ||
            i.tags.some((t) => t.toLowerCase().includes(q))
      );
  }, [state.library, search, activeTag]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('Organization');
    setTagsText('');
    setContent('');
    setModalOpen(true);
  };

  const openEdit = (item: AnswerLibraryItem) => {
    setEditing(item);
    setTitle(item.title);
    setCategory(item.category);
    setTagsText(item.tags.join(', '));
    setContent(item.content);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (editing) {
      updateLibraryItem(editing.id, { title: title.trim(), category, tags, content: content.trim() });
    } else {
      addLibraryItem({ title: title.trim(), category, tags, content: content.trim() });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageMeta
        title="Answer Library — GrantPilot"
        description="Reusable approved answers with versioned snapshots for proposal drafting."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">Answer Library</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {state.library.length} approved reusable answers · Editing an answer creates a new version and never alters already-approved proposal sections.
          </p>
        </div>
        <Button onClick={openAdd} disabled={!permissions.canEditLibrary} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Add answer
        </Button>
      </div>

      <GlassCard className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search answers, tags, or topics..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-[9px] border border-ink/15 bg-white text-sm"
          />
        </div>
        <select
          aria-label="Filter by tag"
          value={activeTag}
          onChange={(e) => setActiveTag(e.target.value)}
          className="min-h-[42px] px-3 rounded-[9px] border border-ink/15 bg-white text-sm"
        >
          <option value="ALL">All tags</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No answers found"
          description="Try clearing your search or tag filter."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setActiveTag('ALL');
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <GlassCard key={item.id} className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <Badge tone="teal">{item.category}</Badge>
                    <Badge tone="neutral" className="tabular">v{item.version}</Badge>
                  </div>
                  <h2 className="text-base font-semibold text-ink">{item.title}</h2>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${item.title}`}
                    disabled={!permissions.canEditLibrary}
                    onClick={() => openEdit(item)}
                    className="touch-target flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-ink/5 disabled:opacity-40"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    disabled={!permissions.canEditLibrary}
                    onClick={() => setDeleteTarget(item)}
                    className="touch-target flex items-center justify-center rounded-lg text-ink-muted hover:text-status-danger hover:bg-status-danger-bg disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-ink-muted leading-relaxed flex-1">{item.content}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-ink/10">
                <div className="flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <Badge key={tag} tone="neutral">
                      #{tag}
                    </Badge>
                  ))}
                </div>
                <span className="text-[11px] text-ink-subtle">Approved by {item.approvedBy}</span>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit library answer' : 'Add reusable answer'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {editing && (
            <p className="text-xs text-status-info bg-status-info-bg border border-status-info/20 rounded-lg p-2.5">
              Saving bumps this entry to v{editing.version + 1}. Sections already approved with v{editing.version} stay unchanged.
            </p>
          )}
          <div>
            <label htmlFor="lib-title" className="block text-xs font-medium text-ink mb-1">
              Title
            </label>
            <input
              id="lib-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lib-cat" className="block text-xs font-medium text-ink mb-1">
                Category
              </label>
              <input
                id="lib-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm"
              />
            </div>
            <div>
              <label htmlFor="lib-tags" className="block text-xs font-medium text-ink mb-1">
                Tags (comma separated)
              </label>
              <input
                id="lib-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="safeguarding, policy, psea"
                className="w-full min-h-[42px] px-3 rounded-[9px] border border-ink/15 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="lib-content" className="block text-xs font-medium text-ink mb-1">
              Approved answer text
            </label>
            <textarea
              id="lib-content"
              required
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full p-3 rounded-[9px] border border-ink/15 text-sm leading-relaxed"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save new version' : 'Save answer'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete library answer?"
        description={`Remove "${deleteTarget?.title}" from the Answer Library? Existing snapshots already inserted into proposals are unaffected.`}
        confirmLabel="Delete answer"
        onConfirm={() => {
          if (deleteTarget) deleteLibraryItem(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
