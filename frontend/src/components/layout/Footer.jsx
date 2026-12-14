import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Mail, Globe, Share2 } from 'lucide-react';
import { Button, Modal } from '../common';
import { APP_NAME, APP_TAGLINE } from '../../utils/constants';

const INFO_MODALS = {
  contact: {
    title: 'Contact CampusCrew',
    description: 'CampusCrew student marketplace support information.',
    body: 'For partnership inquiries, campus ambassador interest, or support, reach out at hello@campuscrew.dev.',
  },
  terms: {
    title: 'Terms and Conditions',
    description: 'Platform collaboration terms for CampusCrew.',
    body: 'CampusCrew connects students for academic, technical, and creative collaboration. Online payment processing is not active on the platform yet.',
  },
  privacy: {
    title: 'Privacy Policy',
    description: 'How CampusCrew handles your account and task data.',
    body: 'Account profiles, tasks, proposals, and messages are stored securely in CampusCrew backend databases, and uploaded files are stored via Cloudinary. Physical pickup addresses are shared only with the freelancer whose proposal you accept.',
  },
};

/**
 * Responsive multi-column Footer with interactive info modals for Contact, Terms, and Privacy.
 */
export default function Footer() {
  const [activeModalKey, setActiveModalKey] = useState(null);
  const modalInfo = activeModalKey ? INFO_MODALS[activeModalKey] : null;

  return (
    <footer className="border-t border-navy-200 bg-white dark:border-night-border dark:bg-night-surface">
      <div className="container-app py-10 sm:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-3 sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white dark:bg-brand-600">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-bold text-navy-900 dark:text-night-text">
                {APP_NAME}
              </span>
            </Link>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              {APP_TAGLINE}
            </p>
            <p className="max-w-xs text-sm text-navy-600 leading-relaxed dark:text-night-muted">
              A trusted student-to-student freelance marketplace built to help college peers
              collaborate, ship real work, and turn skills into earnings.
            </p>
          </div>

          {/* Marketplace Links */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text">Marketplace</h3>
            <ul className="space-y-1.5 text-sm text-navy-600 dark:text-night-muted">
              <li>
                <Link
                  to="/explore"
                  className="inline-flex min-h-[36px] items-center hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  Explore Tasks
                </Link>
              </li>
              <li>
                <Link
                  to="/register?role=freelancer"
                  className="inline-flex min-h-[36px] items-center hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  Become a Freelancer
                </Link>
              </li>
              <li>
                <a
                  href="/#how-it-works"
                  className="inline-flex min-h-[36px] items-center hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  About CampusCrew
                </a>
              </li>
            </ul>
          </div>

          {/* Legal & Support */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text">Support & Legal</h3>
            <ul className="space-y-1.5 text-sm text-navy-600 dark:text-night-muted">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModalKey('contact')}
                  className="inline-flex min-h-[36px] items-center hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModalKey('terms')}
                  className="inline-flex min-h-[36px] items-center hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  Terms and Conditions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModalKey('privacy')}
                  className="inline-flex min-h-[36px] items-center hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          {/* Community / Social */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text">Connect</h3>
            <p className="text-sm text-navy-500 dark:text-night-muted">
              Follow CampusCrew campus updates and community highlights.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveModalKey('contact')}
                aria-label="Email CampusCrew"
                className="touch-target inline-flex items-center justify-center rounded-lg border border-navy-200 bg-navy-50 text-navy-600 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-600 dark:border-night-border dark:bg-night-card dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300 transition-colors"
              >
                <Mail className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModalKey('contact')}
                aria-label="CampusCrew Community Portal"
                className="touch-target inline-flex items-center justify-center rounded-lg border border-navy-200 bg-navy-50 text-navy-600 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-600 dark:border-night-border dark:bg-night-card dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300 transition-colors"
              >
                <Globe className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModalKey('contact')}
                aria-label="Share CampusCrew"
                className="touch-target inline-flex items-center justify-center rounded-lg border border-navy-200 bg-navy-50 text-navy-600 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-600 dark:border-night-border dark:bg-night-card dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300 transition-colors"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-navy-100 pt-6 text-xs text-navy-500 dark:border-night-border dark:text-night-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {APP_NAME}. Built for student collaboration.</p>
          <p>CampusCrew • Direct student collaboration (payments not active yet)</p>
        </div>
      </div>

      <Modal
        isOpen={Boolean(modalInfo)}
        onClose={() => setActiveModalKey(null)}
        title={modalInfo?.title}
        description={modalInfo?.description}
        footer={
          <Button variant="primary" onClick={() => setActiveModalKey(null)}>
            Got it
          </Button>
        }
      >
        <p className="text-sm text-navy-600 leading-relaxed dark:text-slate-300">{modalInfo?.body}</p>
      </Modal>
    </footer>
  );
}
