/**
 * Rules page — CRUD for automation rules + keyword tester
 */
const RulesPage = {
  currentTargetMediaId: null,
  currentTargetMediaData: null,

  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
      const { rules } = await API.getRules();
      content.innerHTML = this.buildHTML(rules);
    } catch (e) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load rules</h3></div>`;
    }
  },

  buildHTML(rules) {
    return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
      <h3 style="color:var(--text-secondary);font-size:0.9rem">${rules.length} rules configured</h3>
      <button class="btn btn-primary" onclick="RulesPage.showCreateModal()">+ New Rule</button>
    </div>

    <div class="tester-box">
      <div class="card-header"><h3 class="card-title">🧪 Keyword Tester</h3></div>
      <div class="tester-row">
        <input type="text" id="test-input" placeholder="Type a message to test rule matching..." class="form-input">
        <button class="btn btn-secondary" onclick="RulesPage.testKeyword()">Test</button>
      </div>
      <div id="test-result"></div>
    </div>

    <div class="rules-grid">
      ${rules.map(r => this.ruleCard(r)).join('')}
    </div>
    
    <!-- Media Picker Modal -->
    <div id="media-picker-overlay" class="modal-overlay hidden" style="z-index: 2000;">
      <div class="modal-container" style="max-width: 800px;">
        <div class="modal-header">
          <h2>Select Target Post/Reel</h2>
          <button class="modal-close" onclick="RulesPage.closeMediaPicker()">&times;</button>
        </div>
        <div class="modal-body" id="media-picker-body" style="background:var(--bg-primary)"></div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="RulesPage.closeMediaPicker()">Cancel</button>
        </div>
      </div>
    </div>`;
  },

  ruleCard(r) {
    const keywords = JSON.parse(r.keywords || '[]');
    const typeColors = { reply: 'info', dm: 'success', both: 'warning' };
    const mediaData = r.target_media_data ? JSON.parse(r.target_media_data) : null;
    
    return `
    <div class="rule-card ${r.is_active ? '' : 'inactive'}">
      <div class="rule-header">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="rule-name">${r.name}</span>
          ${r.is_default ? '<span class="badge badge-neutral">Default</span>' : ''}
          <span class="badge badge-${typeColors[r.response_type] || 'neutral'}">${r.response_type}</span>
        </div>
        <div class="rule-actions">
          <label class="toggle"><input type="checkbox" ${r.is_active ? 'checked' : ''} onchange="RulesPage.toggle(${r.id})"><span class="toggle-slider"></span></label>
          <button class="btn btn-icon btn-sm" onclick="RulesPage.showEditModal(${r.id})" title="Edit">✏️</button>
          <button class="btn btn-icon btn-sm" onclick="RulesPage.confirmDelete(${r.id},'${r.name}')" title="Delete">🗑️</button>
        </div>
      </div>
      
      ${mediaData ? `
      <div style="display:flex;align-items:center;gap:12px;background:var(--bg-secondary);padding:8px;border-radius:var(--radius-sm);margin-bottom:12px;border:1px solid var(--accent-glow)">
        <img src="${mediaData.thumbnail_url || mediaData.media_url}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;">
        <div style="flex:1;overflow:hidden">
          <div style="font-size:0.75rem;color:var(--accent);font-weight:600;text-transform:uppercase">Targeted ${mediaData.media_type}</div>
          <div style="font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${mediaData.caption || 'No caption'}</div>
        </div>
      </div>` : ''}

      ${keywords.length > 0 ? `<div class="rule-keywords">${keywords.map(k => `<span class="keyword-tag">${k}</span>`).join('')}</div>` : ''}
      <div class="rule-response">${r.response_text}</div>
      <div class="rule-meta">
        <span>Priority: ${r.priority}</span>
        <span>Updated: ${r.updated_at ? new Date(r.updated_at + 'Z').toLocaleDateString() : 'N/A'}</span>
      </div>
    </div>`;
  },

  showCreateModal() {
    this.currentTargetMediaId = null;
    this.currentTargetMediaData = null;
    this.renderFormModal('Create New Rule', {});
  },

  async showEditModal(id) {
    try {
      const rule = await API.getRule(id);
      this.currentTargetMediaId = rule.target_media_id;
      this.currentTargetMediaData = rule.target_media_data ? JSON.parse(rule.target_media_data) : null;
      this.renderFormModal('Edit Rule', rule);
    } catch (e) { Toast.error('Failed to load rule'); }
  },

  renderFormModal(title, rule) {
    const keywords = rule.keywords ? JSON.parse(rule.keywords) : [];
    const mediaHtml = this.currentTargetMediaData ? `
      <div style="display:flex;align-items:center;gap:12px;background:var(--bg-glass);padding:10px;border-radius:var(--radius-sm);border:1px solid var(--accent)">
        <img src="${this.currentTargetMediaData.thumbnail_url || this.currentTargetMediaData.media_url}" style="width:50px;height:50px;object-fit:cover;border-radius:4px;">
        <div style="flex:1">
          <div style="font-size:0.8rem;font-weight:600">${this.currentTargetMediaData.media_type}</div>
          <div style="font-size:0.8rem;color:var(--text-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${this.currentTargetMediaData.caption || ''}</div>
        </div>
      </div>
    ` : '<span style="color:var(--text-muted);font-size:0.85rem">Global rule (applies to all posts)</span>';

    Modal.open(title, `
      <div class="form-group"><label class="form-label">Rule Name</label><input id="rule-name" class="form-input" value="${rule.name || ''}" placeholder="e.g. Pricing Inquiry"></div>
      
      <div class="form-group">
        <label class="form-label">Target Specific Post/Reel (Optional)</label>
        <div id="target-media-preview" style="margin-bottom: 10px;">${mediaHtml}</div>
        <div style="display:flex;gap:10px">
          <button type="button" class="btn btn-secondary btn-sm" onclick="RulesPage.openMediaPicker()">Select Post/Reel</button>
          ${this.currentTargetMediaId ? `<button type="button" class="btn btn-danger btn-sm" onclick="RulesPage.clearTargetMedia()">Clear</button>` : ''}
        </div>
        <div class="form-help">If selected, this rule will ONLY trigger for comments on this specific post.</div>
      </div>

      <div class="form-group"><label class="form-label">Keywords (comma-separated)</label><input id="rule-keywords" class="form-input" value="${keywords.join(', ')}" placeholder="price, cost, how much"><div class="form-help">Messages containing any of these keywords will trigger this rule. Leave blank to trigger on ANY comment on the target post.</div></div>
      <div class="form-group"><label class="form-label">Response Message</label><textarea id="rule-response" class="form-textarea">${rule.response_text || ''}</textarea></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Response Type</label><select id="rule-type" class="form-select"><option value="reply" ${rule.response_type === 'reply' ? 'selected' : ''}>Public Reply</option><option value="dm" ${rule.response_type === 'dm' ? 'selected' : ''}>Private DM</option><option value="both" ${rule.response_type === 'both' ? 'selected' : ''}>Both</option></select></div>
        <div class="form-group"><label class="form-label">Priority</label><input id="rule-priority" type="number" class="form-input" value="${rule.priority ?? 0}"><div class="form-help">Higher = matched first</div></div>
      </div>
      <div class="form-group"><label class="form-label"><input type="checkbox" id="rule-default" ${rule.is_default ? 'checked' : ''}> Fallback Rule (matches when no other rules match)</label></div>
    `, `
      <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
      <button class="btn btn-primary" onclick="RulesPage.saveRule(${rule.id || 'null'})">Save Rule</button>
    `);
  },

  clearTargetMedia() {
    this.currentTargetMediaId = null;
    this.currentTargetMediaData = null;
    // Re-render form with preserved inputs
    const rule = this.getFormData();
    rule.id = document.querySelector('button[onclick^="RulesPage.saveRule"]').getAttribute('onclick').match(/\d+/)?.[0];
    rule.keywords = JSON.stringify(rule.keywords);
    this.renderFormModal(rule.id ? 'Edit Rule' : 'Create New Rule', rule);
  },

  async openMediaPicker() {
    document.getElementById('media-picker-overlay').classList.remove('hidden');
    const body = document.getElementById('media-picker-body');
    body.innerHTML = '<div class="loading-screen"><div class="spinner"></div><p>Fetching Instagram posts...</p></div>';
    
    try {
      const result = await API.getMedia();
      if (!result.data || result.data.length === 0) {
        body.innerHTML = `<div class="empty-state"><h3>No media found</h3><p>Ensure your Instagram account has posts and is connected correctly.</p></div>`;
        return;
      }

      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:16px;">
          ${result.data.map(m => `
            <div class="card" style="padding:0;overflow:hidden;cursor:pointer;transition:transform 0.2s;border:${this.currentTargetMediaId === m.id ? '2px solid var(--accent)' : '1px solid var(--border)'}" 
                 onclick='RulesPage.selectMedia(${JSON.stringify(m).replace(/'/g, "&#39;")})'>
              <div style="position:relative;padding-top:100%;">
                <img src="${m.thumbnail_url || m.media_url}" style="position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;">
                <span class="badge badge-neutral" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px)">${m.media_type}</span>
              </div>
              <div style="padding:12px;">
                <div style="font-size:0.8rem;color:var(--text-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:10px;min-height:38px;">${m.caption || ''}</div>
                <div style="display:flex;gap:12px;font-size:0.8rem;font-weight:600">
                  <span style="color:var(--danger)">❤️ ${m.like_count || 0}</span>
                  <span style="color:var(--info)">💬 ${m.comments_count || 0}</span>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } catch (e) {
      body.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>API Error</h3><p>${e.message}</p></div>`;
    }
  },

  selectMedia(media) {
    this.currentTargetMediaId = media.id;
    this.currentTargetMediaData = {
      id: media.id,
      media_type: media.media_type,
      media_url: media.media_url,
      thumbnail_url: media.thumbnail_url,
      caption: media.caption,
      permalink: media.permalink
    };
    this.closeMediaPicker();
    // Re-render the main form modal with the new selection
    const rule = this.getFormData();
    rule.id = document.querySelector('button[onclick^="RulesPage.saveRule"]').getAttribute('onclick').match(/\d+/)?.[0];
    rule.keywords = JSON.stringify(rule.keywords);
    this.renderFormModal(rule.id ? 'Edit Rule' : 'Create New Rule', rule);
  },

  closeMediaPicker() {
    document.getElementById('media-picker-overlay').classList.add('hidden');
  },

  getFormData() {
    const kw = document.getElementById('rule-keywords').value;
    return {
      name: document.getElementById('rule-name').value.trim(),
      keywords: kw ? kw.split(',').map(k => k.trim()).filter(Boolean) : [],
      response_text: document.getElementById('rule-response').value.trim(),
      response_type: document.getElementById('rule-type').value,
      priority: parseInt(document.getElementById('rule-priority').value) || 0,
      is_default: document.getElementById('rule-default').checked,
      target_media_id: this.currentTargetMediaId,
      target_media_data: this.currentTargetMediaData ? JSON.stringify(this.currentTargetMediaData) : null
    };
  },

  async saveRule(id) {
    const data = this.getFormData();
    if (!data.name || !data.response_text) return Toast.warning('Name and response are required');
    try {
      if (id) {
        await API.updateRule(id, data);
        Toast.success('Rule updated');
      } else {
        await API.createRule(data);
        Toast.success('Rule created');
      }
      Modal.close();
      this.render();
    } catch (e) { Toast.error(e.message); }
  },

  async toggle(id) {
    try {
      await API.toggleRule(id);
      Toast.success('Rule toggled');
    } catch (e) { Toast.error(e.message); this.render(); }
  },

  confirmDelete(id, name) {
    Modal.confirm('Delete Rule', `Are you sure you want to delete "<strong>${name}</strong>"?`, async () => {
      try {
        await API.deleteRule(id);
        Toast.success('Rule deleted');
        this.render();
      } catch (e) { Toast.error(e.message); }
    });
  },

  async testKeyword() {
    const text = document.getElementById('test-input').value.trim();
    if (!text) return;
    try {
      const result = await API.testRule(text);
      const el = document.getElementById('test-result');
      if (result.matched && result.ruleName) {
        el.innerHTML = `<div class="tester-result match">✓ Matched: <strong>${result.ruleName}</strong>${result.matchedKeyword ? ` (keyword: "${result.matchedKeyword}")` : ' (default rule)'}<br><span style="color:var(--text-secondary)">${result.responseText}</span></div>`;
      } else {
        el.innerHTML = `<div class="tester-result no-match">⚠ No matching rule found</div>`;
      }
    } catch (e) { Toast.error(e.message); }
  }
};
