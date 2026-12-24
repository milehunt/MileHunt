import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { ApiError, api } from '../../lib/api';
import type { AdminPermission } from '../../types';

interface Employee {
  id: string;
  name: string;
  email: string;
  permissions: AdminPermission[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface EmployeeDraft {
  name: string;
  email: string;
  password: string;
  isActive: boolean;
  permissions: AdminPermission[];
}

const PERMISSIONS: { key: AdminPermission; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'recruiter_approvals', label: 'Recruiter Approvals' },
  { key: 'job_moderation', label: 'Job Moderation' },
  { key: 'users', label: 'Users' },
  { key: 'social_users', label: 'Social Users' },
  { key: 'reports', label: 'Reports' },
  { key: 'sent_emails', label: 'Sent Emails' },
  { key: 'ads_manager', label: 'Ads Manager' },
  { key: 'plans_revenue', label: 'Plans & Revenue' },
  { key: 'audit_log', label: 'Audit Log' },
  { key: 'settings', label: 'Settings' },
  { key: 'employees', label: 'Employees' },
];

function getErrorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Unable to complete this request.';
}

const emptyDraft = (): EmployeeDraft => ({
  name: '',
  email: '',
  password: '',
  isActive: true,
  permissions: [],
});

export function EmployeesPanel({ canManage }: { canManage: boolean }) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [draft, setDraft] = useState<EmployeeDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const { items } = await api.get<{ items: Employee[] }>('/api/admin/employees');
      setEmployees(items);
      setPageError(null);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const startCreate = () => {
    setEditing(null);
    setDraft(emptyDraft());
    setFormError(null);
    setModalOpen(true);
  };

  const startEdit = (employee: Employee) => {
    setEditing(employee);
    setDraft({
      name: employee.name,
      email: employee.email,
      password: '',
      isActive: employee.isActive,
      permissions: employee.permissions,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const togglePermission = (permission: AdminPermission) => {
    setDraft((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }));
  };

  const saveEmployee = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!editing && draft.password.length < 8) {
      setFormError('Temporary password must be at least 8 characters.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        email: draft.email.trim().toLowerCase(),
        permissions: draft.permissions,
        isActive: draft.isActive,
        ...(draft.password ? { password: draft.password } : {}),
      };
      if (editing) {
        await api.patch(`/api/admin/employees/${encodeURIComponent(editing.id)}`, payload);
      } else {
        await api.post('/api/admin/employees', payload);
      }
      setEditing(null);
      setModalOpen(false);
      await refresh();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (employee: Employee) => {
    setPageError(null);
    try {
      await api.patch(`/api/admin/employees/${encodeURIComponent(employee.id)}`, {
        isActive: !employee.isActive,
      });
      await refresh();
    } catch (error) {
      setPageError(getErrorMessage(error));
    }
  };

  const deleteEmployee = async (employee: Employee) => {
    if (!window.confirm(`Permanently delete ${employee.name} (${employee.email})?`)) return;
    setPageError(null);
    try {
      await api.delete(`/api/admin/employees/${encodeURIComponent(employee.id)}`);
      await refresh();
    } catch (error) {
      setPageError(getErrorMessage(error));
    }
  };

  const activeCount = employees.filter((employee) => employee.isActive).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            Employees ({employees.length})
          </h2>
          <p className="mt-1 text-xs text-slate-500">{activeCount} active · {employees.length - activeCount} disabled</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={startCreate}
            className="btn-orange inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold"
          >
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        )}
      </div>

      {pageError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{pageError}</span>
          <button type="button" onClick={() => void refresh()} className="cursor-pointer font-bold underline">Retry</button>
        </div>
      )}

      <div className="mh-card overflow-hidden rounded-3xl">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading employees...
          </div>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 font-semibold text-[#0E2239]">No employees yet</p>
            <p className="mt-1 text-sm text-slate-500">Add an employee and grant only the sections they need.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Assigned Permissions</th>
                  {canManage && <th className="px-5 py-3 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {employees.map((employee) => (
                  <tr key={employee.id}>
                    <td className="px-5 py-4 font-bold text-[#0E2239]">{employee.name}</td>
                    <td className="px-5 py-4 text-slate-600">{employee.email}</td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${employee.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {employee.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex max-w-[330px] flex-wrap gap-1">
                        {employee.permissions.length === 0 ? (
                          <span className="text-xs text-slate-400">None</span>
                        ) : employee.permissions.slice(0, 3).map((permission) => (
                          <span key={permission} className="rounded-full bg-sky-50 px-2 py-1 text-[10px] font-semibold text-sky-800">
                            {PERMISSIONS.find((item) => item.key === permission)?.label ?? permission}
                          </span>
                        ))}
                        {employee.permissions.length > 3 && (
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
                            +{employee.permissions.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    {canManage && <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => startEdit(employee)} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-bold text-[#0E2239] hover:border-[#F25C19]">
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button type="button" onClick={() => void toggleActive(employee)} className={`min-h-9 cursor-pointer rounded-lg border px-2.5 text-xs font-bold ${employee.isActive ? 'border-amber-200 text-amber-800 hover:bg-amber-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}>
                          {employee.isActive ? 'Disable' : 'Enable'}
                        </button>
                        <button type="button" aria-label={`Delete ${employee.name}`} onClick={() => void deleteEmployee(employee)} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <EmployeeModal
          open={modalOpen}
          editing={editing}
          draft={draft}
          saving={saving}
          error={formError}
          onClose={() => {
            setEditing(null);
            setDraft(emptyDraft());
            setFormError(null);
            setModalOpen(false);
          }}
          onSubmit={saveEmployee}
          onChange={setDraft}
          onTogglePermission={togglePermission}
        />
      )}
    </div>
  );
}

function EmployeeModal({
  open,
  editing,
  draft,
  saving,
  error,
  onClose,
  onSubmit,
  onChange,
  onTogglePermission,
}: {
  open: boolean;
  editing: Employee | null;
  draft: EmployeeDraft;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  onChange: (update: (current: EmployeeDraft) => EmployeeDraft) => void;
  onTogglePermission: (permission: AdminPermission) => void;
}) {
  if (!open) return null;
  const setField = <K extends keyof EmployeeDraft>(key: K, value: EmployeeDraft[K]) =>
    onChange((current) => ({ ...current, [key]: value }));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#0E2239]/55 px-4 py-6 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="employee-modal-title" className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <form onSubmit={onSubmit}>
          <div className="flex items-start justify-between border-b border-[#E2E8F0] p-5 sm:p-6">
            <div>
              <h2 id="employee-modal-title" className="font-display text-xl font-extrabold text-[#0E2239]">
                {editing ? 'Edit Employee' : 'Add Employee'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">Grant only the admin sections this employee needs.</p>
            </div>
            <button type="button" aria-label="Close employee form" onClick={onClose} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-slate-500">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold text-[#0E2239]">
                Full Name
                <input required minLength={2} maxLength={100} value={draft.name} onChange={(event) => setField('name', event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm font-normal outline-none focus:border-[#F25C19]" />
              </label>
              <label className="text-xs font-bold text-[#0E2239]">
                Email
                <input required type="email" maxLength={254} value={draft.email} onChange={(event) => setField('email', event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm font-normal outline-none focus:border-[#F25C19]" />
              </label>
            </div>

            <label className="block text-xs font-bold text-[#0E2239]">
              {editing ? 'Reset Password (optional)' : 'Temporary Password'}
              <input
                required={!editing}
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={draft.password}
                onChange={(event) => setField('password', event.target.value)}
                placeholder={editing ? 'Leave blank to keep current password' : 'At least 8 characters'}
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm font-normal outline-none focus:border-[#F25C19]"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#0E2239]">
              <input type="checkbox" checked={draft.isActive} onChange={(event) => setField('isActive', event.target.checked)} className="h-4 w-4 accent-[#F25C19]" />
              Active account
            </label>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0E2239]">Admin section permissions</h3>
                <div className="flex gap-2">
                  <button type="button" onClick={() => onChange((current) => ({ ...current, permissions: PERMISSIONS.map((item) => item.key) }))} className="cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-bold text-[#0E2239] hover:bg-[#F8FAFC]">
                    Select All
                  </button>
                  <button type="button" onClick={() => onChange((current) => ({ ...current, permissions: [] }))} className="cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-bold text-[#0E2239] hover:bg-[#F8FAFC]">
                    Clear All
                  </button>
                </div>
              </div>
              <div className="grid gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-2">
                {PERMISSIONS.map(({ key, label }) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-[#0E2239] hover:bg-white">
                    <input type="checkbox" checked={draft.permissions.includes(key)} onChange={() => onTogglePermission(key)} className="h-4 w-4 accent-[#F25C19]" />
                    {label}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">Employees access only checked sections. Employee management changes remain admin-only.</p>
            </div>

            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] p-5 sm:p-6">
            <button type="button" onClick={onClose} className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#0E2239]">Cancel</button>
            <button type="submit" disabled={saving} className="btn-orange inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editing ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
