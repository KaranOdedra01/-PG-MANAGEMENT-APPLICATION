import { MotionConfig } from 'framer-motion';
import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { CommandPalette } from './CommandPalette';
import { ChangePasswordModal } from './ChangePasswordModal';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { PageTransition } from './ui/Motion';

export const Layout = () => {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sd_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (document.querySelector('[aria-modal="true"]') && !commandOpen) return;
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen]);

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sd_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="workspace h-[100dvh] flex sd-ambient-canvas text-ink overflow-hidden transition-colors duration-200">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:z-[90] bg-surface p-3">Skip to content</a>
      <ChangePasswordModal />
      <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-hidden">
        <Navbar
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onOpenCommand={() => setCommandOpen(true)}
        />
        <main key={location.pathname} id="workspace-content" className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto w-full">
          <div className="max-w-7xl mx-auto">
            <ErrorBoundary>
              <PageTransition key={location.pathname}>
                <Outlet />
              </PageTransition>
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
    </MotionConfig>
  );
};

export default Layout;
