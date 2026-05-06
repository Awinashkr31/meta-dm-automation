/**
 * Templates Page — Manage quick reply templates
 */
const TemplatesPage = {
  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading-screen"><div class="spinner"></div><p>Loading templates...</p></div>';

    try {
      const { templates } = await API.getTemplates();
      content.innerHTML = `
        <div class="page-actions" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;">
          <span class="badge badge-info">${templates.length} Templates</span>
          <button class="btn btn-primary" onclick="TemplatesPage.showCreateModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            New Template
          </button>
        </div>

        ${templates.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">📝</div>
            <h3>No templates yet</h3>
            <p>Create quick reply templates to speed up your workflow.</p>
            <button class="btn btn-primary" onclick="TemplatesPage.showCreateModal()">Create Template</button>
          </div>
        ` : `
          <div class="rules-grid">
            ${templates.map(t => this.renderTemplateCard(t)).join('')}
          </div>
        `}
      `;
    } catch (error) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">❌</div><h3>Error</h3><p>${error.message}</p></div>`;
    }
  },

  renderTemplateCard(template) {
    return `
      <div class="rule-card">
        <div class="rule-header">
          <div>
            <span class="rule-name">${template.name}</span>
            <div style="margin-top:4px;">
              <span class="badge badge-neutral" style="font-size:0.7rem;">${template.category}</span>
              <span class="badge badge-info" style="font-size:0.7rem;margin-left:4px;">Used ${template.usage_count}x</span>
            </div>
          </div>
          <div class="rule-actions">
            <button class="btn btn-icon btn-sm" onclick="TemplatesPage.copy(${template.id}, \`${template.content.replace(/`/g, '\\`').replace(/\\/g, '\\\\')}\`)" title="Copy">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            </button>
            <button class="btn btn-icon btn-sm" onclick="TemplatesPage.showEditModal(${template.id})" title="Edit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn btn-icon btn-sm btn-danger" onclick="TemplatesPage.delete(${template.id})" title="Delete">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            </button>
          </div>
        </div>
        <div class="rule-response">${template.content}</div>
      </div>
    `;
  },

  showCreateModal() {
    Modal.show('Create Template', `
      <form id="template-form">
        <div class="form-group">
          <label class="form-label">Template Name</label>
          <input type="text" id="tmpl-name" class="form-input" required placeholder="Greeting Reply">
        </div>
        <div class="form-group">
          <label class="form-label">Category</label>
          <select id="tmpl-category" class="form-select form-input">
            <option value="general">General</option>
            <option value="greeting">Greeting</option>
            <option value="pricing">Pricing</option>
            <option value="support">Support</option>
            <option value="closing">Closing</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Content</label>
          <textarea id="tmpl-content" class="form-textarea form-input" required placeholder="Hey! Thanks for reaching out..."></textarea>
        </div>
      </form>
    `, [
      { text: 'Cancel', class: 'btn btn-secondary', onclick: () => Modal.hide() },
      { text: 'Create', class: 'btn btn-primary', onclick: () => this.create() }
    ]);
  },

  async create() {
    try {
      await API.createTemplate({
        name: document.getElementById('tmpl-name').value,
        category: document.getElementById('tmpl-category').value,
        content: document.getElementById('tmpl-content').value
      });
      Modal.hide();
      Toast.show('Template created!', 'success');
      this.render();
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async showEditModal(id) {
    try {
      const { templates } = await API.getTemplates();
      const template = templates.find(t => t.id === id);
      if (!template) return Toast.show('Template not found', 'error');

      Modal.show('Edit Template', `
        <form id="template-edit-form">
          <div class="form-group">
            <label class="form-label">Template Name</label>
            <input type="text" id="edit-tmpl-name" class="form-input" value="${template.name}">
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="edit-tmpl-category" class="form-select form-input">
              ${['general','greeting','pricing','support','closing'].map(c =>
                `<option value="${c}" ${template.category === c ? 'selected' : ''}>${c.charAt(0).toUpperCase() + c.slice(1)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Content</label>
            <textarea id="edit-tmpl-content" class="form-textarea form-input">${template.content}</textarea>
          </div>
        </form>
      `, [
        { text: 'Cancel', class: 'btn btn-secondary', onclick: () => Modal.hide() },
        { text: 'Save', class: 'btn btn-primary', onclick: () => this.update(id) }
      ]);
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async update(id) {
    try {
      await API.updateTemplate(id, {
        name: document.getElementById('edit-tmpl-name').value,
        category: document.getElementById('edit-tmpl-category').value,
        content: document.getElementById('edit-tmpl-content').value
      });
      Modal.hide();
      Toast.show('Template updated!', 'success');
      this.render();
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async delete(id) {
    if (!confirm('Delete this template?')) return;
    try {
      await API.deleteTemplate(id);
      Toast.show('Template deleted', 'success');
      this.render();
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async copy(id, content) {
    try {
      await navigator.clipboard.writeText(content);
      Toast.show('Copied to clipboard!', 'success');
    } catch {
      Toast.show('Failed to copy', 'error');
    }
  }
};
