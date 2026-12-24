import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { ApiError, api } from '../../lib/api';

type ProviderFilter = 'all' | 'google' | 'linkedin';
type SocialRole = 'seeker' | 'recruiter' | 'admin';

interface SocialUser {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  role: SocialRole;
  isVerified: boolean;
  authProvider: string;
  googleId: string | null;
  linkedinId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface SocialUsersResponse {
  items: SocialUser[];
  total: number;
  googleCount: number;
  linkedinCount: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface SocialUserDraft {
  name: string;
  email: string;
  role: SocialRole;
  isVerified: boolean;
  googleId: string;
  linkedinId: string;
}

const PAGE_SIZE = 20;
const FILTERS: { id: ProviderFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'google', label: 'Google' },
  { id: 'linkedin', label: 'LinkedIn' },
];

function getErrorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Something went wrong. Please try again.';
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
}

function toDraft(user: SocialUser): SocialUserDraft {
  return {
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    googleId: user.googleId ?? '',
    linkedinId: user.linkedinId ?? '',
  };
}

export function SocialUsersPanel() {
  const [users, setUsers] = useState<SocialUser[]>([]);
  const [counts, setCounts] = useState({ total: 0, google: 0, linkedin: 0 });
  const [filter, setFilter] = useState<ProviderFilter>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingUser, setEditingUser] = useState<SocialUser | null>(null);
  const [draft, setDraft] = useState<SocialUserDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SocialUser | null>(null);
  const [dialogError, setDialogError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      provider: filter,
      search: query,
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    setLoading(true);
    setError('');
    void api
      .get<SocialUsersResponse>(`/api/admin/social-users?${params.toString()}`)
      .then((response) => {
        if (!active) return;
        setUsers(response.items);
        setCounts({
          total: response.total,
          google: response.googleCount,
          linkedin: response.linkedinCount,
        });
        setTotalPages(response.pagination.totalPages);
        if (page > Math.max(response.pagination.totalPages, 1)) {
          setPage(Math.max(response.pagination.totalPages, 1));
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(getErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter, page, query, refreshKey]);

  const openEdit = (user: SocialUser) => {
    setEditingUser(user);
    setDraft(toDraft(user));
    setDialogError('');
    setError('');
  };

  const closeEdit = () => {
    if (busy) return;
    setEditingUser(null);
    setDraft(null);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser || !draft) return;
    setBusy(true);
    setDialogError('');
    try {
      await api.patch<{ user: SocialUser }>(
        `/api/admin/social-users/${encodeURIComponent(editingUser.id)}`,
        {
          name: draft.name.trim(),
          email: draft.email.trim(),
          role: draft.role,
          isVerified: draft.isVerified,
          googleId: draft.googleId.trim(),
          linkedinId: draft.linkedinId.trim(),
        }
      );
      setEditingUser(null);
      setDraft(null);
      setRefreshKey((key) => key + 1);
    } catch (saveError: unknown) {
      setDialogError(getErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    setDialogError('');
    try {
      await api.delete(
        `/api/admin/social-users/${encodeURIComponent(confirmDelete.id)}`
      );
      setConfirmDelete(null);
      setRefreshKey((key) => key + 1);
    } catch (deleteError: unknown) {
      setDialogError(getErrorMessage(deleteError));
    } finally {
      setBusy(false);
    }
  };

  const copyProviderId = async (providerId: string) => {
    try {
      await navigator.clipboard.writeText(providerId);
      setCopiedId(providerId);
      window.setTimeout(() => setCopiedId(''), 1500);
    } catch {
      setError('Could not copy this provider ID. Select and copy it manually.');
    }
  };

  const updateDraft = <K extends keyof SocialUserDraft>(
    key: K,
    value: SocialUserDraft[K]
  ) => {
    setDialogError('');
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  };

  return (
    <div className="space-y-5">
      <header>
        <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
          Social Users
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Manage accounts connected through Google or LinkedIn.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Total Social Users', value: counts.total, color: 'text-[#0E2239]' },
          { label: 'Google Users', value: counts.google, color: 'text-[#4285F4]' },
          { label: 'LinkedIn Users', value: counts.linkedin, color: 'text-[#0A66C2]' },
        ].map((stat) => (
          <div key={stat.label} className="mh-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
            <p className={`mt-1 font-display text-2xl font-extrabold ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mh-card space-y-4 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, or provider ID"
              aria-label="Search social users"
              className="min-h-10 w-full rounded-xl border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#0E2239] outline-none focus:border-[#F25C19]"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2" aria-label="Provider filter">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => {
                  setPage(1);
                  setFilter(item.id);
                }}
                className={`font-nav min-h-9 cursor-pointer rounded-full px-3.5 text-xs font-semibold transition ${
                  filter === item.id
                    ? 'bg-[#0E2239] text-white'
                    : 'border border-[#E2E8F0] bg-white text-[#0E2239] hover:border-[#F25C19]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
          >
            <span className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="cursor-pointer rounded-lg border border-rose-200 bg-white px-3 py-1 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0]">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead className="bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Provider ID</th>
                <th className="px-4 py-3">Role &amp; verified</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading social users…
                    </span>
                  </td>
                </tr>
              ) : error && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    Social users could not be loaded.
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <p className="font-display text-sm font-bold text-[#0E2239]">
                      No Google or LinkedIn users found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try a different provider filter or search term.
                    </p>
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const providers = [
                    user.googleId || user.authProvider === 'google'
                      ? { label: 'Google', id: user.googleId, style: 'bg-blue-50 text-blue-700' }
                      : null,
                    user.linkedinId || user.authProvider === 'linkedin'
                      ? { label: 'LinkedIn', id: user.linkedinId, style: 'bg-sky-50 text-sky-800' }
                      : null,
                  ].filter(
                    (provider): provider is NonNullable<typeof provider> =>
                      provider !== null
                  );
                  return (
                    <tr key={user.id} className="align-top text-xs text-[#0E2239]">
                      <td className="px-4 py-3">
                        <div className="flex min-w-[210px] items-center gap-2.5">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCE8F2] text-[#0E2239]">
                              <UserRound className="h-4 w-4" />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate font-bold">{user.name}</span>
                            <span className="mt-0.5 block truncate text-slate-500">
                              {user.email}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {providers.map((provider) => (
                            <span
                              key={provider.label}
                              className={`rounded-full px-2 py-1 text-[10px] font-bold ${provider.style}`}
                            >
                              {provider.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="max-w-[230px] space-y-1 px-4 py-3">
                        {providers.map(
                          (provider) =>
                            provider.id && (
                              <div
                                key={provider.label}
                                className="flex items-center gap-1.5"
                              >
                                <code
                                  title={provider.id}
                                  className="block max-w-[190px] truncate rounded bg-slate-50 px-1.5 py-1 font-mono text-[10px] text-slate-600"
                                >
                                  {provider.id}
                                </code>
                                <button
                                  type="button"
                                  title={`Copy ${provider.label} ID`}
                                  aria-label={`Copy ${provider.label} ID`}
                                  onClick={() => void copyProviderId(provider.id!)}
                                  className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                                >
                                  {copiedId === provider.id ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            )
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="block capitalize">{user.role}</span>
                        <span
                          className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            user.isVerified
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {user.isVerified && <ShieldCheck className="h-3 w-3" />}
                          {user.isVerified ? 'Verified' : 'Unverified'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(user)}
                            className="min-h-8 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold hover:border-[#F25C19]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDelete(user);
                              setDialogError('');
                              setError('');
                            }}
                            aria-label={`Delete ${user.name}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            {users.length > 0
              ? `Page ${page} of ${Math.max(totalPages, 1)}`
              : 'No results'}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              className="min-h-9 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 font-semibold text-[#0E2239] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
              className="min-h-9 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 font-semibold text-[#0E2239] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {editingUser && draft && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0E2239]/55 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEdit();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="social-user-edit-title"
            className="max-h-full w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#E2E8F0] p-5 sm:p-6">
              <div>
                <h3
                  id="social-user-edit-title"
                  className="font-display text-lg font-extrabold text-[#0E2239]"
                >
                  Edit social user
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Update account details and connected provider IDs.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit form"
                onClick={closeEdit}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(event) => void handleSave(event)} className="space-y-4 p-5 sm:p-6">
              {dialogError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
                >
                  {dialogError}
                </p>
              )}
              <label className="block text-xs font-semibold text-[#0E2239]">
                Name
                <input
                  required
                  minLength={1}
                  maxLength={120}
                  value={draft.name}
                  onChange={(event) => updateDraft('name', event.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm outline-none focus:border-[#F25C19]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#0E2239]">
                Email
                <input
                  required
                  type="email"
                  maxLength={254}
                  value={draft.email}
                  onChange={(event) => updateDraft('email', event.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm outline-none focus:border-[#F25C19]"
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#0E2239]">
                  Role
                  <select
                    value={draft.role}
                    onChange={(event) =>
                      updateDraft('role', event.target.value as SocialRole)
                    }
                    className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm outline-none focus:border-[#F25C19]"
                  >
                    <option value="seeker">Job seeker</option>
                    <option value="recruiter">Recruiter</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-semibold text-[#0E2239]">
                  <input
                    type="checkbox"
                    checked={draft.isVerified}
                    onChange={(event) =>
                      updateDraft('isVerified', event.target.checked)
                    }
                    className="h-4 w-4 accent-[#F25C19]"
                  />
                  Verified account
                </label>
              </div>
              <label className="block text-xs font-semibold text-[#0E2239]">
                Google ID
                <input
                  maxLength={255}
                  value={draft.googleId}
                  onChange={(event) => updateDraft('googleId', event.target.value)}
                  placeholder="Empty removes the linked Google ID"
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 font-mono text-xs outline-none focus:border-[#F25C19]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#0E2239]">
                LinkedIn ID
                <input
                  maxLength={255}
                  value={draft.linkedinId}
                  onChange={(event) =>
                    updateDraft('linkedinId', event.target.value)
                  }
                  placeholder="Empty removes the linked LinkedIn ID"
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 font-mono text-xs outline-none focus:border-[#F25C19]"
                />
              </label>
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={closeEdit}
                  className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0E2239] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-orange inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0E2239]/55 px-4 py-6 backdrop-blur-sm">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="social-user-delete-title"
            className="w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-2xl sm:p-6"
          >
            <h3
              id="social-user-delete-title"
              className="font-display text-lg font-extrabold text-[#0E2239]"
            >
              Delete this social user?
            </h3>
            <p className="mt-2 break-words text-sm text-slate-600">
              {confirmDelete.name} · {confirmDelete.email}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              This account and its associated data will be permanently deleted.
              This action cannot be undone.
            </p>
            {dialogError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
              >
                {dialogError}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(null)}
                className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#0E2239]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete permanently
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
