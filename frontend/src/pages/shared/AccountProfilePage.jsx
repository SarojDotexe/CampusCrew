import React, { useMemo, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Avatar, Badge, Button, Input, Select } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { dashboardService } from '../../services/dashboardService';
import { ACADEMIC_YEARS, USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { parseSkillsInput } from '../../utils/validators';

/**
 * Editable profile management view shared by Client and Freelancer dashboards.
 */
export default function AccountProfilePage() {
  const { user, updateSessionUser } = useAuth();
  const isFreelancer = user?.role === USER_ROLES.FREELANCER;

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    college: user?.college || '',
    program: user?.program || '',
    academicYear: user?.academicYear || '',
    skillsInput: (user?.skills || []).join(', '),
    bio: user?.bio || '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const parsedSkills = useMemo(() => parseSkillsInput(form.skillsInput), [form.skillsInput]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (savedNotice) setSavedNotice(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updates = {
        fullName: form.fullName.trim() || user.fullName,
        college: form.college.trim(),
        bio: form.bio.trim(),
        ...(isFreelancer
          ? {
              program: form.program.trim(),
              academicYear: form.academicYear,
              skills: parsedSkills,
            }
          : {}),
      };
      const updatedUser = await dashboardService.updateUserProfile(user.id, updates);
      updateSessionUser(updatedUser);
      setSavedNotice(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout
      title={isFreelancer ? 'My Freelancer Profile' : 'My Profile'}
      subtitle="Keep your student information accurate across CampusCrew"
    >
      <div className="mx-auto max-w-3xl card-surface p-5 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 border-b border-navy-100 pb-5 sm:flex-row sm:items-center">
          <Avatar name={user?.fullName} size="xl" />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-navy-900">{user?.fullName}</h2>
              <Badge variant="primary" className="capitalize">
                {user?.role}
              </Badge>
            </div>
            <p className="text-sm text-navy-600">{user?.email}</p>
          </div>
        </div>

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>Profile updated and persisted in localStorage.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={form.fullName}
              onChange={handleChange('fullName')}
              required
            />
            <Input
              label="College / University Name"
              value={form.college}
              onChange={handleChange('college')}
              placeholder="e.g., Techno India University"
            />
          </div>

          {isFreelancer && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Program Enrolled"
                  value={form.program}
                  onChange={handleChange('program')}
                  placeholder="e.g., B.Tech Computer Science"
                />
                <Select
                  label="Current Academic Year"
                  value={form.academicYear}
                  onChange={handleChange('academicYear')}
                  options={ACADEMIC_YEARS}
                />
              </div>

              <div className="space-y-2">
                <Input
                  label="Skills"
                  value={form.skillsInput}
                  onChange={handleChange('skillsInput')}
                  helperText="Comma-separated list of skills"
                />
                {parsedSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {parsedSkills.map((skill) => (
                      <Badge key={skill} variant="primary" size="sm">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          <div>
            <label htmlFor="profile-bio" className="mb-1.5 block text-sm font-medium text-navy-800">
              Short Biography
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={form.bio}
              onChange={handleChange('bio')}
              placeholder="Share your background, coursework focus, or project interests..."
              className={cn(
                'w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900',
                'placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20'
              )}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              leftIcon={<Save className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              Save Profile Changes
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
