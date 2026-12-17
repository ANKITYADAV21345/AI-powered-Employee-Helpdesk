import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Bot,
  Ticket,
  GitBranch,
  TrendingUp,
  BookOpen,
  BarChart3,
  FileUp,
  Sparkles,
  CheckSquare,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { analyticsApi } from '../services/analyticsApi';

const EMPLOYEE_NAV = [
  { to: '/employee/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/employee/copilot', label: 'AcePilot Copilot', icon: Bot },
  { to: '/employee/tickets', label: 'My Tickets', icon: Ticket },
  { to: '/employee/workflows', label: 'Self-Service Workflows', icon: GitBranch },
  { to: '/employee/growth', label: 'MyGrowth Skills', icon: TrendingUp },
  { to: '/employee/policies', label: 'Policy Library', icon: BookOpen },
];

const ADMIN_NAV = [
  { to: '/admin/overview', label: 'Command Center', icon: LayoutDashboard },
  { to: '/admin/analytics', label: 'People Intelligence', icon: BarChart3 },
  { to: '/admin/knowledge-gaps', label: 'Knowledge Gap Loop', icon: Sparkles },
  { to: '/admin/knowledge', label: 'PDF Knowledge Studio', icon: FileUp },
  { to: '/admin/tickets', label: 'Ticket Operations', icon: Ticket },
  { to: '/admin/workflows', label: 'Workflow Approvals', icon: CheckSquare },
  { to: '/admin/audit', label: 'Audit & AI Health', icon: ShieldCheck },
];

export default function PortalLayout({ portal }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    analyticsApi.getHealth().then(setHealth).catch(() => {});
  }, []);

  const navItems = portal === 'admin' ? ADMIN_NAV : EMPLOYEE_NAV;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-68 bg-slate-950 text-slate-100 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center font-bold text-white">
                A
              </div>
              <span className="font-bold text-lg tracking-tight">AcePeople AI</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1 uppercase tracking-wider">
              {portal === 'admin' ? 'Admin / HR Command Center' : 'Employee Self-Service Portal'}
            </p>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          {health && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 text-xs">
              <div className="flex items-center gap-2 font-medium text-slate-200">
                <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                <span>
                  {health.ai?.geminiConfigured ? 'Gemini + Fallback Ready' : 'Keyword & Rule Fallback'}
                </span>
              </div>
              <p className="text-slate-400 mt-1">
                DB: <span className="text-emerald-400">{health.database?.status}</span>
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
              <p className="text-xs text-slate-400 truncate">{user?.job_title}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-3.5 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{user?.department_name}</span>
              <span className="mx-2">•</span>
              <span>{user?.employee_code}</span>
              <span className="mx-2">•</span>
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                Fictional Demo Environment
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-500 hidden sm:block">
            Role:{' '}
            <span className="font-semibold text-slate-800 uppercase">
              {user?.role === 'hr_admin' ? 'HR Admin' : 'Employee'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
