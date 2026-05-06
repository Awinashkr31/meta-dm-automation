/**
 * SPA Router & App initialization (Tenant Aware)
 */
const App = {
  pages: {
    dashboard: { title: 'Dashboard', subtitle: 'Overview of your automation system', render: () => DashboardPage.render() },
    rules: { title: 'Automation Rules', subtitle: 'Manage keyword triggers and responses', render: () => RulesPage.render() },
    leads: { title: 'Leads', subtitle: 'Captured leads from interactions', render: () => LeadsPage.render() },
    conversations: { title: 'Conversations', subtitle: 'Track DM conversation states', render: () => ConversationsPage.render() },
    campaigns: { title: 'Campaigns', subtitle: 'Comment-to-lead and giveaway campaigns', render: () => CampaignsPage.render() },
    templates: { title: 'Templates', subtitle: 'Quick reply templates for fast responses', render: () => TemplatesPage.render() },
    settings: { title: 'Settings', subtitle: 'System configuration and logs', render: () => SettingsPage.render() },
    login: { title: 'Login', subtitle: 'Sign in to your account', render: () => AuthPage.renderLogin() },
    register: { title: 'Register', subtitle: 'Create a new workspace', render: () => AuthPage.renderRegister() }
  },

  currentPage: 'dashboard',

  async init() {
    Sidebar.init();
    
    // Check if authenticated
    if (!API.getToken()) {
      const hash = window.location.hash.replace('#/', '');
      if (hash !== 'login' && hash !== 'register') {
        window.location.hash = '#/login';
      }
    } else {
      try {
        await API.me();
      } catch (e) {
        window.location.hash = '#/login';
      }
    }

    window.addEventListener('hashchange', () => this.navigate());
    this.navigate();
  },

  navigate() {
    const rawHash = window.location.hash.replace(/^#\/?/, '');
    const hash = rawHash || 'dashboard';
    const page = this.pages[hash];
    
    if (!page) {
      window.location.hash = '#/dashboard';
      return;
    }

    this.currentPage = hash;
    
    const isAuthPage = hash === 'login' || hash === 'register';
    const sidebar = document.getElementById('sidebar');
    const topBar = document.querySelector('.top-bar');
    const appLayout = document.getElementById('app');

    // Toggle layout for auth pages
    if (isAuthPage) {
      if (sidebar) sidebar.style.display = 'none';
      if (topBar) topBar.style.display = 'none';
      appLayout.classList.add('auth-layout');
    } else {
      if (sidebar) sidebar.style.display = 'flex';
      if (topBar) topBar.style.display = 'flex';
      appLayout.classList.remove('auth-layout');
      
      document.getElementById('page-title').textContent = page.title;
      document.getElementById('page-subtitle').textContent = page.subtitle;

      // Update active nav link
      document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.page === hash);
      });

      // Show search box on relevant pages
      const searchBox = document.getElementById('global-search-box');
      if (searchBox) {
        searchBox.style.display = ['leads', 'conversations'].includes(hash) ? 'flex' : 'none';
      }
    }

    // Auth guard
    if (!isAuthPage && !API.getToken()) {
      window.location.hash = '#/login';
      return;
    }

    page.render();
  },
  
  logout() {
    API.setToken(null);
    localStorage.removeItem('token');
    window.location.href = '/#/login';
    window.location.reload();
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
