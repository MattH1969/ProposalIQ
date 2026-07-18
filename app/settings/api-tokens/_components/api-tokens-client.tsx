'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
  Terminal,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

interface TokenRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export function ApiTokensClient() {
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTokenName, setNewTokenName] = useState('');
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchTokens = async () => {
    try {
      const r = await fetch('/api/auth/tokens');
      if (r.ok) {
        const data = await r.json();
        setTokens(data.tokens ?? []);
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTokens();
  }, []);

  const createToken = async () => {
    setCreating(true);
    try {
      const r = await fetch('/api/auth/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newTokenName.trim() || 'CLI Token' }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        toast.error(err?.error ?? 'Failed to create token');
        return;
      }
      const data = await r.json();
      setRevealedToken(data.rawToken);
      setNewTokenName('');
      fetchTokens();
      toast.success('Token created. Copy it now — you won\'t see it again!');
    } catch (e) {
      toast.error('Failed to create token');
    } finally {
      setCreating(false);
    }
  };

  const revokeToken = async (id: string, name: string) => {
    if (!confirm(`Revoke token "${name}"? Any CLI sessions using it will stop working.`)) return;
    try {
      const r = await fetch(`/api/auth/tokens/${id}`, { method: 'DELETE' });
      if (r.ok) {
        toast.success('Token revoked');
        fetchTokens();
      } else {
        toast.error('Failed to revoke');
      }
    } catch {
      toast.error('Failed to revoke');
    }
  };

  const copyToken = async () => {
    if (!revealedToken) return;
    try {
      await navigator.clipboard.writeText(revealedToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return 'Never';
    return new Date(iso).toLocaleString();
  };

  return (
    <div className="space-y-6">
      <Link
        href="/cli"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to CLI
      </Link>
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Key className="h-6 w-6 text-primary" /> API Tokens
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Personal access tokens for the Proposal IQ CLI and external integrations. Treat them like passwords.
        </p>
      </div>

      {/* Newly revealed token banner */}
      {revealedToken && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border-2 border-primary bg-primary/5 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm">Copy your new token now</div>
              <p className="text-xs text-muted-foreground mt-1">
                For security, this is the only time you’ll see it. Store it in a password manager or your CLI config.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-lg bg-background border border-border font-mono text-xs break-all">
                  {revealedToken}
                </code>
                <button
                  onClick={copyToken}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm hover:opacity-90"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <button
                onClick={() => setRevealedToken(null)}
                className="text-xs text-muted-foreground hover:text-foreground mt-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Create new token */}
      <div className="rounded-xl bg-card border border-border p-4 shadow-sm">
        <div className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4" /> Create new token
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newTokenName}
            onChange={(e) => setNewTokenName(e.target.value)}
            placeholder="Token name (e.g. 'My laptop CLI')"
            maxLength={80}
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            disabled={creating}
          />
          <button
            onClick={createToken}
            disabled={creating}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition disabled:opacity-50 text-sm font-medium"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Generate Token
          </button>
        </div>
      </div>

      {/* Existing tokens */}
      <div className="rounded-xl bg-card border border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="text-sm font-semibold">Active tokens</div>
          <div className="text-xs text-muted-foreground">{tokens.length} token{tokens.length === 1 ? '' : 's'}</div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : tokens.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            No tokens yet. Generate one above to use the Proposal IQ CLI.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {tokens.map((t) => (
              <div key={t.id} className="px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Terminal className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{t.name}</div>
                  <div className="text-xs text-muted-foreground font-mono mt-0.5">{t.prefix}</div>
                </div>
                <div className="hidden sm:block text-xs text-muted-foreground text-right">
                  <div>Created {formatDate(t.createdAt)}</div>
                  <div>Last used {formatDate(t.lastUsedAt)}</div>
                </div>
                <button
                  onClick={() => revokeToken(t.id, t.name)}
                  className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition"
                  aria-label="Revoke"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
