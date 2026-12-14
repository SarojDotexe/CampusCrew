import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Input,
  Loader,
  Modal,
  SearchBar,
  Select,
  ThemeToggle,
} from '../../components/common';
import { ACADEMIC_YEARS, APP_NAME, APP_TAGLINE, TASK_CATEGORIES } from '../../utils/constants';

/**
 * Phase 1 interactive Design System & Component verification view.
 * Will be replaced by the full Landing Page as the `/` route in Phase 2.
 */
export default function DesignSystemPreview() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('3rd Year');
  const [showPassword, setShowPassword] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-navy-50 dark:bg-night-bg text-navy-900 dark:text-night-text">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-navy-200 dark:border-night-border bg-white/95 dark:bg-night-surface/95 backdrop-blur-sm">
        <div className="container-app flex h-16 items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 dark:bg-brand-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0 truncate">
              <span className="font-display text-lg font-bold tracking-tight text-navy-900 dark:text-night-text">
                {APP_NAME}
              </span>
              <span className="ml-2 hidden text-xs font-medium text-navy-500 dark:text-night-muted sm:inline">
                {APP_TAGLINE}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <Badge variant="primary" dot className="shrink-0">
              <span>Phase 1</span>
              <span className="hidden sm:inline">: Design System</span>
            </Badge>
          </div>
        </div>
      </header>

      <main className="container-app py-8 sm:py-12 space-y-10">
        {/* Intro */}
        <section className="card-surface p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 dark:bg-brand-500/15 px-3 py-1 text-xs font-semibold text-brand-700 dark:text-brand-300">
                <Sparkles className="h-3.5 w-3.5" />
                Mobile-First SaaS Foundation
              </div>
              <h1 className="text-2xl font-bold sm:text-3xl">
                CampusCrew Design System & UI Primitives
              </h1>
              <p className="max-w-2xl text-sm sm:text-base text-navy-600 dark:text-night-muted">
                Foundational typography, color tokens, spacing, and accessible 44px+ touch-target
                components verified across mobile, tablet, and desktop breakpoints.
              </p>
            </div>
            <Button onClick={() => setIsModalOpen(true)} leftIcon={<Layers className="h-4 w-4" />}>
              Test Modal Dialog
            </Button>
          </div>
        </section>

        {/* Color Palette & Typography */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-semibold">Brand & Semantic Palette</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { name: 'Deep Navy', hex: '#0F172A', cls: 'bg-navy-900 text-white' },
                { name: 'Primary Indigo', hex: '#4F46E5', cls: 'bg-brand-600 text-white' },
                { name: 'Indigo Tint', hex: '#EEF2FF', cls: 'bg-brand-50 text-brand-800 border border-brand-200' },
                { name: 'Emerald', hex: '#059669', cls: 'bg-emerald-600 text-white' },
                { name: 'Amber', hex: '#D97706', cls: 'bg-amber-600 text-white' },
                { name: 'Surface Light', hex: '#F8FAFC', cls: 'bg-navy-50 text-navy-800 border border-navy-200' },
              ].map((swatch) => (
                <div key={swatch.name} className={`rounded-xl p-3.5 ${swatch.cls}`}>
                  <p className="text-xs font-semibold">{swatch.name}</p>
                  <p className="mt-1 text-[11px] opacity-85">{swatch.hex}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-semibold">Buttons & Badges</h2>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary">Primary Action</Button>
              <Button variant="navy">Navy Action</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger" size="sm">
                Danger
              </Button>
              <Button isLoading size="sm">
                Saving
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-navy-100 dark:border-night-border">
              <Badge variant="primary" dot>Open</Badge>
              <Badge variant="info" dot>In Progress</Badge>
              <Badge variant="warning" dot>Pending</Badge>
              <Badge variant="success" dot>Completed</Badge>
              <Badge variant="danger" dot>Rejected</Badge>
              <Badge variant="navy">3rd Year</Badge>
            </div>
          </div>
        </section>

        {/* Form Controls & Search */}
        <section className="card-surface p-6 space-y-5">
          <h2 className="text-lg font-semibold">Mobile-First Inputs, Select & Search</h2>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search tasks like 'React portfolio' or 'DBMS lab report'..."
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Full Name"
              placeholder="e.g., Aarav Sharma"
              required
              helperText="Displayed on your student profile"
            />
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter password"
              error="Minimum 8 characters required"
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md text-navy-500 dark:text-night-muted hover:bg-navy-100 dark:hover:bg-night-hover"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
            <Select
              label="Academic Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              options={ACADEMIC_YEARS}
            />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Choose category"
              options={TASK_CATEGORIES}
              className="sm:col-span-2 lg:col-span-3"
            />
          </div>
        </section>

        {/* Avatars, Loader & EmptyState */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-surface p-6 space-y-5">
            <h2 className="text-lg font-semibold">Avatars & Loader</h2>
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name="Ananya Roy" size="xs" />
              <Avatar name="Rohan Verma" size="sm" />
              <Avatar name="Priya Sen" size="md" />
              <Avatar name="Kabir Das" size="lg" />
              <Avatar name="Meera Nair" size="xl" />
            </div>
            <div className="rounded-xl border border-navy-100 dark:border-night-border bg-navy-50/70 dark:bg-night-surface">
              <Loader label="Syncing marketplace data..." />
            </div>
          </div>

          <EmptyState
            title="No proposals submitted yet"
            description="Browse open student tasks and submit your first proposal to start building your campus portfolio."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />}>
                Explore Tasks
              </Button>
            }
          />
        </section>
      </main>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="CampusCrew Modal Component"
        description="Responsive dialog with Escape-key dismissal and mobile bottom-sheet framing."
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setIsModalOpen(false)}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm text-navy-600 dark:text-slate-300 leading-relaxed">
          All interactive controls inside CampusCrew maintain a minimum 44px touch target so
          students on smartphones can navigate, submit proposals, and manage projects effortlessly.
        </p>
      </Modal>
    </div>
  );
}
