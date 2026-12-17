document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Mobile Menu Toggle
  const menuToggle = document.getElementById('menu-toggle');
  const navMenu = document.getElementById('nav-menu');
  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Scroll Reveal Animation
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('visible'));
  }

  // Load Projects Dynamically from Backend API
  const projectsGrid = document.getElementById('projects-grid');
  const filterBar = document.getElementById('project-filters');
  let allProjects = [];
  let activeCategory = 'All';

  function renderProjects(projects) {
    projectsGrid.innerHTML = '';

    const filtered =
      activeCategory === 'All'
        ? projects
        : projects.filter((p) => p.category === activeCategory);

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'loading-state';
      empty.textContent = 'No projects found in this category.';
      projectsGrid.appendChild(empty);
      return;
    }

    filtered.forEach((project) => {
      const card = document.createElement('article');
      card.className = 'project-card';

      const top = document.createElement('div');
      const category = document.createElement('div');
      category.className = 'project-category';
      category.textContent = project.category;

      const title = document.createElement('h3');
      title.textContent = project.title;

      const desc = document.createElement('p');
      desc.textContent = project.description;

      top.append(category, title, desc);

      const bottom = document.createElement('div');
      const tagsWrap = document.createElement('div');
      tagsWrap.className = 'tags';
      (project.tags || []).forEach((tagText) => {
        const span = document.createElement('span');
        span.className = 'tag';
        span.textContent = tagText;
        tagsWrap.appendChild(span);
      });
      bottom.appendChild(tagsWrap);

      if (project.github || project.live) {
        const linksWrap = document.createElement('div');
        linksWrap.className = 'project-links';

        if (project.github) {
          const gh = document.createElement('a');
          gh.href = project.github;
          gh.target = '_blank';
          gh.rel = 'noopener noreferrer';
          gh.textContent = 'GitHub →';
          linksWrap.appendChild(gh);
        }

        if (project.live) {
          const live = document.createElement('a');
          live.href = project.live;
          live.target = '_blank';
          live.rel = 'noopener noreferrer';
          live.textContent = 'Live Demo →';
          linksWrap.appendChild(live);
        }

        bottom.appendChild(linksWrap);
      }

      card.append(top, bottom);
      projectsGrid.appendChild(card);
    });
  }

  function renderFilters(projects) {
    filterBar.innerHTML = '';
    const categories = ['All', ...new Set(projects.map((p) => p.category))];

    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-btn${cat === activeCategory ? ' active' : ''}`;
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        filterBar.querySelectorAll('.filter-btn').forEach((b) => {
          b.classList.toggle('active', b.textContent === cat);
        });
        renderProjects(allProjects);
      });
      filterBar.appendChild(btn);
    });
  }

  async function loadProjects() {
    try {
      const res = await fetch('/api/projects');
      if (!res.ok) throw new Error('Failed to load');
      const data = await res.json();
      allProjects = data.projects || [];
      renderFilters(allProjects);
      renderProjects(allProjects);
    } catch {
      projectsGrid.innerHTML = '';
      const err = document.createElement('p');
      err.className = 'loading-state';
      err.textContent = 'Unable to load projects right now.';
      projectsGrid.appendChild(err);
    }
  }

  loadProjects();

  // Load Owner Profile Photo if uploaded
  async function loadProfilePhoto() {
    const imgEl = document.getElementById('profile-photo');
    const fallbackEl = document.getElementById('portrait-fallback');
    if (!imgEl || !fallbackEl) return;

    try {
      const res = await fetch('/api/profile');
      if (!res.ok) return;
      const data = await res.json();
      if (data.profileImage) {
        imgEl.src = data.profileImage;
        imgEl.onload = () => {
          imgEl.classList.remove('hidden');
          fallbackEl.classList.add('hidden');
        };
      }
    } catch {
      // Keep fallback crest silently
    }
  }

  loadProfilePhoto();

  // Contact Form Submission
  const contactForm = document.getElementById('contact-form');
  const submitBtn = document.getElementById('contact-submit');
  const feedbackEl = document.getElementById('contact-feedback');

  function showFeedback(type, message) {
    feedbackEl.className = `form-feedback ${type}`;
    feedbackEl.textContent = message;
  }

  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      feedbackEl.className = 'form-feedback';
      feedbackEl.textContent = '';

      const payload = {
        name: document.getElementById('contact-name').value.trim(),
        mobile: document.getElementById('contact-mobile').value.trim(),
        email: document.getElementById('contact-email').value.trim(),
        message: document.getElementById('contact-message').value.trim(),
      };

      if (payload.name.length < 2) {
        showFeedback('error', 'Please enter your full name.');
        return;
      }

      const digits = payload.mobile.replace(/[\s\-+()]/g, '');
      if (!/^\d{10,15}$/.test(digits)) {
        showFeedback('error', 'Please enter a valid 10–15 digit mobile number.');
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        showFeedback('error', 'Please enter a valid Gmail or email address.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
          showFeedback('error', data.error || 'Could not submit your details.');
        } else {
          showFeedback('success', data.message);
          contactForm.reset();
        }
      } catch {
        showFeedback('error', 'Network error. Please try again.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Contact Details';
      }
    });
  }
});
