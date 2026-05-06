/**
 * Campaigns Page — Manage comment-to-lead and giveaway campaigns
 */
const CampaignsPage = {
  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading-screen"><div class="spinner"></div><p>Loading campaigns...</p></div>';

    try {
      const { campaigns } = await API.getCampaigns();
      content.innerHTML = `
        <div class="page-actions" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;">
          <div class="campaign-stats" style="display:flex;gap:16px;">
            <span class="badge badge-info">${campaigns.length} Total</span>
            <span class="badge badge-success">${campaigns.filter(c => c.is_active).length} Active</span>
          </div>
          <button class="btn btn-primary" onclick="CampaignsPage.showCreateModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            New Campaign
          </button>
        </div>

        ${campaigns.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">🎯</div>
            <h3>No campaigns yet</h3>
            <p>Create your first campaign to start capturing leads from comments and DMs.</p>
            <button class="btn btn-primary" onclick="CampaignsPage.showCreateModal()">Create Campaign</button>
          </div>
        ` : `
          <div class="rules-grid">
            ${campaigns.map(c => this.renderCampaignCard(c)).join('')}
          </div>
        `}
      `;
    } catch (error) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">❌</div><h3>Error</h3><p>${error.message}</p></div>`;
    }
  },

  renderCampaignCard(campaign) {
    const typeLabels = { comment_to_lead: '💬 Comment-to-Lead', giveaway: '🎁 Giveaway', broadcast: '📢 Broadcast' };
    const rewardLabels = { dm: '📩 DM Reply', link: '🔗 Link', coupon: '🏷️ Coupon' };
    return `
      <div class="rule-card ${campaign.is_active ? '' : 'inactive'}">
        <div class="rule-header">
          <div>
            <span class="rule-name">${campaign.name}</span>
            <div style="margin-top:4px;">
              <span class="badge badge-info" style="font-size:0.7rem;">${typeLabels[campaign.type] || campaign.type}</span>
            </div>
          </div>
          <div class="rule-actions">
            <label class="toggle" title="Toggle campaign">
              <input type="checkbox" ${campaign.is_active ? 'checked' : ''} onchange="CampaignsPage.toggle(${campaign.id})">
              <span class="toggle-slider"></span>
            </label>
            <button class="btn btn-icon btn-sm" onclick="CampaignsPage.showEditModal(${campaign.id})" title="Edit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn btn-icon btn-sm btn-danger" onclick="CampaignsPage.delete(${campaign.id})" title="Delete">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            </button>
          </div>
        </div>

        <div class="rule-keywords" style="margin-bottom:8px;">
          <span class="keyword-tag">Trigger: "${campaign.trigger_keyword}"</span>
          <span class="keyword-tag" style="background:rgba(0,210,160,0.12);color:var(--success);">${rewardLabels[campaign.reward_type] || campaign.reward_type}</span>
        </div>

        <div class="rule-response">${campaign.reward_content}</div>

        <div class="rule-meta">
          <span>📊 ${campaign.entries_count || 0} entries</span>
          <span>✅ ${campaign.conversions_count || 0} conversions</span>
          ${campaign.start_date ? `<span>📅 ${new Date(campaign.start_date).toLocaleDateString()}</span>` : ''}
        </div>
      </div>
    `;
  },

  showCreateModal() {
    Modal.show('Create Campaign', `
      <form id="campaign-form">
        <div class="form-group">
          <label class="form-label">Campaign Name</label>
          <input type="text" id="camp-name" class="form-input" required placeholder="Summer Giveaway">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Type</label>
            <select id="camp-type" class="form-select form-input">
              <option value="comment_to_lead">Comment-to-Lead</option>
              <option value="giveaway">Giveaway</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Reward Type</label>
            <select id="camp-reward-type" class="form-select form-input">
              <option value="dm">DM Reply</option>
              <option value="link">Link</option>
              <option value="coupon">Coupon Code</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Trigger Keyword</label>
          <input type="text" id="camp-keyword" class="form-input" required placeholder="GUIDE">
          <p class="form-help">Users comment this word to enter the campaign</p>
        </div>
        <div class="form-group">
          <label class="form-label">Reward Content</label>
          <textarea id="camp-reward" class="form-textarea form-input" required placeholder="Here's your free guide: https://..."></textarea>
          <p class="form-help">Message sent to users who trigger the campaign</p>
        </div>
      </form>
    `, [
      { text: 'Cancel', class: 'btn btn-secondary', onclick: () => Modal.hide() },
      { text: 'Create Campaign', class: 'btn btn-primary', onclick: () => this.create() }
    ]);
  },

  async create() {
    try {
      const data = {
        name: document.getElementById('camp-name').value,
        type: document.getElementById('camp-type').value,
        trigger_keyword: document.getElementById('camp-keyword').value,
        reward_type: document.getElementById('camp-reward-type').value,
        reward_content: document.getElementById('camp-reward').value
      };
      await API.createCampaign(data);
      Modal.hide();
      Toast.show('Campaign created!', 'success');
      this.render();
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async toggle(id) {
    try {
      await API.toggleCampaign(id);
      Toast.show('Campaign toggled', 'success');
    } catch (error) {
      Toast.show(error.message, 'error');
      this.render();
    }
  },

  async delete(id) {
    if (!confirm('Delete this campaign? This cannot be undone.')) return;
    try {
      await API.deleteCampaign(id);
      Toast.show('Campaign deleted', 'success');
      this.render();
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async showEditModal(id) {
    try {
      const campaign = await API.getCampaign(id);
      Modal.show('Edit Campaign', `
        <form id="campaign-edit-form">
          <div class="form-group">
            <label class="form-label">Campaign Name</label>
            <input type="text" id="edit-camp-name" class="form-input" value="${campaign.name}">
          </div>
          <div class="form-group">
            <label class="form-label">Trigger Keyword</label>
            <input type="text" id="edit-camp-keyword" class="form-input" value="${campaign.trigger_keyword}">
          </div>
          <div class="form-group">
            <label class="form-label">Reward Content</label>
            <textarea id="edit-camp-reward" class="form-textarea form-input">${campaign.reward_content}</textarea>
          </div>
        </form>
      `, [
        { text: 'Cancel', class: 'btn btn-secondary', onclick: () => Modal.hide() },
        { text: 'Save Changes', class: 'btn btn-primary', onclick: () => this.update(id) }
      ]);
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  },

  async update(id) {
    try {
      await API.updateCampaign(id, {
        name: document.getElementById('edit-camp-name').value,
        trigger_keyword: document.getElementById('edit-camp-keyword').value,
        reward_content: document.getElementById('edit-camp-reward').value
      });
      Modal.hide();
      Toast.show('Campaign updated!', 'success');
      this.render();
    } catch (error) {
      Toast.show(error.message, 'error');
    }
  }
};
