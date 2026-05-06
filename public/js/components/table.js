/**
 * DataTable helper — renders paginated, sortable tables
 */
const DataTable = {
  render({ columns, rows, page = 1, totalPages = 1, onPageChange, emptyMessage = 'No data found' }) {
    if (!rows || rows.length === 0) {
      return `<div class="empty-state"><div class="empty-state-icon">📭</div><h3>${emptyMessage}</h3></div>`;
    }
    let html = '<div class="table-wrapper"><table class="data-table"><thead><tr>';
    columns.forEach(col => { html += `<th>${col.label}</th>`; });
    html += '</tr></thead><tbody>';
    rows.forEach(row => {
      html += '<tr>';
      columns.forEach(col => {
        const val = typeof col.render === 'function' ? col.render(row) : (row[col.key] ?? '');
        html += `<td>${val}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    if (totalPages > 1) {
      html += '<div class="pagination">';
      html += `<button ${page <= 1 ? 'disabled' : ''} onclick="${onPageChange}(${page - 1})">‹ Prev</button>`;
      const start = Math.max(1, page - 2);
      const end = Math.min(totalPages, page + 2);
      for (let i = start; i <= end; i++) {
        html += `<button class="${i === page ? 'active' : ''}" onclick="${onPageChange}(${i})">${i}</button>`;
      }
      html += `<button ${page >= totalPages ? 'disabled' : ''} onclick="${onPageChange}(${page + 1})">Next ›</button>`;
      html += '</div>';
    }
    return html;
  }
};
