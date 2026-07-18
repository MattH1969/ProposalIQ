'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Upload, Brain, FileText, CheckCircle2, Clock,
  AlertCircle, Loader2, Trash2, Download, ChevronDown, ChevronRight,
  FileUp, File, X
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { RequirementsList } from './requirements-list';
import { ResponseBuilder } from './response-builder';

interface Document {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  extractedText: string | null;
  createdAt: string;
}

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

interface Project {
  id: string;
  name: string;
  clientName: string;
  description: string | null;
  rfpDeadline: string | null;
  status: string;
  documents: Document[];
  requirements: Requirement[];
}

type Tab = 'documents' | 'requirements' | 'responses' | 'export';

export function ProjectDetailClient({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('documents');
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState<string | null>(null);
  const [extractingReqs, setExtractingReqs] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  const [selectedReq, setSelectedReq] = useState<Requirement | null>(null);
  const [exporting, setExporting] = useState(false);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setProject(data);
      }
    } catch (err: any) {
      console.error('Fetch project error:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target?.files;
    if (!files?.length) return;

    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;

        // Get presigned URL
        const presignedRes = await fetch('/api/upload/presigned', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            contentType: file.type || 'application/octet-stream',
            isPublic: false,
          }),
        });

        if (!presignedRes.ok) {
          toast.error(`Failed to get upload URL for ${file.name}`);
          continue;
        }

        const { uploadUrl, cloud_storage_path } = await presignedRes.json();

        // Check signed headers for content-disposition
        const urlObj = new URL(uploadUrl);
        const signedHeaders = urlObj.searchParams.get('X-Amz-SignedHeaders') ?? '';
        const headers: Record<string, string> = {
          'Content-Type': file.type || 'application/octet-stream',
        };
        if (signedHeaders.includes('content-disposition')) {
          headers['Content-Disposition'] = 'attachment';
        }

        // Upload to S3
        const uploadRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers,
          body: file,
        });

        if (!uploadRes.ok) {
          toast.error(`Failed to upload ${file.name}`);
          continue;
        }

        // Save document record
        await fetch('/api/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type || 'application/octet-stream',
            fileSize: file.size,
            cloudStoragePath: cloud_storage_path,
            isPublic: false,
            projectId,
          }),
        });

        toast.success(`${file.name} uploaded`);
      }
      fetchProject();
    } catch (err: any) {
      console.error('Upload error:', err);
      toast.error('Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleExtractText = async (docId: string) => {
    setExtracting(docId);
    try {
      const res = await fetch(`/api/documents/${docId}/extract`, { method: 'POST' });
      if (res.ok) {
        toast.success('Text extracted successfully');
        fetchProject();
      } else {
        const data = await res.json();
        toast.error(data?.error ?? 'Extraction failed');
      }
    } catch {
      toast.error('Text extraction failed');
    } finally {
      setExtracting(null);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    if (!confirm('Delete this document?')) return;
    try {
      await fetch(`/api/documents/${docId}`, { method: 'DELETE' });
      toast.success('Document deleted');
      fetchProject();
    } catch {
      toast.error('Failed to delete document');
    }
  };

  const handleExtractRequirements = async () => {
    setExtractingReqs(true);
    setExtractProgress(0);
    try {
      const res = await fetch('/api/ai/extract-requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data?.error ?? 'Extraction failed');
        setExtractingReqs(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        toast.error('No response stream');
        setExtractingReqs(false);
        return;
      }

      const decoder = new TextDecoder();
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
            try {
              const parsed = JSON.parse(data);
              if (parsed?.status === 'processing') {
                setExtractProgress((prev) => Math.min(prev + 2, 95));
              } else if (parsed?.status === 'completed') {
                setExtractProgress(100);
                toast.success(`Extracted ${(parsed?.result ?? []).length} requirements`);
                fetchProject();
                setActiveTab('requirements');
              } else if (parsed?.status === 'error') {
                toast.error(parsed?.message ?? 'Extraction failed');
              }
            } catch {
              // Skip
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Extract requirements error:', err);
      toast.error('Failed to extract requirements');
    } finally {
      setExtractingReqs(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'docx') => {
    setExporting(true);
    try {
      const res = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, format }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data?.error ?? 'Export failed');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(project?.name ?? 'proposal').replace(/[^a-zA-Z0-9]/g, '_')}_proposal.${format === 'pdf' ? 'pdf' : 'doc'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-24">
        <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
        <p className="text-muted-foreground">Project not found</p>
        <Link href="/dashboard" className="text-primary text-sm mt-2 inline-block hover:underline">Back to Dashboard</Link>
      </div>
    );
  }

  const reqs = project?.requirements ?? [];
  const completedCount = reqs.filter((r) => r?.status === 'completed')?.length ?? 0;
  const progress = reqs.length > 0 ? Math.round((completedCount / reqs.length) * 100) : 0;
  const docsWithText = (project?.documents ?? []).filter((d) => d?.extractedText);

  const tabs: { key: Tab; label: string; icon: any; count?: number }[] = [
    { key: 'documents', label: 'Documents', icon: FileText, count: project?.documents?.length ?? 0 },
    { key: 'requirements', label: 'Requirements', icon: Brain, count: reqs.length },
    { key: 'responses', label: 'Response Builder', icon: FileUp },
    { key: 'export', label: 'Export', icon: Download },
  ];

  return (
    <div className="space-y-6">
      {/* Breadcrumb & header */}
      <div>
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight">{project?.name ?? 'Untitled'}</h1>
            <p className="text-muted-foreground mt-1">{project?.clientName ?? ''}{project?.rfpDeadline ? ` • Due ${new Date(project.rfpDeadline).toLocaleDateString()}` : ''}</p>
          </div>
          {reqs.length > 0 && (
            <div className="flex items-center gap-3 bg-card rounded-xl px-4 py-3" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <div className="text-right">
                <p className="text-sm font-medium">{completedCount}/{reqs.length} Complete</p>
                <p className="text-xs text-muted-foreground">{progress}% progress</p>
              </div>
              <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted p-1 rounded-xl overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap',
                activeTab === tab.key ? 'bg-card text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
              style={activeTab === tab.key ? { boxShadow: 'var(--shadow-sm)' } : undefined}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
              {tab.count !== undefined && (
                <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-xs font-mono">{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">RFP Documents</h2>
                  <p className="text-sm text-muted-foreground">Upload RFP files to extract content and requirements</p>
                </div>
                <label className={cn(
                  'flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer hover:opacity-90 transition-opacity',
                  uploading && 'opacity-50 pointer-events-none'
                )}>
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Upload Files
                  <input type="file" className="hidden" accept=".pdf,.docx,.txt" multiple onChange={handleFileUpload} disabled={uploading} />
                </label>
              </div>

              {(project?.documents ?? []).length === 0 ? (
                <div className="text-center py-16 bg-card rounded-xl" style={{ boxShadow: 'var(--shadow-sm)' }}>
                  <File className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
                  <p className="text-muted-foreground">No documents uploaded yet</p>
                  <p className="text-sm text-muted-foreground mt-1">Upload PDF, DOCX, or TXT files</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(project?.documents ?? []).map((doc: Document) => (
                    <div key={doc?.id} className="bg-card rounded-xl p-4 flex items-center gap-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
                      <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5 text-accent-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{doc?.fileName ?? 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground">
                          {((doc?.fileSize ?? 0) / 1024).toFixed(1)} KB
                          {doc?.extractedText ? ` • Text extracted` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {doc?.extractedText ? (
                          <span className="inline-flex items-center gap-1 text-green-600 text-xs font-medium bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full">
                            <CheckCircle2 className="h-3 w-3" /> Extracted
                          </span>
                        ) : (
                          <button
                            onClick={() => handleExtractText(doc?.id)}
                            disabled={extracting === doc?.id}
                            className="inline-flex items-center gap-1 text-primary text-xs font-medium bg-primary/10 px-3 py-1.5 rounded-lg hover:bg-primary/20 transition-colors disabled:opacity-50"
                          >
                            {extracting === doc?.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Brain className="h-3 w-3" />}
                            Extract Text
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteDoc(doc?.id)}
                          className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {docsWithText.length > 0 && (
                <div className="bg-accent/50 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">Ready to extract requirements</p>
                    <p className="text-xs text-muted-foreground">{docsWithText.length} document(s) with extracted text</p>
                  </div>
                  <button
                    onClick={handleExtractRequirements}
                    disabled={extractingReqs}
                    className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {extractingReqs ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing... {extractProgress}%
                      </>
                    ) : (
                      <><Brain className="h-4 w-4" /> Extract Requirements</>  
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'requirements' && (
            <RequirementsList
              requirements={reqs}
              onSelectRequirement={(req: Requirement) => { setSelectedReq(req); setActiveTab('responses'); }}
            />
          )}

          {activeTab === 'responses' && (
            <ResponseBuilder
              requirements={reqs}
              selectedRequirement={selectedReq}
              projectId={projectId}
              onUpdate={() => fetchProject()}
              onSelectRequirement={setSelectedReq}
            />
          )}

          {activeTab === 'export' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold">Export Proposal</h2>
                <p className="text-sm text-muted-foreground">Generate a professional document combining all responses</p>
              </div>

              <div className="bg-card rounded-xl p-6" style={{ boxShadow: 'var(--shadow-sm)' }}>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm text-muted-foreground">Requirements</p>
                    <p className="text-2xl font-bold font-mono">{reqs.length}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm text-muted-foreground">Responses Complete</p>
                    <p className="text-2xl font-bold font-mono">{completedCount}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm text-muted-foreground">Progress</p>
                    <p className="text-2xl font-bold font-mono">{progress}%</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => handleExport('pdf')}
                    disabled={exporting || reqs.length === 0}
                    className="flex-1 flex items-center justify-center gap-2 bg-primary text-primary-foreground py-3 rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    Export as PDF
                  </button>
                  <button
                    onClick={() => handleExport('docx')}
                    disabled={exporting || reqs.length === 0}
                    className="flex-1 flex items-center justify-center gap-2 bg-card border border-input text-foreground py-3 rounded-lg font-medium hover:bg-accent transition-colors disabled:opacity-50"
                  >
                    {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    Export as DOCX
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
