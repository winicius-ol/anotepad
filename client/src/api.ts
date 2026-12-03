export interface NoteResponse {
  exists: boolean;
  slug: string;
  title?: string;
  content?: string;
  canEdit?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminStats {
  totalNotes: number;
  totalChars: number;
  updatedLast24h: number;
}

export interface AdminNoteSummary {
  slug: string;
  title: string;
  content_preview: string;
  char_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminNoteDetail {
  slug: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export const SITE_TOKEN_KEY = 'anotepad_site_token';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const siteToken = localStorage.getItem(SITE_TOKEN_KEY);
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(siteToken ? { 'X-Site-Token': siteToken } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data as T;
}

export const siteAuthApi = {
  async status() {
    return request<{ required: boolean; unlocked: boolean }>('/api/site-auth/status');
  },
  async verify(password: string) {
    const res = await request<{ unlocked: boolean; token: string }>(
      '/api/site-auth/verify',
      {
        method: 'POST',
        body: JSON.stringify({ password }),
      }
    );
    if (res.token) {
      localStorage.setItem(SITE_TOKEN_KEY, res.token);
    }
    return res;
  },
};

export const notesApi = {
  get(slug: string) {
    return request<NoteResponse>(`/api/notes/${encodeURIComponent(slug)}`);
  },
  claim(slug: string, payload: { password: string; title?: string; content?: string }) {
    return request<NoteResponse>(`/api/notes/${encodeURIComponent(slug)}/claim`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  unlock(slug: string, password: string) {
    return request<{ canEdit: boolean }>(
      `/api/notes/${encodeURIComponent(slug)}/unlock`,
      {
        method: 'POST',
        body: JSON.stringify({ password }),
      }
    );
  },
  lock(slug: string) {
    return request<{ canEdit: boolean }>(
      `/api/notes/${encodeURIComponent(slug)}/lock`,
      {
        method: 'POST',
      }
    );
  },
  save(slug: string, payload: { title?: string; content: string }) {
    return request<{ slug: string; title: string; content: string; updatedAt: string }>(
      `/api/notes/${encodeURIComponent(slug)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },
};

export const adminApi = {
  me() {
    return request<{ authenticated: boolean }>('/api/admin/me');
  },
  login(password: string) {
    return request<{ authenticated: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
  logout() {
    return request<{ authenticated: boolean }>('/api/admin/logout', {
      method: 'POST',
    });
  },
  listNotes(q?: string) {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return request<{ stats: AdminStats; notes: AdminNoteSummary[] }>(
      `/api/admin/notes${query}`
    );
  },
  getNote(slug: string) {
    return request<AdminNoteDetail>(`/api/admin/notes/${encodeURIComponent(slug)}`);
  },
  createNote(payload: { slug: string; title?: string; content?: string; password: string }) {
    return request<AdminNoteDetail>('/api/admin/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateNote(
    slug: string,
    payload: { newSlug?: string; title?: string; content?: string; newPassword?: string }
  ) {
    return request<AdminNoteDetail>(`/api/admin/notes/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteNote(slug: string) {
    return request<{ deleted: boolean; slug: string }>(
      `/api/admin/notes/${encodeURIComponent(slug)}`,
      { method: 'DELETE' }
    );
  },
  getSitePassword() {
    return request<{ enabled: boolean }>('/api/admin/site-password');
  },
  setSitePassword(password: string) {
    return request<{ enabled: boolean }>('/api/admin/site-password', {
      method: 'PUT',
      body: JSON.stringify({ password }),
    });
  },
};
