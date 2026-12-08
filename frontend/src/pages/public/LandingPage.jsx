import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Handshake,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout';
import { Avatar, Badge, Button, EmptyState, Loader } from '../../components/common';
import { CategoryCard, FreelancerCard, TaskCard } from '../../components/marketplace';
import {
  CATEGORY_DETAILS,
  DEMO_PLATFORM_STATS,
} from '../../data/mockData';
import { freelancerService } from '../../services/freelancerService';
import { taskService } from '../../services/taskService';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Post a Task',
    description:
      'Describe your academic, coding, or creative requirement, attach references, and set a clear student budget.',
    icon: ClipboardList,
  },
  {
    step: '02',
    title: 'Connect with Talent',
    description:
      'Review proposals from verified peers, compare prices and delivery timelines, and select the best fit.',
    icon: Handshake,
  },
  {
    step: '03',
    title: 'Get Work Delivered',
    description:
      'Collaborate directly in messaging, receive completed deliverables, and leave a rating on their profile.',
    icon: CheckCircle2,
  },
];

/**
 * CampusCrew public Landing Page.
 * Mobile-first layout connecting students, skills, and campus opportunities.
 */
export default function LandingPage() {
  const [featuredFreelancers, setFeaturedFreelancers] = useState([]);
  const [latestTasks, setLatestTasks] = useState([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadPublicFeed() {
      try {
        const [freelancers, tasks] = await Promise.all([
          freelancerService.getFeaturedFreelancers(),
          taskService.getMarketplaceTasks({ limit: 4 }),
        ]);
        if (active) {
          setFeaturedFreelancers(freelancers.slice(0, 4));
          setLatestTasks(tasks.slice(0, 4));
        }
      } catch {
        // Keep page clean if backend is still waking up
      } finally {
        if (active) setIsLoadingFeed(false);
      }
    }
    loadPublicFeed();
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      {/* 1. HERO SECTION */}
      <section className="border-b border-navy-200/80 bg-white">
        <div className="container-app py-10 sm:py-14 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Copy */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Students. Skills. Opportunities.</span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl lg:text-5xl lg:leading-[1.12]">
                Your Skills Deserve More Than Just Grades.
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-navy-600 leading-relaxed">
                Connect with talented students, discover opportunities, complete projects and turn
                your skills into earnings.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link to="/explore" className="w-full sm:w-auto">
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Find Opportunities
                  </Button>
                </Link>
                <Link to="/register?role=client" className="w-full sm:w-auto">
                  <Button variant="outline" size="lg" fullWidth>
                    Post a Task
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-navy-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Student-verified profiles
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  Clear budgets &amp; deadlines
                </span>
              </div>
            </div>

            {/* Hero Marketplace Visual Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-navy-200 bg-navy-50 p-4 sm:p-6 shadow-card">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-navy-500">
                    Live Marketplace Preview
                  </span>
                  <Badge variant="success" dot>
                    Active Match
                  </Badge>
                </div>

                <div className="space-y-4">
                  {/* Sample Task Preview Card */}
                  <div className="rounded-xl border border-navy-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="primary" size="sm" className="max-w-full truncate">
                        Programming &amp; Dev
                      </Badge>
                      <span className="shrink-0 rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-bold text-white">
                        ₹1,800
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-sm sm:text-base font-semibold text-navy-900">
                      Responsive React Portfolio for Placement Season
                    </h2>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-navy-500">
                      <span>Techno India University • 4 proposals</span>
                      <span className="font-medium text-brand-600">Due in 10 days</span>
                    </div>
                  </div>

                  {/* Sample Freelancer + Completion Indicator Row */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-navy-200 bg-white p-4 shadow-sm">
                      <div className="flex items-center gap-3">
                        <Avatar name="Ananya Roy" size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900">
                            Ananya Roy
                          </p>
                          <p className="truncate text-xs text-navy-500">B.Tech CSE • 3rd Year</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          4.9 (14 reviews)
                        </span>
                        <span className="text-navy-500">React, Tailwind</span>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-navy-200 bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-navy-500">
                          Project Milestone
                        </span>
                        <TrendingUp className="h-4 w-4 text-emerald-600" />
                      </div>
                      <div className="my-2">
                        <p className="text-sm font-semibold text-navy-900">
                          Deliverable Accepted
                        </p>
                        <p className="text-xs text-navy-500">16 projects completed</p>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-navy-100">
                        <div className="h-full w-4/5 rounded-full bg-emerald-500" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATEGORIES SECTION */}
      <section className="py-12 sm:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                Categories
              </p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
                Explore Student Skill Categories
              </h2>
            </div>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              View all tasks <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_DETAILS.map((category) => (
              <CategoryCard key={category.name} {...category} />
            ))}
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section id="how-it-works" className="border-y border-navy-200/80 bg-white py-12 sm:py-16">
        <div className="container-app">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              How It Works
            </p>
            <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
              From Idea to Delivered Work in Three Steps
            </h2>
            <p className="mt-2 text-sm sm:text-base text-navy-600">
              Built for busy semester schedules—simple proposals, clear scopes, and peer trust.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const StepIcon = item.icon;
              return (
                <div key={item.step} className="card-surface p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                      <StepIcon className="h-5 w-5" />
                    </div>
                    <span className="font-display text-2xl font-bold text-navy-200">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-navy-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-navy-600 leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FEATURED FREELANCERS */}
      <section id="featured-freelancers" className="py-12 sm:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                Campus Talent
              </p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Featured Student Freelancers</h2>
            </div>
            <Link
              to="/register?role=freelancer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              Join as a freelancer <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {isLoadingFeed ? (
            <Loader label="Loading featured student talent..." />
          ) : featuredFreelancers.length === 0 ? (
            <EmptyState
              title="Be one of the first featured freelancers"
              description="Register a student freelancer account to showcase your skills here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredFreelancers.map((freelancer) => (
                <FreelancerCard key={freelancer.id} freelancer={freelancer} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. LATEST OPPORTUNITIES */}
      <section className="border-t border-navy-200/80 bg-white py-12 sm:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                Open Tasks
              </p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Latest Opportunities</h2>
            </div>
            <Link to="/explore">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Explore All Tasks
              </Button>
            </Link>
          </div>

          {isLoadingFeed ? (
            <Loader label="Loading latest open opportunities..." />
          ) : latestTasks.length === 0 ? (
            <EmptyState
              title="No open tasks posted yet"
              description="Post the first task or check back soon for new campus opportunities."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {latestTasks.map((task) => (
                <TaskCard key={task.id} task={task} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. STATISTICS SECTION (DEMO FIGURES) */}
      <section className="border-t border-navy-200/80 bg-navy-900 py-12 sm:py-14 text-white">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-white sm:text-2xl">
                Built for Growing Student Communities
              </h2>
              <p className="mt-1 text-sm text-navy-300">
                Illustrative demo figures showing CampusCrew’s target marketplace scale.
              </p>
            </div>
            <Badge variant="navy" className="w-fit border-navy-700 bg-navy-800 text-navy-200">
              Demo Metrics
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {DEMO_PLATFORM_STATS.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-navy-800 bg-navy-800/60 p-5"
              >
                <p className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs sm:text-sm text-navy-300">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FINAL CALL TO ACTION */}
      <section className="py-12 sm:py-16">
        <div className="container-app">
          <div className="card-surface flex flex-col items-start justify-between gap-6 bg-white p-6 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl font-bold text-navy-900">
                Ready to collaborate on your next campus project?
              </h2>
              <p className="text-sm sm:text-base text-navy-600">
                Create a free student account to post tasks or submit proposals across 6 skill
                categories.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link to="/register?role=freelancer" className="w-full sm:w-auto">
                <Button variant="primary" size="lg" fullWidth>
                  Start Freelancing
                </Button>
              </Link>
              <Link to="/register?role=client" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" fullWidth>
                  Hire a Student
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
