import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Badge, Button, EmptyState, Loader, SearchBar, Select } from '../common';
import TaskCard from './TaskCard';
import { taskService } from '../../services/taskService';
import { TASK_CATEGORIES } from '../../utils/constants';
import { cn } from '../../utils/cn';

const BUDGET_OPTIONS = [
  { value: 'all', label: 'Any Budget' },
  { value: 'under_800', label: 'Under ₹800' },
  { value: '800_1500', label: '₹800 – ₹1,500' },
  { value: 'above_1500', label: 'Above ₹1,500' },
];

const DEADLINE_OPTIONS = [
  { value: 'all', label: 'Any Deadline' },
  { value: 'within_7', label: 'Within 7 days' },
  { value: 'within_14', label: 'Within 14 days' },
  { value: 'beyond_14', label: '15+ days' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'budget_high', label: 'Budget: High to Low' },
  { value: 'budget_low', label: 'Budget: Low to High' },
];

/**
 * Reusable mobile-first Task Marketplace explorer shared across public /explore
 * and authenticated /freelancer/explore.
 */
export default function TaskMarketplaceView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'All';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(
    TASK_CATEGORIES.includes(initialCategory) ? initialCategory : 'All'
  );
  const [budgetRange, setBudgetRange] = useState('all');
  const [deadlineRange, setDeadlineRange] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const urlCategory = searchParams.get('category');
    if (urlCategory && TASK_CATEGORIES.includes(urlCategory)) {
      setCategory(urlCategory);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    async function fetchTasks() {
      setIsLoading(true);
      try {
        const result = await taskService.getMarketplaceTasks({
          search,
          category,
          budgetRange,
          deadlineRange,
          sortBy,
        });
        if (active) setTasks(result);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    fetchTasks();
    return () => {
      active = false;
    };
  }, [search, category, budgetRange, deadlineRange, sortBy]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (category !== 'All') count += 1;
    if (budgetRange !== 'all') count += 1;
    if (deadlineRange !== 'all') count += 1;
    if (sortBy !== 'newest') count += 1;
    return count;
  }, [category, budgetRange, deadlineRange, sortBy]);

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    if (nextCategory === 'All') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', nextCategory);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const handleClearFilters = () => {
    setSearch('');
    setCategory('All');
    setBudgetRange('all');
    setDeadlineRange('all');
    setSortBy('newest');
    searchParams.delete('category');
    setSearchParams(searchParams, { replace: true });
  };

  return (
    <div className="space-y-5">
      {/* Search + Collapsible Filter Trigger */}
      <div className="card-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search tasks, skills (e.g., React, Lab Copies, Engineering Graphics)..."
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={filtersOpen ? 'navy' : 'outline'}
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              leftIcon={<SlidersHorizontal className="h-4 w-4" />}
              className="w-full sm:w-auto lg:hidden"
            >
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <Badge variant="primary" size="sm" className="ml-1">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>

            {(activeFilterCount > 0 || search) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                leftIcon={<RotateCcw className="h-4 w-4" />}
                className="shrink-0"
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Quick Category Chips */}
        <div className="flex flex-wrap gap-2">
          {['All', ...TASK_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={cn(
                'min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors',
                category === cat
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-navy-200 dark:border-night-border bg-navy-50 dark:bg-night-surface text-navy-700 dark:text-slate-300 hover:border-navy-300 dark:hover:border-slate-500 hover:bg-navy-100 dark:hover:bg-night-hover'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Collapsible on Mobile/Tablet, Always Visible on Desktop lg+ */}
        <div
          className={cn(
            'grid grid-cols-1 gap-3 border-t border-navy-100 dark:border-night-border pt-4 sm:grid-cols-3 lg:grid',
            filtersOpen ? 'grid' : 'hidden'
          )}
        >
          <Select
            label="Budget Range"
            value={budgetRange}
            onChange={(e) => setBudgetRange(e.target.value)}
            options={BUDGET_OPTIONS}
            placeholder=""
          />
          <Select
            label="Deadline"
            value={deadlineRange}
            onChange={(e) => setDeadlineRange(e.target.value)}
            options={DEADLINE_OPTIONS}
            placeholder=""
          />
          <Select
            label="Sort By"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            options={SORT_OPTIONS}
            placeholder=""
          />
        </div>
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-navy-600 dark:text-night-muted">
          Showing <span className="font-semibold text-navy-900 dark:text-night-text">{tasks.length}</span> open{' '}
          {tasks.length === 1 ? 'task' : 'tasks'}
          {category !== 'All' ? ` in ${category}` : ''}
        </p>
      </div>

      {/* Single-column on mobile, 2-column on md+ */}
      {isLoading ? (
        <Loader label="Searching open tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No matching tasks found"
          description="Try clearing a filter or searching for another skill or category."
          action={
            <Button variant="primary" onClick={handleClearFilters}>
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}
