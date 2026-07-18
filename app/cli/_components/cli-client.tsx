'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Terminal,
  Download,
  Copy,
  Check,
  Key,
  Sparkles,
  Briefcase,
  ListChecks,
  Library as LibraryIcon,
  FileDown,
  ChevronRight,
  Zap,
} from 'lucide-react';

function CodeBlock({ children, label }: { children: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="relative group rounded-lg border border-border bg-muted/40 overflow-hidden">
      {label && (
        <div className="px-3 py-1.5 border-b border-border bg-background/50 text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
          {label}
        </div>
      )}
      <pre className="p-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
        {children}
      </pre>
      <button
        onClick={onCopy}
        className="absolute top-2 right-2 p-1.5 rounded bg-card border border-border opacity-0 group-hover:opacity-100 transition"
        aria-label="Copy"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

export function CliClient() {
  return (
    <div className="space-y-8">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-8"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
            <Terminal className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Proposal IQ CLI</h1>
            <p className="text-sm text-muted-foreground">Manage proposals from your terminal.</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground max-w-2xl">
          A zero-dependency Node.js CLI to script project creation, batch-generate AI responses, search the
          content library, run NLP chat, and export proposals — all without leaving your shell.
        </p>
        <div className="flex flex-wrap gap-3 mt-5">
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch('/proposaliq-cli.tgz');
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'proposaliq-cli.tgz';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              } catch (e) {
                console.error('Download failed', e);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition text-sm font-medium"
          >
            <Download className="h-4 w-4" /> Download CLI (proposaliq-cli.tgz)
          </button>
          <Link
            href="/settings/api-tokens"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card hover:bg-muted transition text-sm font-medium"
          >
            <Key className="h-4 w-4" /> Manage API Tokens
          </Link>
        </div>
      </motion.div>

      {/* Quick start */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" /> Quick start
        </h2>
        <div className="grid gap-3">
          <div className="rounded-xl bg-card border border-border p-4">
            <div className="text-xs font-mono text-muted-foreground mb-2">01 · Install</div>
            <p className="text-sm mb-3">Requires Node.js 18 or higher. Extract the archive and run.</p>
            <CodeBlock label="shell">{`tar -xzf proposaliq-cli.tgz
cd proposaliq-cli
chmod +x bin/proposaliq.js
npm install -g .       # optional, makes \`proposaliq\` global`}</CodeBlock>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="text-xs font-mono text-muted-foreground mb-2">02 · Generate an API token</div>
            <p className="text-sm mb-3">
              Tokens authenticate the CLI with your account. Treat them like passwords.
            </p>
            <Link
              href="/settings/api-tokens"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              Open API Tokens page <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="text-xs font-mono text-muted-foreground mb-2">03 · Configure</div>
            <CodeBlock label="shell">{`proposaliq login
# Host:  https://proposaliq.abacusai.app
# API token (piq_...): paste-your-token-here`}</CodeBlock>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="text-xs font-mono text-muted-foreground mb-2">04 · Use it</div>
            <CodeBlock label="shell">{`proposaliq projects list
proposaliq chat "Summarize my open requirements"
proposaliq export <project-id> --format pdf -o proposal.pdf`}</CodeBlock>
          </div>
        </div>
      </section>

      {/* Reference */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Terminal className="h-5 w-5 text-primary" /> Command reference
        </h2>

        <div className="grid gap-3">
          <div className="rounded-xl bg-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <Briefcase className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Projects</span>
            </div>
            <CodeBlock>{`proposaliq projects list [--status in_progress] [--search Acme]
proposaliq projects show <id>
proposaliq projects create --name "Q1 RFP" --client "Acme Corp"
proposaliq projects update <id> --status completed
proposaliq projects delete <id>`}</CodeBlock>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <ListChecks className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Requirements & responses</span>
            </div>
            <CodeBlock>{`proposaliq requirements list <project-id> [--status not_started]
proposaliq requirements show <id>
proposaliq response generate <requirement-id> --tone formal --save
proposaliq response save <requirement-id> --content "..." --tone technical`}</CodeBlock>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <LibraryIcon className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Content library</span>
            </div>
            <CodeBlock>{`proposaliq library list [--category Security]
proposaliq library show <id>
proposaliq library create --title "…" --content "…" --tags compliance,iso
proposaliq library delete <id>`}</CodeBlock>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Chat (NLP)</span>
            </div>
            <CodeBlock>{`proposaliq chat                           # interactive REPL
proposaliq chat "Which projects are due this month?"
proposaliq chat "Find content about ISO 27001"`}</CodeBlock>
          </div>

          <div className="rounded-xl bg-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <FileDown className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Export</span>
            </div>
            <CodeBlock>{`proposaliq export <project-id> --format pdf -o proposal.pdf
proposaliq export <project-id> --format docx -o proposal.doc`}</CodeBlock>
          </div>
        </div>
      </section>

      {/* Tips */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Tips & power moves</h2>
        <div className="rounded-xl bg-muted/40 border border-border p-4 space-y-3 text-sm">
          <div>
            <div className="font-semibold mb-1">Pipe to jq</div>
            <CodeBlock>{`proposaliq projects list --json | jq '.[] | select(.status=="in_progress") | .name'`}</CodeBlock>
          </div>
          <div>
            <div className="font-semibold mb-1">Batch-generate drafts</div>
            <CodeBlock>{`for id in $(proposaliq requirements list <project> --status not_started --json | jq -r '.requirements[].id'); do
  proposaliq response generate $id --tone formal --save
done`}</CodeBlock>
          </div>
          <div>
            <div className="font-semibold mb-1">Override host or token via env</div>
            <CodeBlock>{`PROPOSALIQ_TOKEN=piq_xxx PROPOSALIQ_HOST=https://proposaliq.abacusai.app \\
  proposaliq projects list`}</CodeBlock>
          </div>
        </div>
      </section>

      <div className="text-xs text-center text-muted-foreground py-4">
        Have questions? Check the README inside the downloaded archive.
      </div>
    </div>
  );
}
