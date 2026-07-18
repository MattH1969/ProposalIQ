'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Wand2, Save, Loader2, ChevronLeft, ChevronRight,
  Library, Copy, CheckCircle2, AlertCircle, FileEdit, X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Requirement {
  id: string;
  number: number;
  category: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  response: { id: string; content: string; tone: string } | null;
}

interface ContentItem {
  id: string;
  title: string;
  content: string;
  category: string;
}

export function ResponseBuilder({
  requirements,
  selectedRequirement,
  projectId,
  onUpdate,
  onSelectRequirement,
}: {
  requirements: Requirement[];
  selectedRequirement: Requirement | null;
  projectId: string;
  onUpdate: () => void;
  onSelectRequirement: (req: Requirement | null) => void;
}) {
  const [content, setContent] = useState('');
  const [tone, setTone] = useState('formal');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryItems, setLibraryItems] = useState<ContentItem[]>([]);
  const [additionalContext, setAdditionalContext] = useState('');

  useEffect(() => {
    if (selectedRequirement?.response?.content) {
      setContent(selectedRequirement.response.content);
      setTone(selectedRequirement?.response?.tone ?? 'formal');
    } else {
      setContent('');
      setTone('formal');
    }
  }, [selectedRequirement?.id]);

  const fetchLibrary = useCallback(async () => {
    try {
      const res = await fetch('/api/content-library');
      if (res.ok) {
        const data = await res.json();
        setLibraryItems(data ?? []);
      }
    } catch (err: any) {
      console.error('Fetch library error:', err);
    }
  }, []);

  useEffect(() => { fetchLibrary(); }, [fetchLibrary]);

  const handleGenerate = async () => {
    if (!selectedRequirement) return;
    setGenerating(true);
    setContent('');

    try {
      const res = await fetch('/api/ai/generate-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requirementId: selectedRequirement.id,
          tone,
          additionalContext: additionalContext || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data?.error ?? 'Generation failed');
        setGenerating(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) { setGenerating(false); return; }

      const decoder = new TextDecoder();
      let fullText = '';
      let partialRead = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        partialRead += decoder.decode(value, { stream: true });
        let lines = partialRead.split('\n');
        partialRead = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              const delta = parsed?.choices?.[0]?.delta?.content ?? '';
              if (delta) {
                fullText += delta;
                setContent(fullText);
              }
            } catch {
              // Skip
            }
          }
        }
      }

      toast.success('Response generated');
    } catch (err: any) {
      console.error('Generate error:', err);
      toast.error('Failed to generate response');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!selectedRequirement || !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/requirements/${selectedRequirement.id}/response`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, tone }),
      });
      if (res.ok) {
        toast.success('Response saved');
        onUpdate?.();
      } else {
        toast.error('Failed to save');
      }
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!content.trim()) return;
    try {
      const res = await fetch('/api/content-library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedRequirement?.title ?? 'Saved Response',
          content,
          category: selectedRequirement?.category ?? 'General',
          tags: selectedRequirement?.category ?? '',
        }),
      });
      if (res.ok) {
        toast.success('Saved to content library');
        fetchLibrary();
      }
    } catch {
      toast.error('Failed to save to library');
    }
  };

  const navigateReq = (direction: number) => {
    if (!selectedRequirement) {
      if ((requirements ?? []).length > 0) onSelectRequirement?.(requirements[0]);
      return;
    }
    const idx = (requirements ?? []).findIndex((r) => r?.id === selectedRequirement?.id);
    const newIdx = idx + direction;
    if (newIdx >= 0 && newIdx < (requirements ?? []).length) {
      onSelectRequirement?.(requirements[newIdx]);
    }
  };

  const currentIdx = selectedRequirement ? (requirements ?? []).findIndex((r) => r?.id === selectedRequirement?.id) : -1;

  if (!selectedRequirement) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Response Builder</h2>
          <p className="text-sm text-muted-foreground">Select a requirement to start drafting</p>
        </div>
        {(requirements ?? []).length === 0 ? (
          <div className="text-center py-16">
            <FileEdit className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
            <p className="text-muted-foreground">No requirements to respond to</p>
          </div>
        ) : (
          <div className="grid gap-2">
            {(requirements ?? []).map((req) => (
              <button
                key={req?.id}
                onClick={() => onSelectRequirement?.(req)}
                className="flex items-center gap-3 bg-card rounded-xl p-4 text-left hover:bg-accent/30 transition-colors"
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                <span className="font-mono text-xs text-muted-foreground">#{req?.number ?? 0}</span>
                <span className="flex-1 font-medium">{req?.title ?? 'Untitled'}</span>
                <span className={cn(
                  'text-xs px-2 py-0.5 rounded-full',
                  req?.status === 'completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                  req?.status === 'in_progress' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                  'bg-muted text-muted-foreground'
                )}>
                  {(req?.status ?? 'not_started').replace('_', ' ')}
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => onSelectRequirement?.(null)} className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-semibold">#{selectedRequirement?.number ?? 0}: {selectedRequirement?.title ?? 'Untitled'}</h2>
            <p className="text-xs text-muted-foreground">{selectedRequirement?.category ?? ''} • {selectedRequirement?.priority ?? 'medium'} priority</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigateReq(-1)} disabled={currentIdx <= 0} className="p-2 rounded-lg hover:bg-muted transition-colors disabled:opacity-30">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-muted-foreground font-mono">{currentIdx + 1}/{(requirements ?? []).length}</span>
          <button onClick={() => navigateReq(1)} disabled={currentIdx >= (requirements ?? []).length - 1} className="p-2 rounded-lg hover:bg-muted transition-colors disabled:opacity-30">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Requirement description */}
      <div className="bg-accent/30 rounded-xl p-4">
        <p className="text-sm font-medium mb-1">Requirement</p>
        <p className="text-sm text-muted-foreground">{selectedRequirement?.description ?? ''}</p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">Tone:</label>
          {['formal', 'conversational', 'technical'].map((t) => (
            <button
              key={t}
              onClick={() => setTone(t)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize',
                tone === t ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <button
          onClick={() => setShowLibrary(!showLibrary)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <Library className="h-3.5 w-3.5" />
          Content Library
        </button>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-1.5 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          {generating ? 'Generating...' : 'AI Generate'}
        </button>
      </div>

      {/* Additional context */}
      <div>
        <label className="text-sm text-muted-foreground">Additional context for AI (optional)</label>
        <input
          type="text"
          value={additionalContext}
          onChange={(e) => setAdditionalContext(e.target.value)}
          className="w-full px-4 py-2 bg-card border border-input rounded-lg text-sm mt-1 focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="e.g. Highlight our 5 years of experience, mention ISO certification..."
        />
      </div>

      {/* Content library sidebar */}
      {showLibrary && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-card rounded-xl p-4 border border-input"
        >
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium">Content Library</p>
            <button onClick={() => setShowLibrary(false)} className="p-1 rounded hover:bg-muted"><X className="h-4 w-4" /></button>
          </div>
          {(libraryItems ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No saved content yet</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(libraryItems ?? []).map((item) => (
                <div key={item?.id} className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium">{item?.title ?? 'Untitled'}</p>
                    <button
                      onClick={() => {
                        setContent((prev) => prev + (prev ? '\n\n' : '') + (item?.content ?? ''));
                        toast.success('Content inserted');
                      }}
                      className="text-xs text-primary hover:underline"
                    >
                      Insert
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{item?.content ?? ''}</p>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Editor */}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="w-full h-64 px-4 py-3 bg-card border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-y"
        placeholder="Write your response here or use AI to generate one..."
      />

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving || !content.trim()}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-6 py-2.5 rounded-lg font-medium text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Response
        </button>
        <button
          onClick={handleSaveToLibrary}
          disabled={!content.trim()}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm bg-muted hover:bg-muted/80 transition-colors disabled:opacity-50"
        >
          <Library className="h-4 w-4" />
          Save to Library
        </button>
        <button
          onClick={() => { navigator?.clipboard?.writeText?.(content); toast.success('Copied'); }}
          disabled={!content.trim()}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm bg-muted hover:bg-muted/80 transition-colors disabled:opacity-50"
        >
          <Copy className="h-4 w-4" />
          Copy
        </button>
      </div>
    </div>
  );
}
