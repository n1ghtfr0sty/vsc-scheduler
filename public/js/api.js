/**
 * Escape user-provided strings to prevent XSS attacks.
 * Converts HTML-special characters to their entity equivalents.
 * Usage: element.textContent = escapeHtml(userInput);
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

window.escapeHtml = escapeHtml;

const API = {
  // CSRF token for state-changing requests. Populated from any API response that
  // includes `csrfToken` (login, register, /api/auth/me). The backend rejects
  // POST/PUT/DELETE/PATCH without a matching X-CSRF-Token header.
  csrfToken: null,

  async request(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Attach CSRF token on state-changing requests (safe methods don't need it).
    const method = (options.method || 'GET').toUpperCase();
    if (this.csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }

    const response = await fetch(endpoint, {
      ...options,
      headers,
      credentials: 'include'
    });

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      console.error('Non-JSON response:', response.status, response.statusText);
      throw new Error('Authentication required. Please log in again.');
    }

    const data = await response.json();

    // Capture/refresh the CSRF token whenever the backend sends one.
    if (data && typeof data === 'object' && data.csrfToken) {
      this.csrfToken = data.csrfToken;
    }

    if (!response.ok) {
      throw new Error(data.error || 'Request failed');
    }

    return data;
  },

  auth: {
    async register(email, password, name, phone) {
      return API.request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, name, phone })
      });
    },
    async login(email, password) {
      return API.request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
    },
    async logout() {
      return API.request('/api/auth/logout', { method: 'POST' });
    },
    async me() {
      return API.request('/api/auth/me');
    }
  },

  families: {
    async getAll() {
      return API.request('/api/families');
    },
    async getOne(id) {
      return API.request(`/api/families/${id}`);
    },
    async getMy() {
      return API.request('/api/families/my');
    },
    async update(id, data) {
      return API.request(`/api/families/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    }
  },

  players: {
    async getAll() {
      return API.request('/api/players');
    },
    async getOne(id) {
      return API.request(`/api/players/${id}`);
    },
    async create(data) {
      return API.request('/api/players', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/players/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/players/${id}`, { method: 'DELETE', keepalive: true });
    },
    async addToTeam(playerId, teamId) {
      return API.request(`/api/players/${playerId}/teams`, {
        method: 'POST',
        body: JSON.stringify({ team_id: teamId })
      });
    },
    async removeFromTeam(playerId, teamId) {
      return API.request(`/api/players/${playerId}/teams/${teamId}`, { method: 'DELETE' });
    }
  },

  teams: {
    async getAll() {
      return API.request('/api/teams');
    },
    async getMy() {
      return API.request('/api/teams/my');
    },
    async getPlayers(teamId) {
      return API.request(`/api/teams/${teamId}/players`);
    },
    async create(data) {
      return API.request('/api/teams', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/teams/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/teams/${id}`, { method: 'DELETE', keepalive: true });
    }
  },

  coaches: {
    async getAll() {
      return API.request('/api/coaches');
    },
    async candidates() {
      return API.request('/api/coaches/candidates');
    },
    async create(data) {
      return API.request('/api/coaches', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/coaches/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/coaches/${id}`, { method: 'DELETE', keepalive: true });
    },
    async assignToTeam(coachId, teamId) {
      return API.request(`/api/coaches/${coachId}/teams`, {
        method: 'POST',
        body: JSON.stringify({ team_id: teamId })
      });
    },
    async removeFromTeam(coachId, teamId) {
      return API.request(`/api/coaches/${coachId}/teams/${teamId}`, { method: 'DELETE' });
    }
  },

  coachSchedule: {
    async get() {
      return API.request('/api/coach-schedule');
    },
    async updatePreferences(data) {
      return API.request('/api/coach-schedule/preferences', {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    }
  },

  opponents: {
    async getAll() {
      return API.request('/api/opponents');
    },
    async create(data) {
      return API.request('/api/opponents', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/opponents/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/opponents/${id}`, { method: 'DELETE', keepalive: true });
    }
  },

  seasons: {
    async getAll() {
      return API.request('/api/seasons');
    },
    async create(data) {
      return API.request('/api/seasons', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/seasons/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/seasons/${id}`, { method: 'DELETE', keepalive: true });
    }
  },

  events: {
    async getAll(params = {}) {
      const query = new URLSearchParams(params).toString();
      return API.request(`/api/events${query ? '?' + query : ''}`);
    },
    async getOne(id) {
      return API.request(`/api/events/${id}`);
    },
    async create(data) {
      return API.request('/api/events', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/events/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/events/${id}`, { method: 'DELETE', keepalive: true });
    }
  },

  games: {
    async getAll(params = {}) {
      const query = new URLSearchParams(params).toString();
      return API.request(`/api/games${query ? '?' + query : ''}`);
    },
    async checkConflicts(params) {
      const query = new URLSearchParams(params).toString();
      return API.request(`/api/games/conflicts?${query}`);
    },
    async create(data) {
      return API.request('/api/games', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/games/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/games/${id}`, { method: 'DELETE', keepalive: true });
    }
  },

  users: {
    async getAll() {
      return API.request('/api/users');
    },
    async create(data) {
      return API.request('/api/users', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async update(id, data) {
      return API.request(`/api/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    async delete(id) {
      return API.request(`/api/users/${id}`, { method: 'DELETE' });
    },
    async updateRole(id, role) {
      return API.request(`/api/users/${id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role })
      });
    },
    async updatePermissions(id, permissions) {
      return API.request(`/api/users/${id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions })
      });
    }
  },

  settings: {
    async get() {
      return API.request('/api/settings');
    },
    async update(key, value) {
      return API.request('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ key, value })
      });
    },
    async export() {
      return API.request('/api/settings/export');
    },
    async import(data) {
      return API.request('/api/settings/import', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    }
  }
};
