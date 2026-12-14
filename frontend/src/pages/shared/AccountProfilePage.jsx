import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Save, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Avatar, Badge, Button, Input, Select } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { dashboardService } from '../../services/dashboardService';
import { uploadService } from '../../services/uploadService';
import { ACADEMIC_YEARS, USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { parseSkillsInput } from '../../utils/validators';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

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

  const [pendingAvatarFile, setPendingAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState(user?.avatar || '');
  const [removeAvatarRequested, setRemoveAvatarRequested] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const fileInputRef = useRef(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl && avatarPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const parsedSkills = useMemo(() => parseSkillsInput(form.skillsInput), [form.skillsInput]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (savedNotice) setSavedNotice(false);
    if (saveError) setSaveError('');
  };

  const handleAvatarSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError('');
    setSavedNotice(false);

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setAvatarError('Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Profile image must be 5 MB or smaller.');
      return;
    }

    if (avatarPreviewUrl && avatarPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }

    setPendingAvatarFile(file);
    setRemoveAvatarRequested(false);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveAvatar = () => {
    if (avatarPreviewUrl && avatarPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    setPendingAvatarFile(null);
    setAvatarPreviewUrl('');
    setRemoveAvatarRequested(true);
    setAvatarError('');
    setSavedNotice(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError('');
    setSavedNotice(false);

    try {
      let profilePictureUpdate;
      if (pendingAvatarFile) {
        const uploaded = await uploadService.uploadFiles([{ rawFile: pendingAvatarFile }], 'avatars');
        if (uploaded[0]?.url) {
          profilePictureUpdate = {
            url: uploaded[0].url,
            publicId: uploaded[0].publicId || '',
          };
        }
      } else if (removeAvatarRequested) {
        profilePictureUpdate = { url: '', publicId: '' };
      }

      const updates = {
        fullName: form.fullName.trim() || user.fullName,
        college: form.college.trim(),
        bio: form.bio.trim(),
        ...(profilePictureUpdate !== undefined ? { profilePicture: profilePictureUpdate } : {}),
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
      setPendingAvatarFile(null);
      setRemoveAvatarRequested(false);
      setAvatarPreviewUrl(updatedUser.avatar || '');
      setSavedNotice(true);
    } catch (err) {
      setSaveError(err.message || 'Unable to save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout
      title={isFreelancer ? 'My Freelancer Profile' : 'My Profile'}
      subtitle="Keep your student information and profile photo accurate across CampusCrew"
    >
      <div className="mx-auto max-w-3xl card-surface p-5 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 border-b border-navy-100 dark:border-night-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar src={avatarPreviewUrl} name={form.fullName || user?.fullName} size="xl" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-navy-900 dark:text-night-text">{user?.fullName}</h2>
                <Badge variant="primary" className="capitalize">
                  {user?.role}
                </Badge>
              </div>
              <p className="text-sm text-navy-600 dark:text-slate-300">{user?.email}</p>
              <p className="text-xs text-navy-500 dark:text-night-muted">
                JPG, PNG, or WEBP up to 5 MB. Click Save Profile Changes after selecting a photo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleAvatarSelect}
              className="sr-only"
              aria-label="Upload profile image"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Camera className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              {avatarPreviewUrl ? 'Change Photo' : 'Upload Photo'}
            </Button>
            {avatarPreviewUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={handleRemoveAvatar}
                className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300"
              >
                Remove
              </Button>
            )}
          </div>
        </div>

        {(avatarError || saveError) && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 p-3.5 text-sm text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{avatarError || saveError}</span>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3.5 text-sm text-emerald-800 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>Profile updated and saved to your account.</span>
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
            <label htmlFor="profile-bio" className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
              Short Biography
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={form.bio}
              onChange={handleChange('bio')}
              placeholder="Share your background, coursework focus, or project interests..."
              className={cn(
                'w-full rounded-lg border border-navy-300 dark:border-night-border bg-white dark:bg-night-surface px-3.5 py-2.5 text-base sm:text-sm text-navy-900 dark:text-night-text',
                'placeholder:text-navy-400 dark:placeholder:text-night-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20'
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
