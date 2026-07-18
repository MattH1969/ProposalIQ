'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  FileSearch, CheckCircle2, BarChart3, PenTool, Download, Shield,
  ArrowRight,
} from 'lucide-react';

const features = [
  {
    icon: FileSearch,
    title: 'Requirements Extraction',
    description: 'AI-powered identification and categorization of all RFP requirements',
  },
  {
    icon: CheckCircle2,
    title: 'Compliance Checking',
    description: 'Automated comparison of draft responses against requirements',
  },
  {
    icon: BarChart3,
    title: 'Gap Analysis',
    description: 'Risk scoring and remediation suggestions for response gaps',
  },
  {
    icon: PenTool,
    title: 'Response Builder',
    description: 'AI-assisted section-by-section bid response drafting',
  },
  {
    icon: Download,
    title: 'Export & Compile',
    description: 'Professional export in PDF, DOCX, and TXT formats',
  },
  {
    icon: Shield,
    title: 'Secure & Collaborative',
    description: 'Multi-user access with project-level data isolation',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <Link href="/" className="flex-shrink-0">
            <div className="relative h-8 w-[125px]">
              <Image
                src="/vanguard-logo.png"
                alt="Vanguard Cloud Services"
                fill
                className="object-contain"
                priority
              />
            </div>
          </Link>

          <Link href="/" className="absolute left-1/2 -translate-x-1/2 flex-shrink-0">
            <div className="relative h-9 w-[180px]">
              <Image
                src="/proposaliq-logo-v2.svg"
                alt="Proposal IQ"
                fill
                className="object-contain"
                priority
              />
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-gradient py-24 md:py-32">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl sm:text-5xl md:text-6xl font-display font-bold tracking-tight leading-tight"
          >
            Win More Bids with{' '}
            <span className="text-primary">AI-Powered</span> RFP Analysis
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed"
          >
            Extract requirements, check compliance, analyze gaps, and build
            winning responses &mdash; all in one intelligent platform.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-10 flex items-center justify-center gap-4 flex-wrap"
          >
            <Link
              href="/signup"
              className="flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Start Free <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="px-6 py-3 rounded-lg text-sm font-semibold border border-border hover:bg-muted transition-colors"
            >
              Sign In
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight">
              Everything You Need to Win RFPs
            </h2>
            <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
              Five powerful modules powered by AI to streamline your entire bid
              response workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.08 }}
                  className="bg-card rounded-xl p-6 hover:shadow-md transition-shadow"
                  style={{ boxShadow: 'var(--shadow-sm)' }}
                >
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="text-base font-semibold mb-1.5">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight">
            Ready to Streamline Your RFP Process?
          </h2>
          <p className="mt-4 text-muted-foreground">
            Create an account and start analyzing RFPs in minutes.
          </p>
          <div className="mt-8">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Get Started Now <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            &copy; 2026 Vanguard Cloud Services
          </p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Sign In
            </Link>
            <Link href="/signup" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
