const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem('unicloud_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('unicloud_token', token);
  } else {
    localStorage.removeItem('unicloud_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(options.headers || {}),
  };

  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: isFormData
      ? options.body
      : options.body !== undefined && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

export function getLectureFileUrl(lectureId, inline = false) {
  const token = getToken();
  const params = new URLSearchParams();
  if (token) params.set('token', token);
  if (inline) params.set('inline', '1');
  return `${API_BASE}/lectures/${lectureId}/file?${params.toString()}`;
}

export function getSubmissionFileUrl(submissionId, inline = false) {
  const token = getToken();
  const params = new URLSearchParams();
  if (token) params.set('token', token);
  if (inline) params.set('inline', '1');
  return `${API_BASE}/assignments/submissions/${submissionId}/file?${params.toString()}`;
}

export function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
