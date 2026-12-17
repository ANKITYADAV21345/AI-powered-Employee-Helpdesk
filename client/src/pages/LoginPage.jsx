import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, User, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/authApi';

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    departmentId: '',
    jobTitle: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'hr_admin' ? '/admin/overview' : '/employee/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    authApi.departments().then((depts) => {
      setDepartments(depts);
      if (depts.length > 0) {
        setForm((prev) => ({ ...prev, departmentId: String(depts[0].id) }));
      }
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser =
        mode === 'login'
          ? await login({ email: form.email, password: form.password })
          : await register(form);
      navigate(loggedUser.role === 'hr_admin' ? '/admin/overview' : '/employee/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (roleType) => {
    setMode('login');
    setError('');
    if (roleType === 'admin') {
      setForm((prev) => ({ ...prev, email: 'hr.admin@acepeople.demo', password: 'Admin@123' }));
    } else {
      setForm((prev) => ({ ...prev, email: 'aarav.patel@acepeople.demo', password: 'Employee@123' }));
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-1/2 p-8 lg:p-14 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center font-bold text-xl">
              A
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">AcePeople AI</h1>
              <p className="text-xs text-indigo-200">Employee Helpdesk & People Intelligence</p>
            </div>
          </div>

          <div className="mt-12 max-w-lg">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" /> People Intelligence Loop Powered
            </span>
            <h2 className="text-3xl lg:text-4xl font-bold mt-4 leading-tight">
              Unified AI Support, RAG Knowledge & Career Growth.
            </h2>
            <p className="text-slate-300 mt-4 text-sm leading-relaxed">
              Every policy answer includes full RAG retrieval traces and confidence scores. Unanswered
              questions automatically trigger Knowledge Gaps for HR, closing the loop in real time.
            </p>
          </div>
        </div>

        <div className="mt-10 grid sm:grid-cols-2 gap-3 max-w-lg">
          <button
            type="button"
            onClick={() => fillDemo('employee')}
            className="text-left p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          >
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase">
              <User className="w-4 h-4" /> Employee Demo
            </div>
            <p className="text-sm font-medium mt-1">aarav.patel@acepeople.demo</p>
            <p className="text-xs text-slate-400 mt-0.5">Password: Employee@123</p>
          </button>

          <button
            type="button"
            onClick={() => fillDemo('admin')}
            className="text-left p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          >
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase">
              <Shield className="w-4 h-4" /> HR Admin Demo
            </div>
            <p className="text-sm font-medium mt-1">hr.admin@acepeople.demo</p>
            <p className="text-xs text-slate-400 mt-0.5">Password: Admin@123</p>
          </button>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:w-1/2 bg-slate-50 flex items-center justify-center p-6 lg:p-14">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <div className="flex gap-2 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Create Employee Account
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Priya Nair"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      value={form.departmentId}
                      onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                    <input
                      type="text"
                      required
                      value={form.jobTitle}
                      onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                      placeholder="Software Engineer"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@acepeople.demo"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>{submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In to AcePeople' : 'Register & Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-5 text-[11px] text-slate-500 text-center">
            All employee records & policies in this environment are fictional demo data.
          </p>
        </div>
      </div>
    </div>
  );
}
