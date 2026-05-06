/**
 * Leads page — lead management with search, export, and pagination
 */
const LeadsPage = {
  currentPage: 1,

  async render(page = 1) {
    this.currentPage = page;
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
      const data = await API.getLeads({ page, limit: 30 });
      content.innerHTML = this.buildHTML(data);
    } catch (e) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load leads</h3></div>`;
    }
  },

  buildHTML(data) {
    const columns = [
      { label: 'User', render: r => `<strong>${r.ig_username || r.ig_user_id}</strong>` },
      { label: 'Source', render: r => `<span class="badge badge-${r.source === 'dm' ? 'success' : 'info'}">${r.source || 'N/A'}</span>` },
      { label: 'Interest', render: r => r.interest || '-' },
      { label: 'Interactions', render: r => r.interaction_count },
      { label: 'Last Active', render: r => r.last_interaction ? new Date(r.last_interaction + 'Z').toLocaleDateString() : '-' },
      { label: 'Actions', render: r => `<button class="btn btn-sm btn-danger" onclick="LeadsPage.deleteLead(${r.id})">Delete</button>` }
    ];
    return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
      <h3 style="color:var(--text-secondary);font-size:0.9rem">${data.total} leads captured</h3>
      <button class="btn btn-secondary" onclick="LeadsPage.exportCSV()">📥 Export CSV</button>
    </div>
    ${DataTable.render({ columns, rows: data.leads, page: data.page, totalPages: data.totalPages, onPageChange: 'LeadsPage.render', emptyMessage: 'No leads captured yet. Leads appear when users interact with your automation.' })}`;
  },

  async deleteLead(id) {
    Modal.confirm('Delete Lead', 'Remove this lead from the database?', async () => {
      try { await API.deleteLead(id); Toast.success('Lead deleted'); this.render(this.currentPage); } catch (e) { Toast.error(e.message); }
    });
  },

  async exportCSV() {
    try {
      const csv = await API.exportLeads();
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'leads_export.csv'; a.click();
      URL.revokeObjectURL(url);
      Toast.success('CSV exported');
    } catch (e) { Toast.error(e.message); }
  }
};
