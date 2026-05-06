/**
 * Auth Page — Handles Login and Registration UI
 */
const AuthPage = {
  renderLogin() {
    const content = document.getElementById('page-content');
    content.innerHTML = `
      <div class="auth-container">
        <div class="auth-card">
          <div class="auth-header">
            <div class="logo">
              <span class="logo-icon">⚡</span>
            </div>
            <h2>Welcome Back</h2>
            <p>Sign in to your InstaFlow workspace</p>
          </div>
          
          <form id="login-form" class="auth-form">
            <div class="form-group">
              <label for="email">Email Address</label>
              <input type="email" id="email" name="email" required placeholder="you@example.com">
            </div>
            
            <div class="form-group">
              <label for="password">Password</label>
              <input type="password" id="password" name="password" required placeholder="••••••••">
            </div>
            
            <button type="submit" class="btn btn-primary btn-block">Sign In</button>
          </form>
          
          <div class="auth-footer">
            <p>Don't have a workspace? <a href="#/register">Create one</a></p>
          </div>
        </div>
      </div>
    `;

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      const originalText = btn.textContent;
      
      try {
        btn.textContent = 'Signing in...';
        btn.disabled = true;
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        const response = await API.login(email, password);
        API.setToken(response.token);
        
        Toast.show('Successfully logged in!', 'success');
        window.location.hash = '#/dashboard';
      } catch (error) {
        Toast.show(error.message || 'Login failed. Please check your credentials.', 'error');
      } finally {
        btn.textContent = originalText;
        btn.disabled = false;
      }
    });
  },

  renderRegister() {
    const content = document.getElementById('page-content');
    content.innerHTML = `
      <div class="auth-container">
        <div class="auth-card">
          <div class="auth-header">
            <div class="logo">
              <span class="logo-icon">⚡</span>
            </div>
            <h2>Create Workspace</h2>
            <p>Set up your new InstaFlow workspace</p>
          </div>
          
          <form id="register-form" class="auth-form">
            <div class="form-group">
              <label for="tenantName">Workspace Name</label>
              <input type="text" id="tenantName" name="tenantName" required placeholder="My Awesome Agency">
            </div>
            
            <div class="form-group">
              <label for="email">Admin Email</label>
              <input type="email" id="email" name="email" required placeholder="admin@example.com">
            </div>
            
            <div class="form-group">
              <label for="password">Password</label>
              <input type="password" id="password" name="password" required minlength="6" placeholder="••••••••">
            </div>
            
            <button type="submit" class="btn btn-primary btn-block">Create Workspace</button>
          </form>
          
          <div class="auth-footer">
            <p>Already have an account? <a href="#/login">Sign in</a></p>
          </div>
        </div>
      </div>
    `;

    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      const originalText = btn.textContent;
      
      try {
        btn.textContent = 'Creating...';
        btn.disabled = true;
        
        const tenantName = document.getElementById('tenantName').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        const response = await API.register(tenantName, email, password);
        API.setToken(response.token);
        
        Toast.show('Workspace created successfully!', 'success');
        window.location.hash = '#/dashboard';
      } catch (error) {
        Toast.show(error.message || 'Registration failed. Please try again.', 'error');
      } finally {
        btn.textContent = originalText;
        btn.disabled = false;
      }
    });
  }
};
