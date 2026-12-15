import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Flag,
  GraduationCap,
  MessageSquare,
  Star,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout';
import { Avatar, Badge, Button, EmptyState, Loader } from '../../components/common';
import { ProfileReviewsSection, ReportTargetModal } from '../../components/marketplace';
import { ChatSafetyModal } from '../../components/messaging';
import { useAuth } from '../../hooks/useAuth';
import { useChatSafetyGate } from '../../hooks/useChatSafetyGate';
import { freelancerService } from '../../services/freelancerService';
import { messageService } from '../../services/messageService';
import { USER_ROLES } from '../../utils/constants';

export default function FreelancerProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [ratingStats, setRatingStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [chatError, setChatError] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const {
    isSafetyModalOpen,
    isConfirmingSafety,
    safetyModalError,
    runWithSafetyGate,
    closeSafetyModal,
    confirmSafetyModal,
  } = useChatSafetyGate();

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setIsLoading(true);
      setError('');
      try {
        const data = await freelancerService.getFreelancerProfile(id);
        if (active) {
          setProfile(data.freelancer);
          setReviews(data.reviews);
          setRatingStats(data.ratingStats || null);
        }
      } catch (err) {
        if (active) setError(err.message || 'Freelancer not found.');
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [id]);

  const isOwnProfile = Boolean(user && profile && user.id === profile.id);

  const handleStartMessage = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/freelancers/${id}` } } });
      return;
    }
    if (!profile || isOwnProfile) return;

    await runWithSafetyGate(async () => {
      setIsStartingChat(true);
      setChatError('');
      try {
        const conversation = await messageService.openDirectConversation(profile.id);
        const baseMessagesPath =
          user.role === USER_ROLES.FREELANCER ? '/freelancer/messages' : '/client/messages';
        navigate(`${baseMessagesPath}?conversationId=${conversation.id}`);
      } catch (err) {
        setChatError(err.message || 'Unable to start conversation.');
      } finally {
        setIsStartingChat(false);
      }
    });
  };

  return (
    <PublicLayout>
      <div className="container-app py-6 sm:py-10 space-y-6">
        <div>
          <Link
            to="/explore"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-navy-600 dark:text-night-muted hover:text-brand-600 dark:hover:text-brand-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Marketplace</span>
          </Link>
        </div>

        {isLoading ? (
          <Loader label="Loading student freelancer profile..." />
        ) : error || !profile ? (
          <EmptyState
            title="Freelancer profile not found"
            description={error || 'This student profile could not be found.'}
            action={
              <Link to="/">
                <Button variant="primary">Return Home</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Identity Column */}
            <aside className="space-y-6 lg:col-span-4">
              <section className="card-surface p-6 space-y-5">
                <div className="flex flex-col items-center text-center space-y-3">
                  <Avatar src={profile.avatar} name={profile.fullName} size="xl" />
                  <div className="space-y-1">
                    <h1 className="text-xl font-bold text-navy-900 dark:text-night-text">{profile.fullName}</h1>
                    <p className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-navy-700 dark:text-slate-300">
                      <GraduationCap className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                      <span>{profile.college || 'University Student'}</span>
                    </p>
                    <p className="text-xs text-navy-500 dark:text-night-muted">
                      {profile.program}
                      {profile.academicYear ? ` • ${profile.academicYear}` : ''}
                    </p>
                  </div>
                </div>

                {!isOwnProfile && (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant="primary"
                      fullWidth
                      isLoading={isStartingChat}
                      onClick={handleStartMessage}
                      leftIcon={<MessageSquare className="h-4 w-4" />}
                    >
                      {isAuthenticated ? 'Message' : 'Login to Message'}
                    </Button>
                    {isAuthenticated && user?.role !== USER_ROLES.ADMIN && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        fullWidth
                        onClick={() => setReportModalOpen(true)}
                        leftIcon={<Flag className="h-3.5 w-3.5" />}
                      >
                        Report User
                      </Button>
                    )}
                    {chatError && (
                      <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{chatError}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Rating & Completed KPI Strip */}
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-navy-50 dark:bg-night-surface p-4 text-center">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                      Avg Rating
                    </p>
                    <p className="mt-1 flex items-center justify-center gap-1 text-lg font-bold text-navy-900 dark:text-night-text">
                      <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                      {profile.ratingAvg ? Number(profile.ratingAvg).toFixed(1) : 'New'}
                    </p>
                    <p className="text-[11px] text-navy-500 dark:text-night-muted">
                      ({profile.ratingCount || reviews.length} reviews)
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                      Completed
                    </p>
                    <p className="mt-1 flex items-center justify-center gap-1 text-lg font-bold text-navy-900 dark:text-night-text">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      {profile.completedProjects || 0}
                    </p>
                    <p className="text-[11px] text-navy-500 dark:text-night-muted">projects</p>
                  </div>
                </div>

                {/* Skills */}
                <div className="space-y-2.5 border-t border-navy-100 dark:border-night-border pt-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                    Verified Skills
                  </h2>
                  {profile.skills?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {profile.skills.map((skill) => (
                        <Badge key={skill} variant="primary" size="sm">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-navy-500 dark:text-night-muted">No skills listed yet.</p>
                  )}
                </div>
              </section>
            </aside>

            {/* Right About, Work Samples & Reviews Column */}
            <div className="space-y-6 lg:col-span-8">
              {/* About */}
              <section className="card-surface p-6 space-y-3">
                <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">About</h2>
                <p className="text-sm sm:text-base text-navy-700 dark:text-slate-300 leading-relaxed">
                  {profile.bio || 'Student freelancer ready to collaborate on campus projects.'}
                </p>
              </section>

              {/* Previous Work Samples */}
              <section className="card-surface p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Previous Work Samples</h2>
                  <Briefcase className="h-4 w-4 text-navy-400 dark:text-slate-400" />
                </div>

                {!profile.portfolio || profile.portfolio.length === 0 ? (
                  <p className="text-sm text-navy-500 dark:text-night-muted">No work samples uploaded yet.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {profile.portfolio.map((sample, idx) => (
                      <div
                        key={`${sample.title}_${idx}`}
                        className="rounded-xl border border-navy-200/80 dark:border-night-border bg-navy-50/50 dark:bg-night-surface p-4 space-y-2"
                      >
                        <Badge variant="default" size="sm">
                          {sample.category}
                        </Badge>
                        <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text">{sample.title}</h3>
                        <p className="text-xs text-navy-600 dark:text-night-muted leading-relaxed">
                          {sample.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Reviews & Rating Breakdown */}
              <ProfileReviewsSection
                profile={profile}
                reviews={reviews}
                ratingStats={ratingStats}
                isAuthenticated={isAuthenticated}
                currentUserId={user?.id}
              />
            </div>
          </div>
        )}
      </div>

      <ChatSafetyModal
        isOpen={isSafetyModalOpen}
        onClose={closeSafetyModal}
        onConfirm={confirmSafetyModal}
        isConfirming={isConfirmingSafety}
        error={safetyModalError}
      />
      <ReportTargetModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        targetType="user"
        targetId={profile?.id}
        targetLabel={profile?.fullName}
      />
    </PublicLayout>
  );
}
