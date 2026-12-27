'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Award,
  Megaphone,
  UserCircle,
} from 'lucide-react';
import { AppShell, type NavItem } from '@/components/common/AppShell';
import { USE_MOCK_DATA } from '@/lib/api-client';

const FACULTY_NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/faculty/dashboard',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    label: 'My Courses',
    href: '/faculty/courses',
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    label: 'My Timetable',
    href: '/faculty/timetable',
    icon: <CalendarClock className="h-4 w-4" />,
  },
  {
    label: 'Attendance',
    href: '/faculty/attendance',
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    label: 'Marks & Grades',
    href: '/faculty/grades',
    icon: <Award className="h-4 w-4" />,
  },
  {
    label: 'Announcements',
    href: '/faculty/announcements',
    icon: <Megaphone className="h-4 w-4" />,
  },
  {
    label: 'My Profile',
    href: '/faculty/profile',
    icon: <UserCircle className="h-4 w-4" />,
  },
];

interface StoredUser {
  name?: string;
  email?: string;
  role?: string;
}

export default function FacultyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(
    USE_MOCK_DATA
      ? { name: 'Dr. Ananya Sharma', email: 'Associate Professor • CSE', role: 'FACULTY' }
      : null
  );

  useEffect(() => {
    if (USE_MOCK_DATA) return;
    try {
      const stored = JSON.parse(
        localStorage.getItem('cms_auth_user') || 'null'
      ) as StoredUser | null;
      if (stored?.role === 'FACULTY') {
        setUser(stored);
      } else {
        router.replace('/login');
      }
    } catch {
      router.replace('/login');
    }
  }, [router]);

  if (!user) return null;

  return (
    <AppShell
      role="Faculty"
      userName={user.name || 'Faculty'}
      userSubtitle={user.email || 'Faculty Member'}
      navItems={FACULTY_NAV_ITEMS}
    >
      {children}
    </AppShell>
  );
}
