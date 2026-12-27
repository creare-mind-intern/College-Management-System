'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  BookOpen,
  Users,
  UserPlus,
  UserCheck,
  CalendarDays,
  Megaphone,
  Settings,
} from 'lucide-react';
import { AppShell, type NavItem } from '@/components/common/AppShell';
import { USE_MOCK_DATA } from '@/lib/api-client';

const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/admin/dashboard',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    label: 'Departments',
    href: '/admin/departments',
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    label: 'Courses',
    href: '/admin/courses',
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    label: 'Students',
    href: '/admin/students',
    icon: <Users className="h-4 w-4" />,
  },
  {
    label: 'Enrollment',
    href: '/admin/enrollment',
    icon: <UserPlus className="h-4 w-4" />,
  },
  {
    label: 'Faculty',
    href: '/admin/faculty',
    icon: <UserCheck className="h-4 w-4" />,
  },
  {
    label: 'Timetable',
    href: '/admin/timetable',
    icon: <CalendarDays className="h-4 w-4" />,
  },
  {
    label: 'Announcements',
    href: '/admin/announcements',
    icon: <Megaphone className="h-4 w-4" />,
  },
  {
    label: 'Settings',
    href: '/admin/settings',
    icon: <Settings className="h-4 w-4" />,
  },
];

interface StoredUser {
  name?: string;
  email?: string;
  role?: string;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(
    USE_MOCK_DATA ? { name: 'Manoj Kumar', email: 'System Administrator', role: 'ADMIN' } : null
  );

  useEffect(() => {
    if (USE_MOCK_DATA) return;
    try {
      const stored = JSON.parse(
        localStorage.getItem('cms_auth_user') || 'null'
      ) as StoredUser | null;
      if (stored?.role === 'ADMIN') {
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
      role="Admin"
      userName={user.name || 'Administrator'}
      userSubtitle={user.email || 'System Administrator'}
      navItems={ADMIN_NAV_ITEMS}
    >
      {children}
    </AppShell>
  );
}
