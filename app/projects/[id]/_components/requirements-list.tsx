'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2, Clock, AlertCircle, ChevronRight, Filter,
  ArrowUpRight, FileEdit
} from 'lucide-react';
import { cn } from '@/lib/utils';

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

const statusIcons: Record<string, any> = {
  completed: CheckCircle2,
  in_progress: Clock,
  not_started: AlertCircle,
};

const statusColors: Record<string, string> = {
  completed: 'text-green-600 bg-green-100 dark:bg-green-900/30 dark:text-green-400',
  in_progress: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400',
  not_started: 'text-muted-foreground bg-muted',
};

const priorityColors: Record<string, string> = {
  high: 'text-red-600 bg-red-100 dark:bg-red-900/30 dark:text-red-400',
  medium: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400',
  low: 'text-green-600 bg-green-100 dark:bg-green-900/30 dark:text-green-400',
};

const categoryColors: Record<string, string> = {
  Technical: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  Management: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  Compliance: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  Financial: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  Experience: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  Staffing: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  General: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400',
  Other: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400',
};

export function RequirementsList({
  requirements,
  onSelectRequirement,
}: {
  requirements: Requirement[];
  onSelectRequirement: (req: Requirement) => void;
}) {
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const categories = ['all', ...Array.from(new Set((requirements ?? []).map((r) => r?.category ?? 'Other')))];

  const filtered = (requirements ?? []).filter((r) => {
    if (filterCategory !== 'all' && r?.category !== filterCategory) return false;
    if (filterStatus !== 'all' && r?.status !== filterStatus) return false;
    return true;
  });

  if (requirements?.length === 0) {
    return (
      <div className="text-center py-16">
        <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
        <p className="text-muted-foreground">No requirements extracted yet</p>
        <p className="text-sm text-muted-foreground mt-1">Upload documents and use AI to extract requirements</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Requirements ({requirements?.length ?? 0})</h2>
          <p className="text-sm text-muted-foreground">Click any requirement to start drafting a response</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 bg-card border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 bg-card border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Status</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {filtered.map((req, i) => {
          const StatusIcon = statusIcons[req?.status ?? 'not_started'] ?? AlertCircle;
          const isExpanded = expanded === req?.id;

          return (
            <motion.div
              key={req?.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="bg-card rounded-xl overflow-hidden"
              style={{ boxShadow: 'var(--shadow-sm)' }}
            >
              <div
                className="p-4 cursor-pointer hover:bg-accent/30 transition-colors"
                onClick={() => setExpanded(isExpanded ? null : (req?.id ?? null))}
              >
                <div className="flex items-start gap-3">
                  <div className={cn('p-1.5 rounded-lg mt-0.5', statusColors[req?.status ?? 'not_started'])}>
                    <StatusIcon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-mono text-xs text-muted-foreground">#{req?.number ?? 0}</span>
                      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', categoryColors[req?.category ?? 'Other'] ?? categoryColors.Other)}>
                        {req?.category ?? 'Other'}
                      </span>
                      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', priorityColors[req?.priority ?? 'medium'] ?? priorityColors.medium)}>
                        {req?.priority ?? 'medium'}
                      </span>
                    </div>
                    <p className="font-medium">{req?.title ?? 'Untitled'}</p>
                  </div>
                  <ChevronRight className={cn('h-5 w-5 text-muted-foreground transition-transform shrink-0', isExpanded && 'rotate-90')} />
                </div>
              </div>

              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-border"
                >
                  <div className="p-4 space-y-3">
                    <p className="text-sm text-muted-foreground">{req?.description ?? ''}</p>
                    {req?.response?.content && (
                      <div className="bg-muted/50 rounded-lg p-3">
                        <p className="text-xs font-medium text-muted-foreground mb-1">Current Response:</p>
                        <p className="text-sm line-clamp-3">{req.response.content}</p>
                      </div>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); onSelectRequirement?.(req); }}
                      className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
                    >
                      <FileEdit className="h-4 w-4" />
                      {req?.response ? 'Edit Response' : 'Draft Response'}
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
