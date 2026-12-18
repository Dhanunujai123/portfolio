document.addEventListener('DOMContentLoaded', () => {
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');
  const logoutBtn = document.getElementById('logout-btn');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');

  const contactsList = document.getElementById('contacts-list');
  const contactsCount = document.getElementById('contacts-count');
  const refreshContactsBtn = document.getElementById('refresh-contacts');

  const adminProjectsList = document.getElementById('admin-projects-list');
  const projectsCount = document.getElementById('projects-count');
  const projectForm = document.getElementById('project-form');
  const projectFormTitle = document.getElementById('project-form-title');
  const projectCancelBtn = document.getElementById('project-cancel');
  const projectFeedback = document.getElementById('project-feedback');

  const photoForm = document.getElementById('photo-form');
  const photoInput = document.getElementById('photo-input');
  const photoPreview = document.getElementById('admin-photo-preview');
  const photoEmpty = document.getElementById('admin-photo-empty');
  const photoRemoveBtn = document.getElementById('photo-remove-btn');
  const photoFeedback = document.getElementById('photo-feedback');

  function showMsg(el, type, text) {
    el.className = `form-feedback ${type}`;
    el.textContent = text;
  }

  function clearMsg(el) {
    el.className = 'form-feedback';
    el.textContent = '';
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.remove('hidden');
    });
  });

  async function checkAuth() {
    try {
      const res = await fetch('/api/admin/me');
      if (res.ok) {
        loginView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
        await Promise.all([loadContacts(), loadProjects(), loadProfilePhoto(), loadAdminResume()]);
      } else {
        loginView.classList.remove('hidden');
        dashboardView.classList.add('hidden');
        logoutBtn.classList.add('hidden');
      }
    } catch {
      loginView.classList.remove('hidden');
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMsg(loginError);

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg(loginError, 'error', data.error || 'Login failed.');
        return;
      }
      loginForm.reset();
      await checkAuth();
    } catch {
      showMsg(loginError, 'error', 'Network error while signing in.');
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    await checkAuth();
  });

  // Load Private Contacts
  async function loadContacts() {
    contactsList.innerHTML = '';
    const res = await fetch('/api/admin/contacts');
    if (res.status === 401) return checkAuth();
    const data = await res.json();
    const contacts = data.contacts || [];
    contactsCount.textContent = String(contacts.length);

    if (contacts.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'loading-state';
      empty.textContent = 'No contact inquiries yet.';
      contactsList.appendChild(empty);
      return;
    }

    contacts.forEach((c) => {
      const card = document.createElement('article');
      card.className = 'admin-item-card';

      const body = document.createElement('div');
      body.className = 'admin-item-body';

      const name = document.createElement('h3');
      name.textContent = c.name;

      const date = document.createElement('div');
      date.className = 'admin-meta';
      const extraMeta = [c.subject, c.company].filter(Boolean).join(' • ');
      date.textContent = `${extraMeta ? extraMeta + ' | ' : ''}Submitted: ${c.created_at} UTC`;

      const metaRow = document.createElement('div');
      metaRow.className = 'contact-meta-row';

      if (c.mobile) {
        const phoneLink = document.createElement('a');
        phoneLink.href = `tel:${c.mobile}`;
        phoneLink.textContent = `Phone: ${c.mobile}`;
        metaRow.appendChild(phoneLink);
      }

      const emailLink = document.createElement('a');
      emailLink.href = `mailto:${c.email}`;
      emailLink.textContent = `Email: ${c.email}`;

      metaRow.append(emailLink);
      body.append(name, date, metaRow);

      if (c.message) {
        const msg = document.createElement('p');
        msg.textContent = c.message;
        body.appendChild(msg);
      }

      const actions = document.createElement('div');
      actions.className = 'admin-item-actions';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        if (!confirm(`Delete inquiry from ${c.name}?`)) return;
        await fetch(`/api/admin/contacts/${c.id}`, { method: 'DELETE' });
        loadContacts();
      });

      actions.appendChild(delBtn);
      card.append(body, actions);
      contactsList.appendChild(card);
    });
  }

  refreshContactsBtn.addEventListener('click', loadContacts);

  // Load & Manage Projects
  async function loadProjects() {
    adminProjectsList.innerHTML = '';
    const res = await fetch('/api/projects');
    const data = await res.json();
    const projects = data.projects || [];
    projectsCount.textContent = String(projects.length);

    if (projects.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'loading-state';
      empty.textContent = 'No projects published yet.';
      adminProjectsList.appendChild(empty);
      return;
    }

    projects.forEach((p) => {
      const card = document.createElement('article');
      card.className = 'admin-item-card';

      const body = document.createElement('div');
      body.className = 'admin-item-body';

      const cat = document.createElement('div');
      cat.className = 'admin-meta';
      cat.textContent = p.category;

      const title = document.createElement('h3');
      title.textContent = p.title;

      const desc = document.createElement('p');
      desc.textContent = p.description;

      const tags = document.createElement('div');
      tags.className = 'tags';
      (p.tags || []).forEach((t) => {
        const span = document.createElement('span');
        span.className = 'tag';
        span.textContent = t;
        tags.appendChild(span);
      });

      body.append(cat, title, desc, tags);

      const actions = document.createElement('div');
      actions.className = 'admin-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        document.getElementById('project-id').value = p.id;
        document.getElementById('proj-category').value = p.category;
        document.getElementById('proj-title').value = p.title;
        document.getElementById('proj-description').value = p.description;
        document.getElementById('proj-tags').value = (p.tags || []).join(', ');
        document.getElementById('proj-github').value = p.github || '';
        document.getElementById('proj-live').value = p.live || '';
        projectFormTitle.textContent = 'Edit Project';
        projectCancelBtn.classList.remove('hidden');
        clearMsg(projectFeedback);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        if (!confirm(`Delete project "${p.title}"?`)) return;
        const delRes = await fetch(`/api/projects/${p.id}`, { method: 'DELETE' });
        if (delRes.status === 401) return checkAuth();
        loadProjects();
      });

      actions.append(editBtn, delBtn);
      card.append(body, actions);
      adminProjectsList.appendChild(card);
    });
  }

  function resetProjectForm() {
    projectForm.reset();
    document.getElementById('project-id').value = '';
    projectFormTitle.textContent = 'Add New Project';
    projectCancelBtn.classList.add('hidden');
  }

  projectCancelBtn.addEventListener('click', () => {
    resetProjectForm();
    clearMsg(projectFeedback);
  });

  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMsg(projectFeedback);

    const id = document.getElementById('project-id').value;
    const payload = {
      category: document.getElementById('proj-category').value.trim(),
      title: document.getElementById('proj-title').value.trim(),
      description: document.getElementById('proj-description').value.trim(),
      tags: document.getElementById('proj-tags').value.trim(),
      github: document.getElementById('proj-github').value.trim(),
      live: document.getElementById('proj-live').value.trim(),
    };

    const url = id ? `/api/projects/${id}` : '/api/projects';
    const method = id ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) return checkAuth();
      const data = await res.json();

      if (!res.ok) {
        showMsg(projectFeedback, 'error', data.error || 'Could not save project.');
        return;
      }

      showMsg(
        projectFeedback,
        'success',
        id ? 'Project updated on your live portfolio!' : 'New project published to your portfolio!'
      );
      resetProjectForm();
      await loadProjects();
    } catch {
      showMsg(projectFeedback, 'error', 'Network error while saving project.');
    }
  });

  checkAuth();

  // Profile Photo Upload / Remove & Profile Details Edit
  const profileDetailsForm = document.getElementById('profile-details-form');
  const profileDetailsFeedback = document.getElementById('profile-details-feedback');

  async function loadProfilePhoto() {
    try {
      const res = await fetch('/api/profile');
      if (!res.ok) return;
      const data = await res.json();

      if (document.getElementById('prof-name')) {
        document.getElementById('prof-name').value = data.fullName || '';
        document.getElementById('prof-role').value = data.roleLine || '';
        document.getElementById('prof-tagline').value = data.tagline || '';
        document.getElementById('prof-email').value = data.email || '';
        document.getElementById('prof-phone').value = data.phone || '';
        document.getElementById('prof-location').value = data.location || '';
        document.getElementById('prof-linkedin').value = data.linkedin || '';
        document.getElementById('prof-github').value = data.github || '';
      }

      if (data.profileImage) {
        photoPreview.src = data.profileImage;
        photoPreview.classList.remove('hidden');
        photoEmpty.classList.add('hidden');
        photoRemoveBtn.classList.remove('hidden');
      } else {
        photoPreview.classList.add('hidden');
        photoEmpty.classList.remove('hidden');
        photoRemoveBtn.classList.add('hidden');
      }
    } catch {
      // Ignore
    }
  }

  if (profileDetailsForm) {
    profileDetailsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(profileDetailsFeedback);
      const payload = {
        fullName: document.getElementById('prof-name').value.trim(),
        roleLine: document.getElementById('prof-role').value.trim(),
        tagline: document.getElementById('prof-tagline').value.trim(),
        email: document.getElementById('prof-email').value.trim(),
        phone: document.getElementById('prof-phone').value.trim(),
        location: document.getElementById('prof-location').value.trim(),
        linkedin: document.getElementById('prof-linkedin').value.trim(),
        github: document.getElementById('prof-github').value.trim(),
      };
      const res = await fetch('/api/admin/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) return checkAuth();
      if (res.ok) {
        showMsg(profileDetailsFeedback, 'success', 'Profile details updated on your live portfolio!');
      } else {
        showMsg(profileDetailsFeedback, 'error', 'Could not update profile details.');
      }
    });
  }

  if (photoForm) {
    photoForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(photoFeedback);

      const file = photoInput.files[0];
      if (!file) {
        showMsg(photoFeedback, 'error', 'Please choose an image file first.');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showMsg(photoFeedback, 'error', 'Image must be 2MB or smaller.');
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch('/api/admin/profile-photo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUrl: reader.result }),
          });
          if (res.status === 401) return checkAuth();
          const data = await res.json();
          if (!res.ok) {
            showMsg(photoFeedback, 'error', data.error || 'Upload failed.');
            return;
          }
          showMsg(photoFeedback, 'success', 'Profile photo updated on your live portfolio!');
          photoForm.reset();
          await loadProfilePhoto();
        } catch {
          showMsg(photoFeedback, 'error', 'Network error while uploading photo.');
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (photoRemoveBtn) {
    photoRemoveBtn.addEventListener('click', async () => {
      clearMsg(photoFeedback);
      const res = await fetch('/api/admin/profile-photo', { method: 'DELETE' });
      if (res.status === 401) return checkAuth();
      if (res.ok) {
        showMsg(photoFeedback, 'success', 'Profile photo removed.');
        await loadProfilePhoto();
      }
    });
  }

  // Admin Resume PDF Upload / Download / Delete
  const adminResumeForm = document.getElementById('admin-resume-form');
  const adminResumeInput = document.getElementById('admin-resume-input');
  const adminResumeDownload = document.getElementById('admin-resume-download');
  const adminResumeDelete = document.getElementById('admin-resume-delete');
  const adminResumeFeedback = document.getElementById('admin-resume-feedback');

  async function loadAdminResume() {
    if (!adminResumeDownload || !adminResumeDelete) return;
    try {
      const res = await fetch('/api/resume');
      if (!res.ok) return;
      const data = await res.json();
      if (data.hasResume) {
        adminResumeDownload.href = data.resumeUrl;
        adminResumeDownload.setAttribute('download', data.fileName || 'Resume.pdf');
        adminResumeDownload.classList.remove('hidden');
        adminResumeDelete.classList.remove('hidden');
      } else {
        adminResumeDownload.classList.add('hidden');
        adminResumeDelete.classList.add('hidden');
      }
    } catch {
      // Ignore
    }
  }

  if (adminResumeForm) {
    adminResumeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(adminResumeFeedback);
      const file = adminResumeInput.files[0];
      if (!file) return;
      if (file.type !== 'application/pdf') {
        showMsg(adminResumeFeedback, 'error', 'Please select a valid PDF file.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showMsg(adminResumeFeedback, 'error', 'Resume PDF must be 5MB or smaller.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const res = await fetch('/api/admin/resume', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: reader.result, fileName: file.name }),
        });
        if (res.status === 401) return checkAuth();
        if (res.ok) {
          showMsg(adminResumeFeedback, 'success', 'Resume PDF updated!');
          adminResumeForm.reset();
          await loadAdminResume();
        } else {
          showMsg(adminResumeFeedback, 'error', 'Could not upload resume.');
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (adminResumeDelete) {
    adminResumeDelete.addEventListener('click', async () => {
      clearMsg(adminResumeFeedback);
      const res = await fetch('/api/admin/resume', { method: 'DELETE' });
      if (res.status === 401) return checkAuth();
      if (res.ok) {
        showMsg(adminResumeFeedback, 'success', 'Resume PDF deleted.');
        await loadAdminResume();
      }
    });
  }
});
