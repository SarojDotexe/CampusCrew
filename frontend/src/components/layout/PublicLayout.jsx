import React from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

/**
 * Standard shell for all public marketplace pages.
 */
export default function PublicLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-navy-50 text-navy-900 dark:bg-night-bg dark:text-night-text">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
