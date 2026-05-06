/**
 * API client — fetch wrapper for backend REST API (Tenant Aware)
 */
const API = {
  base: '/api',

  getToken() {
    return localStorage.getItem('token');
  },

  setToken(token) {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  },

  async request(path, options = {}) {
    const url = this.base + path;
    const token = this.getToken();
    
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers
    };
    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }
    try {
      const res = await fetch(url, config);
      if (res.status === 401 && path !== '/auth/login') {
        this.setToken(null);
        window.location.hash = '#/login';
        throw new Error('Unauthorized');
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || 'Request failed');
      }
      const ct = res.headers.get('content-type');
      if (ct && ct.includes('text/csv')) return res.text();
      return res.json();
    } catch (e) {
      console.error('API Error:', e);
      throw e;
    }
  },

  get(path) { return this.request(path); },
  post(path, body) { return this.request(path, { method: 'POST', body }); },
  put(path, body) { return this.request(path, { method: 'PUT', body }); },
  patch(path, body) { return this.request(path, { method: 'PATCH', body }); },
  del(path) { return this.request(path, { method: 'DELETE' }); },

  // Auth Shortcuts
  login(email, password) { return this.post('/auth/login', { email, password }); },
  register(tenantName, email, password) { return this.post('/auth/register', { tenantName, email, password }); },
  me() { return this.get('/auth/me'); },

  // Shortcuts
  getDashboard() { return this.get('/dashboard'); },
  getRules() { return this.get('/rules'); },
  getRule(id) { return this.get(`/rules/${id}`); },
  createRule(data) { return this.post('/rules', data); },
  updateRule(id, data) { return this.put(`/rules/${id}`, data); },
  deleteRule(id) { return this.del(`/rules/${id}`); },
  toggleRule(id) { return this.patch(`/rules/${id}/toggle`); },
  testRule(text) { return this.post('/rules/test', { text }); },
  getLeads(params) { return this.get('/leads?' + new URLSearchParams(params)); },
  deleteLead(id) { return this.del(`/leads/${id}`); },
  exportLeads() { return this.get('/leads/export'); },
  getLogs(params) { return this.get('/logs?' + new URLSearchParams(params)); },
  getConversations(params) { return this.get('/conversations?' + new URLSearchParams(params)); },
  getConversationHistory(id) { return this.get(`/conversations/${id}/history`); },
  getSettings() { return this.get('/settings'); },
  updateSettings(data) { return this.put('/settings', data); },
  getMedia(refresh = false) { return this.get(`/media${refresh ? '?refresh=true' : ''}`); },
  
  // Instagram Accounts
  getAccounts() { return this.get('/accounts'); },
  addAccount(data) { return this.post('/accounts', data); },
  deleteAccount(id) { return this.del(`/accounts/${id}`); },

  // Customer Profiles & Notes
  getCustomerProfile(igUserId) { return this.get(`/customers/${igUserId}`); },
  getCustomerNotes(igUserId) { return this.get(`/customers/${igUserId}/notes`); },
  addCustomerNote(igUserId, content) { return this.post(`/customers/${igUserId}/notes`, { content }); },
  deleteNote(id) { return this.del(`/notes/${id}`); },

  // Templates
  getTemplates() { return this.get('/templates'); },
  createTemplate(data) { return this.post('/templates', data); },
  updateTemplate(id, data) { return this.put(`/templates/${id}`, data); },
  deleteTemplate(id) { return this.del(`/templates/${id}`); },

  // Campaigns
  getCampaigns() { return this.get('/campaigns'); },
  getCampaign(id) { return this.get(`/campaigns/${id}`); },
  createCampaign(data) { return this.post('/campaigns', data); },
  updateCampaign(id, data) { return this.put(`/campaigns/${id}`, data); },
  deleteCampaign(id) { return this.del(`/campaigns/${id}`); },
  toggleCampaign(id) { return this.patch(`/campaigns/${id}/toggle`); },
  getCampaignEntries(id, params) { return this.get(`/campaigns/${id}/entries?` + new URLSearchParams(params)); },

  // Dead Letter Queue
  getDeadLetters(params) { return this.get('/dead-letters?' + new URLSearchParams(params)); },
  resolveDeadLetter(id) { return this.patch(`/dead-letters/${id}/resolve`); },

  // Health
  getHealth() { return this.get('/health'); }
};
