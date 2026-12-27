import Link from 'next/link';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="animate-slide-up text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-indigo-600">
            TEAM-71851 • CM-PROJ-020
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            College Management System
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
            One unified academic platform for Administrators, Faculty, and
            Students. Sign in to access your role-based workspace.
          </p>
          <div className="mt-6">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow active:scale-[0.98]"
            >
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="animate-slide-up mt-10 grid gap-5 sm:mt-12 md:grid-cols-3">
          <Link
            href="/admin/dashboard"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md sm:p-6"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-200 group-hover:scale-105">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Admin Portal
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Manage departments, courses, student enrollment, faculty
                assignments, timetables, and announcements.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-indigo-600 transition-all group-hover:gap-3">
              <span>Open Admin</span>
              <ArrowRight className="h-4 w-4" />
            </div>
          </Link>

          <Link
            href="/faculty/dashboard"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md sm:p-6"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-transform duration-200 group-hover:scale-105">
                <BookOpenCheck className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Faculty Portal
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                View assigned courses, teaching schedule, mark session
                attendance, and publish student grades.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-600 transition-all group-hover:gap-3">
              <span>Open Faculty</span>
              <ArrowRight className="h-4 w-4" />
            </div>
          </Link>

          <Link
            href="/student/dashboard"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-sky-300 hover:shadow-md sm:p-6"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-transform duration-200 group-hover:scale-105">
                <Users className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Student Portal
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Track timetable, attendance records, published grades,
                announcements, and academic profile.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-sky-600 transition-all group-hover:gap-3">
              <span>Open Student</span>
              <ArrowRight className="h-4 w-4" />
            </div>
          </Link>
        </div>
      </div>

      <footer className="mt-12 text-center text-xs text-slate-400">
        CampusCore Academic Platform • College Management System
      </footer>
    </div>
  );
}
