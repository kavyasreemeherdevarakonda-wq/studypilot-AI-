import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  FileText,
  HelpCircle,
  Layers,
  CalendarDays,
  BarChart3,
  Timer,
  User,
  Menu,
  X,
  Sun,
  Moon,
  Flame,
  LogOut,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/materials', label: 'Materials & Notes', icon: FileText },
  { to: '/quizzes', label: 'AI Quizzes', icon: HelpCircle },
  { to: '/flashcards', label: 'Flashcards', icon: Layers },
  { to: '/planner', label: 'Study Planner', icon: CalendarDays },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/timer', label: 'Focus Timer', icon: Timer },
  { to: '/profile', label: 'Profile & Settings', icon: User },
];

export function AppShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );

  const initials = (profile?.full_name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#111827] border-r border-[#E7E2DA] dark:border-[#1E293B]">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#E7E2DA] dark:border-[#1E293B] shrink-0">
        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-[15px] tracking-tight text-[#0F172A] dark:text-[#F8FAFC] block leading-none">
              StudyPilot <span className="text-[#3B82F6] dark:text-[#60A5FA]">AI</span>
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-medium">
              Personal Study Tutor
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-[#F2ECE4] dark:hover:bg-[#1E293B]"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-[#93C5FD] shadow-sm'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F2ECE4]/70 dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Streak & Sign Out Footer */}
      <div className="p-3 border-t border-[#E7E2DA] dark:border-[#1E293B] space-y-2 shrink-0">
        <div className="flex items-center justify-between rounded-xl bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {profile?.current_streak || 0} Day Streak
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Goal: {profile?.daily_study_goal_minutes || 120}m/day
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-[#64748B] dark:text-[#94A3B8] hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF8F5] dark:bg-[#0B1120]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TopBar */}
        <header className="sticky top-0 z-30 h-16 bg-[#FAF8F5]/85 dark:bg-[#0B1120]/85 backdrop-blur-md border-b border-[#E7E2DA] dark:border-[#1E293B] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F8FAFC]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                {currentNav?.label || 'StudyPilot AI'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Streak pill */}
            <Link
              to="/timer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:opacity-90 transition"
              title="Open Pomodoro Focus Timer"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{profile?.current_streak || 0}</span>
            </Link>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F2ECE4] dark:hover:bg-[#1E293B] transition"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User menu link */}
            <Link
              to="/profile"
              className="flex items-center gap-2.5 pl-1 pr-2.5 py-1 rounded-full border border-[#E7E2DA] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F2ECE4]/60 dark:hover:bg-[#1E293B] transition"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white text-xs font-bold flex items-center justify-center">
                {initials}
              </div>
              <span className="hidden md:inline text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] max-w-[120px] truncate">
                {profile?.full_name || 'Student'}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
