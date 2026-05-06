/**
 * Conversations page — view conversation states & history
 */
const ConversationsPage = {
  currentPage: 1,

  async render(page = 1) {
    this.currentPage = page;
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
      const data = await API.getConversations({ page, limit: 30 });
      content.innerHTML = this.buildHTML(data);
    } catch (e) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load conversations</h3></div>`;
    }
  },

  buildHTML(data) {
    const stageColors = { new: 'info', engaged: 'success', qualified: 'warning', converted: 'neutral' };
    const columns = [
      { label: 'User ID', render: r => `<code style="font-size:0.82rem">${r.ig_user_id}</code>` },
      { label: 'Stage', render: r => `<span class="badge badge-${stageColors[r.stage] || 'neutral'}">${r.stage}</span>` },
      { label: 'Messages', render: r => `↓${r.messages_received || 0} / ↑${r.messages_sent || 0}` },
      { label: 'Last Message', render: r => `<span style="color:var(--text-secondary)">${(r.last_message_text || '').substring(0, 40)}</span>` },
      { label: 'Window', render: r => {
        if (!r.window_expires_at) return '<span class="badge badge-neutral">None</span>';
        const exp = new Date(r.window_expires_at + 'Z');
        return exp > new Date() ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-danger">Expired</span>';
      }},
      { label: 'Updated', render: r => r.updated_at ? new Date(r.updated_at + 'Z').toLocaleString() : '-' },
      { label: '', render: r => `<button class="btn btn-sm btn-secondary" onclick="ConversationsPage.viewProfile('${r.ig_user_id}')">Profile</button>` }
    ];
    return `
    <div style="margin-bottom:20px"><h3 style="color:var(--text-secondary);font-size:0.9rem">${data.total} conversations tracked</h3></div>
    ${DataTable.render({ columns, rows: data.conversations, page: data.page, totalPages: data.totalPages, onPageChange: 'ConversationsPage.render', emptyMessage: 'No conversations yet' })}`;
  },

  async viewProfile(userId) {
    try {
      const data = await API.getCustomerProfile(userId);
      const profile = data.profile || { ig_username: userId, stage: 'new', lead_score: 0 };
      const logs = data.recentLogs || [];
      const notes = data.recentNotes || [];
      
      const stageColors = { new: 'info', engaged: 'success', qualified: 'warning', converted: 'neutral' };

      Modal.show(`Profile: ${profile.ig_username || userId}`, `
        <div style="display:flex;gap:20px;margin-bottom:20px;">
          <div style="flex:1;">
            <div style="margin-bottom:10px;">
              <span class="badge badge-${stageColors[profile.stage] || 'neutral'}">${profile.stage}</span>
              <span class="badge badge-info" style="margin-left:8px;">Lead Score: ${profile.lead_score || 0}</span>
            </div>
            <div style="color:var(--text-secondary);font-size:0.9rem;">
              <p>Interaction Count: <strong>${profile.interaction_count || 0}</strong></p>
              <p>Source: <strong>${profile.source || 'N/A'}</strong></p>
            </div>
          </div>
        </div>

        <div class="tabs" style="display:flex;gap:16px;border-bottom:1px solid var(--border);margin-bottom:16px;padding-bottom:8px;">
          <a href="#" onclick="event.preventDefault();document.getElementById('tab-logs').style.display='block';document.getElementById('tab-notes').style.display='none';" style="color:var(--text-primary);font-weight:600;text-decoration:none;">Activity Logs</a>
          <a href="#" onclick="event.preventDefault();document.getElementById('tab-logs').style.display='none';document.getElementById('tab-notes').style.display='block';" style="color:var(--text-primary);font-weight:600;text-decoration:none;">Internal Notes</a>
        </div>

        <div id="tab-logs" style="max-height:300px;overflow-y:auto;display:block;">
          ${logs.map(l => `<div class="activity-item">
            <div class="activity-dot ${l.event_type?.includes('dm') ? 'dm' : 'comment'}"></div>
            <div class="activity-content">
              <div><span class="badge badge-${l.status === 'success' ? 'success' : 'danger'}" style="margin-right:6px">${l.event_type}</span>${l.rule_name ? `→ ${l.rule_name}` : ''}</div>
              <div style="color:var(--text-secondary);margin-top:4px">${l.content || l.response_sent || ''}</div>
              <div class="activity-time">${l.created_at ? new Date(l.created_at + 'Z').toLocaleString() : ''}</div>
            </div>
          </div>`).join('') || '<p style="color:var(--text-muted)">No interaction history</p>'}
        </div>

        <div id="tab-notes" style="max-height:300px;overflow-y:auto;display:none;">
          <div style="margin-bottom:16px;display:flex;gap:8px;">
            <input type="text" id="new-note-input" class="form-input" placeholder="Add a note about this customer...">
            <button class="btn btn-primary" onclick="ConversationsPage.addNote('${userId}')">Add Note</button>
          </div>
          <div id="notes-list">
            ${notes.map(n => `
              <div style="padding:12px;background:var(--bg-secondary);border-radius:6px;margin-bottom:8px;">
                <p style="margin:0;font-size:0.95rem;">${n.content}</p>
                <div style="margin-top:6px;font-size:0.8rem;color:var(--text-muted);display:flex;justify-content:space-between;">
                  <span>By ${n.created_by_role}</span>
                  <span>${new Date(n.created_at + 'Z').toLocaleString()}</span>
                </div>
              </div>
            `).join('') || '<p style="color:var(--text-muted)">No notes yet</p>'}
          </div>
        </div>
      `, [{ text: 'Close', class: 'btn btn-secondary', onclick: () => Modal.hide() }]);
    } catch (e) { Toast.show(e.message, 'error'); }
  },

  async addNote(userId) {
    const input = document.getElementById('new-note-input');
    const content = input.value.trim();
    if (!content) return;
    try {
      await API.addCustomerNote(userId, content);
      input.value = '';
      Toast.show('Note added', 'success');
      // Refresh modal
      this.viewProfile(userId);
    } catch (e) { Toast.show(e.message, 'error'); }
  }
};
