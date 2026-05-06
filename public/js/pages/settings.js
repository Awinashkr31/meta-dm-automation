const SettingsPage = {
  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = `
    <div class="tabs" style="display:flex;gap:16px;border-bottom:1px solid var(--border);margin-bottom:24px;padding-bottom:8px;">
      <a href="#" onclick="event.preventDefault();SettingsPage.switchTab('general')" id="tab-link-general" class="tab-link active" style="color:var(--text-primary);font-weight:600;text-decoration:none;">General Settings</a>
      <a href="#" onclick="event.preventDefault();SettingsPage.switchTab('logs')" id="tab-link-logs" class="tab-link" style="color:var(--text-secondary);font-weight:600;text-decoration:none;">Activity Logs</a>
      <a href="#" onclick="event.preventDefault();SettingsPage.switchTab('dlq')" id="tab-link-dlq" class="tab-link" style="color:var(--text-secondary);font-weight:600;text-decoration:none;">Dead Letters (DLQ)</a>
    </div>

    <div id="tab-general" class="tab-content" style="display:block;">
      <div class="card" style="max-width:700px">
        <div class="card-header"><h3 class="card-title">System Configuration</h3></div>
        <div class="form-group">
          <label class="form-label">Webhook URL</label>
          <div style="display:flex;gap:8px">
            <input class="form-input" readonly value="https://your-server.com/webhook" id="webhook-url">
            <button class="btn btn-secondary btn-sm" onclick="navigator.clipboard.writeText(document.getElementById('webhook-url').value);Toast.show('Copied!', 'success')">Copy</button>
          </div>
          <div class="form-help">Set this in Meta Developer App Webhooks</div>
        </div>
        <hr style="border:none;border-top:1px solid var(--border);margin:20px 0">
        <h4 style="margin-bottom:16px;color:var(--text-secondary)">Rate Limiting</h4>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Max / Hour</label><input class="form-input" value="200" disabled></div>
          <div class="form-group"><label class="form-label">Per User / Hour</label><input class="form-input" value="3" disabled></div>
        </div>
      </div>
    </div>

    <div id="tab-logs" class="tab-content" style="display:none;">
      <div class="card">
        <div class="card-header"><h3 class="card-title">System Activity Logs</h3></div>
        <div id="logs-section"><div class="loading-screen"><div class="spinner"></div></div></div>
      </div>
    </div>

    <div id="tab-dlq" class="tab-content" style="display:none;">
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
          <h3 class="card-title">Dead Letter Queue</h3>
          <span class="badge badge-danger">Failed Messages</span>
        </div>
        <p style="color:var(--text-muted);font-size:0.9rem;margin-bottom:16px;">Messages that failed to send after all retries are parked here for manual inspection.</p>
        <div id="dlq-section"><div class="loading-screen"><div class="spinner"></div></div></div>
      </div>
    </div>
    `;
    this.loadLogs();
    this.loadDLQ();
  },

  switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.tab-link').forEach(el => {
      el.style.color = 'var(--text-secondary)';
      el.classList.remove('active');
    });
    
    document.getElementById(`tab-${tabId}`).style.display = 'block';
    const activeLink = document.getElementById(`tab-link-${tabId}`);
    activeLink.style.color = 'var(--text-primary)';
    activeLink.classList.add('active');
  },

  async loadLogs(page = 1) {
    try {
      const data = await API.getLogs({ page, limit: 20 });
      const columns = [
        { label: 'Time', render: r => r.created_at ? new Date(r.created_at+'Z').toLocaleString() : '' },
        { label: 'Event', render: r => '<span class="badge badge-info">'+r.event_type+'</span>' },
        { label: 'Status', render: r => '<span class="badge badge-'+(r.status==='success'?'success':r.status==='failed'?'danger':'warning')+'">'+r.status+'</span>' },
        { label: 'Content', render: r => (r.content||'').substring(0,50) }
      ];
      document.getElementById('logs-section').innerHTML = DataTable.render({
        columns, rows: data.logs, page: data.page, totalPages: data.totalPages,
        onPageChange: 'SettingsPage.loadLogs', emptyMessage: 'No logs yet'
      });
    } catch(e) { document.getElementById('logs-section').innerHTML = '<p style="color:var(--danger)">Failed to load logs</p>'; }
  },

  async loadDLQ(page = 1) {
    try {
      const data = await API.getDeadLetters({ page, limit: 20 });
      const columns = [
        { label: 'Time', render: r => new Date(r.created_at+'Z').toLocaleString() },
        { label: 'Type', render: r => r.message_type },
        { label: 'Error', render: r => `<span style="color:var(--danger)">${(r.error_reason||'').substring(0, 40)}</span>` },
        { label: 'Status', render: r => `<span class="badge badge-${r.status==='resolved'?'success':'danger'}">${r.status}</span>` },
        { label: 'Actions', render: r => r.status === 'failed' ? `<button class="btn btn-sm btn-secondary" onclick="SettingsPage.resolveDLQ(${r.id})">Mark Resolved</button>` : '-' }
      ];
      document.getElementById('dlq-section').innerHTML = DataTable.render({
        columns, rows: data.dead_letters, page: data.page, totalPages: data.totalPages,
        onPageChange: 'SettingsPage.loadDLQ', emptyMessage: 'No dead letters (Queue is empty!)'
      });
    } catch(e) { document.getElementById('dlq-section').innerHTML = '<p style="color:var(--danger)">Failed to load DLQ</p>'; }
  },

  async resolveDLQ(id) {
    try {
      await API.resolveDeadLetter(id);
      Toast.show('Marked as resolved', 'success');
      this.loadDLQ();
    } catch(e) { Toast.show(e.message, 'error'); }
  }
};
