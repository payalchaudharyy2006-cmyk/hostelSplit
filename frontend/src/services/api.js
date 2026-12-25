const rawApiUrl = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');
const API_BASE = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';
const TOKEN_KEY = 'hostelsplit_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function getAuthToken() {
  try {
    return (
      window.localStorage.getItem(TOKEN_KEY) ||
      window.sessionStorage.getItem(TOKEN_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

export function setAuthToken(token, { remember = true } = {}) {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
    if (token) {
      const storage = remember ? window.localStorage : window.sessionStorage;
      storage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export async function apiRequest(path, options = {}) {
  const { skipAuthRedirect = false, headers: extraHeaders, ...fetchOptions } =
    options;
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extraHeaders || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    const networkError = new Error(
      rawApiUrl
        ? 'Unable to reach the server. Please check your internet connection and try again.'
        : 'Unable to reach the server. Make sure the backend is running on port 5000.'
    );
    networkError.status = 0;
    throw networkError;
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect && token) {
      setAuthToken(null);
      if (unauthorizedHandler) {
        unauthorizedHandler(
          payload.message || 'Your session has expired. Please log in again.'
        );
      }
    }

    const error = new Error(
      payload.message || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.details = payload.details;
    throw error;
  }

  return payload;
}

export const api = {
  health: () => apiRequest('/health', { skipAuthRedirect: true }),

  auth: {
    signup: (data) =>
      apiRequest('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(data),
        skipAuthRedirect: true,
      }),
    login: (data) =>
      apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
        skipAuthRedirect: true,
      }),
    me: () => apiRequest('/auth/me'),
  },

  dashboard: {
    get: () => apiRequest('/dashboard'),
  },

  groups: {
    list: () => apiRequest('/groups'),
    get: (id) => apiRequest(`/groups/${encodeURIComponent(id)}`),
    create: (data) =>
      apiRequest('/groups', { method: 'POST', body: JSON.stringify(data) }),
    join: (inviteCode) =>
      apiRequest('/groups/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      }),
    addMember: (groupId, member) =>
      apiRequest(`/groups/${encodeURIComponent(groupId)}/members`, {
        method: 'POST',
        body: JSON.stringify(member),
      }),
    removeMember: (groupId, memberId) =>
      apiRequest(
        `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
        {
          method: 'DELETE',
        }
      ),
  },

  expenses: {
    list: (filters) => {
      if (typeof filters === 'string') {
        return apiRequest(
          filters ? `/expenses?groupId=${encodeURIComponent(filters)}` : '/expenses'
        );
      }
      const params = new URLSearchParams();
      if (filters?.groupId) params.set('groupId', filters.groupId);
      if (filters?.startDate) params.set('startDate', filters.startDate);
      if (filters?.endDate) params.set('endDate', filters.endDate);
      const query = params.toString();
      return apiRequest(query ? `/expenses?${query}` : '/expenses');
    },
    get: (id) => apiRequest(`/expenses/${encodeURIComponent(id)}`),
    create: (data) =>
      apiRequest('/expenses', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) =>
      apiRequest(`/expenses/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id) =>
      apiRequest(`/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  balances: {
    list: (status = 'all', groupId = '') => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (groupId) params.set('groupId', groupId);
      return apiRequest(`/balances?${params.toString()}`);
    },
  },

  settlements: {
    list: (status = 'all', groupId = '') => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (groupId) params.set('groupId', groupId);
      return apiRequest(`/settlements?${params.toString()}`);
    },
    plan: (groupId) =>
      apiRequest(`/settlements/plan/${encodeURIComponent(groupId)}`),
    get: (id) => apiRequest(`/settlements/${encodeURIComponent(id)}`),
    create: (data) =>
      apiRequest('/settlements', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    markSettled: (id, method = 'Marked manually') =>
      apiRequest(`/settlements/${encodeURIComponent(id)}/settle`, {
        method: 'PATCH',
        body: JSON.stringify({ method }),
      }),
  },
};
