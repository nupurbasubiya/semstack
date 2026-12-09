import {
  ActivityLogRecord,
  NoteRecord,
  PasswordResetRequestRecord,
  PlatformStats,
  ReportRecord,
  ReportStatus,
  UserProfile,
  UserRole,
} from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'SemStack-Client');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export interface NotesQueryParams {
  q?: string;
  course?: string;
  semester?: string;
  subject?: string;
  unit?: string;
  sort?: 'newest' | 'popular';
  page?: number;
  limit?: number;
}

export interface NotesListResponse {
  items: NoteRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  facets: {
    courses: string[];
    semesters: string[];
    subjects: string[];
    units: string[];
  };
}

export interface LibraryResponse {
  bookmarks: NoteRecord[];
  uploads: NoteRecord[];
  downloads: Array<{
    id: string;
    userId: string;
    noteId: string;
    downloadedAt: string;
    note: NoteRecord;
  }>;
}

export interface AdminOverviewResponse {
  stats: {
    totalUsers: number;
    reviewers: number;
    admins: number;
    totalNotes: number;
    approvedNotes: number;
    pendingNotes: number;
    rejectedNotes: number;
    openReports: number;
    totalDownloads: number;
  };
  users: UserProfile[];
  notes: NoteRecord[];
  reports: ReportRecord[];
  activityLogs: ActivityLogRecord[];
  passwordResets: PasswordResetRequestRecord[];
}

export const api = {
  getStats: () => request<PlatformStats>('/api/stats'),

  getAuthStatus: () =>
    request<{
      adminClaimed: boolean;
      requiresBootstrapSecret: boolean;
      user: UserProfile | null;
    }>('/api/auth/status'),

  register: async (payload: { fullName: string; email: string; password: string }) => {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res.user;
  },

  claimAdmin: async (payload: {
    fullName: string;
    email: string;
    password: string;
    bootstrapSecret?: string;
  }) => {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res.user;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res.user;
  },

  logout: async () => {
    await request('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
  },

  forgotPassword: (email: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  updateProfile: (fullName: string) =>
    request<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName }),
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getNotes: (params: NotesQueryParams = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.course && params.course !== 'ALL') qs.set('course', params.course);
    if (params.semester && params.semester !== 'ALL') qs.set('semester', params.semester);
    if (params.subject && params.subject !== 'ALL') qs.set('subject', params.subject);
    if (params.unit && params.unit !== 'ALL') qs.set('unit', params.unit);
    if (params.sort) qs.set('sort', params.sort);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return request<NotesListResponse>(`/api/notes?${qs.toString()}`);
  },

  getNoteDetail: (id: string) =>
    request<{ note: NoteRecord; isBookmarked: boolean }>(`/api/notes/${encodeURIComponent(id)}`),

  deleteNote: (id: string) =>
    request<{ ok: boolean }>(`/api/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  uploadNoteWithProgress: (
    formData: FormData,
    onProgress: (percent: number) => void
  ): Promise<{ note: NoteRecord }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/notes', true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-Requested-With', 'SemStack-Client');
      if (inMemoryToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${inMemoryToken}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.round((event.loaded / event.total) * 100);
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed as unknown as { note: NoteRecord });
          } else {
            reject(
              new ApiError(
                typeof parsed.error === 'string' ? parsed.error : `Upload failed (${xhr.status})`,
                xhr.status
              )
            );
          }
        } catch {
          reject(new ApiError(`Upload failed (${xhr.status})`, xhr.status));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError('Network error while uploading PDF.', 0));
      };

      xhr.send(formData);
    });
  },

  getLibrary: () => request<LibraryResponse>('/api/library'),

  toggleBookmark: (noteId: string) =>
    request<{ bookmarked: boolean }>(`/api/bookmarks/${encodeURIComponent(noteId)}`, {
      method: 'POST',
    }),

  submitReport: (noteId: string, reason: string) =>
    request<{ report: ReportRecord }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ noteId, reason }),
    }),

  getReviewQueue: () =>
    request<{ pending: NoteRecord[]; reviewed: NoteRecord[] }>('/api/review/notes'),

  approveNote: (id: string) =>
    request<{ note: NoteRecord }>(`/api/review/notes/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    }),

  rejectNote: (id: string, rejectionReason: string) =>
    request<{ note: NoteRecord }>(`/api/review/notes/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    }),

  getAdminOverview: () => request<AdminOverviewResponse>('/api/admin/overview'),

  updateUserRole: (uid: string, role: UserRole) =>
    request<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(uid)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  adminResetUserPassword: (uid: string, newPassword: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(uid)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),

  resolveReport: (
    id: string,
    payload: { status: ReportStatus; resolutionNote?: string; removeNote?: boolean }
  ) =>
    request<{ report: ReportRecord }>(`/api/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
