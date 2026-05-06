/**
 * Dashboard page — overview & analytics
 */
const DashboardPage = {
  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading-screen"><div class="spinner"></div><p>Loading stats...</p></div>';
    try {
      const [data, health] = await Promise.all([
        API.getDashboard(),
        API.getHealth()
      ]);
      data.health = health;
      content.innerHTML = this.buildHTML(data);
    } catch (e) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load dashboard</h3><p>${e.message}</p></div>`;
    }
  },

  buildHTML(d) {
    const statusCounts = {};
    (d.messagesByStatus || []).forEach(s => { statusCounts[s.status] = s.count; });

    return `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon purple">💬</div>
        <div class="stat-info">
          <div class="stat-value">${d.todayMessages || 0}</div>
          <div class="stat-label">Messages Today</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green">⚡</div>
        <div class="stat-info">
          <div class="stat-value">${d.activeRules || 0}<span style="font-size:0.9rem;color:var(--text-muted)">/${d.totalRules || 0}</span></div>
          <div class="stat-label">Active Rules</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon blue">👥</div>
        <div class="stat-info">
          <div class="stat-value">${d.leads?.total || 0}</div>
          <div class="stat-label">Total Leads</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon orange">📊</div>
        <div class="stat-info">
          <div class="stat-value">${d.totalMessages || 0}</div>
          <div class="stat-label">Total Interactions</div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3 class="card-title">Recent Activity</h3></div>
        <div class="activity-feed">
          ${(d.recentActivity || []).slice(0, 15).map(a => {
            const dotClass = a.event_type?.includes('dm') ? 'dm' : a.status === 'failed' ? 'error' : 'comment';
            const time = a.created_at ? new Date(a.created_at + 'Z').toLocaleString() : '';
            return `<div class="activity-item">
              <div class="activity-dot ${dotClass}"></div>
              <div class="activity-content">
                <div><strong>${a.event_type || 'event'}</strong> ${a.rule_name ? `→ ${a.rule_name}` : ''} <span class="badge badge-${a.status === 'success' ? 'success' : a.status === 'failed' ? 'danger' : 'neutral'}">${a.status}</span></div>
                <div style="color:var(--text-muted);font-size:0.82rem;margin-top:2px">${(a.content || '').substring(0, 60)}</div>
                <div class="activity-time">${time}</div>
              </div>
            </div>`;
          }).join('') || '<div class="empty-state"><p>No activity yet</p></div>'}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">System Status</h3></div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--border)">
            <span style="color:var(--text-secondary)">System Health</span>
            <span class="badge badge-${d.health?.status === 'healthy' ? 'success' : 'danger'}">${d.health?.status || 'Unknown'}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--border)">
            <span style="color:var(--text-secondary)">Queue Backlog</span>
            <span class="badge badge-${(d.health?.metrics?.queueBacklog || 0) > 10 ? 'warning' : 'success'}">${d.health?.metrics?.queueBacklog || 0} messages</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--border)">
            <span style="color:var(--text-secondary)">Error Rate</span>
            <span class="badge badge-${parseFloat(d.health?.metrics?.errorRate) > 5 ? 'danger' : 'success'}">${d.health?.metrics?.errorRate || '0%'}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--border)">
            <span style="color:var(--text-secondary)">Dead Letters</span>
            <span class="badge badge-${(d.health?.metrics?.deadLetters || 0) > 0 ? 'danger' : 'success'}">${d.health?.metrics?.deadLetters || 0}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--border)">
            <span style="color:var(--text-secondary)">Successful Interactions</span>
            <span class="badge badge-success">${statusCounts.success || 0}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0">
            <span style="color:var(--text-secondary)">Failed Interactions</span>
            <span class="badge badge-danger">${statusCounts.failed || 0}</span>
          </div>
        </div>
      </div>
    </div>

    ${(d.topRules && d.topRules.length > 0) ? `
    <div class="card" style="margin-top:20px">
      <div class="card-header"><h3 class="card-title">Top Triggered Rules</h3></div>
      <table class="data-table">
        <thead><tr><th>Rule</th><th>Triggers</th></tr></thead>
        <tbody>
          ${d.topRules.map(r => `<tr><td>${r.rule_name || 'Unknown'}</td><td><span class="badge badge-info">${r.trigger_count}</span></td></tr>`).join('')}
        </tbody>
      </table>
    </div>` : ''}`;
  }
};
