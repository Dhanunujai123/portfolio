document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---- 1. Scroll Progress Bar ----
  const progressBar = document.getElementById('scroll-progress');
  let scrollRatio = 0;

  function updateScrollProgress() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    scrollRatio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
    if (progressBar) {
      progressBar.style.width = `${scrollRatio * 100}%`;
    }
  }
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  // ---- 2. Interactive 3D Canvas (Wireframe Polyhedron + 3D Particle Field) ----
  const canvas = document.getElementById('bg-3d-canvas');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let mouseX = 0;
    let mouseY = 0;

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    window.addEventListener(
      'mousemove',
      (e) => {
        mouseX = (e.clientX / width - 0.5) * 2;
        mouseY = (e.clientY / height - 0.5) * 2;
      },
      { passive: true }
    );

    // Build 3D Icosahedron vertices & edges
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ].map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return [x / len, y / len, z / len];
    });

    const edges = [
      [0, 11], [0, 5], [0, 1], [0, 7], [0, 10],
      [1, 5], [5, 11], [11, 10], [10, 7], [7, 1],
      [3, 9], [3, 4], [3, 2], [3, 6], [3, 8],
      [4, 9], [2, 4], [6, 2], [8, 6], [9, 8],
      [4, 5], [5, 9], [9, 1], [1, 8], [8, 7],
      [7, 6], [6, 10], [10, 2], [2, 11], [11, 4],
    ];

    // 3D Starfield particles
    const particles = Array.from({ length: 75 }, () => ({
      x: (Math.random() - 0.5) * 1600,
      y: (Math.random() - 0.5) * 1200,
      z: Math.random() * 900 + 100,
      r: Math.random() * 1.8 + 0.6,
      color: Math.random() > 0.5 ? 'rgba(34, 211, 238, 0.55)' : 'rgba(168, 85, 247, 0.5)',
    }));

    function rotatePoint([x, y, z], ax, ay) {
      // Rotate around Y
      const cosY = Math.cos(ay);
      const sinY = Math.sin(ay);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      // Rotate around X
      const cosX = Math.cos(ax);
      const sinX = Math.sin(ax);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      return [x1, y2, z2];
    }

    let t = 0;
    function render3D() {
      ctx.clearRect(0, 0, width, height);
      t += 0.004;

      // Draw 3D particles with scroll & mouse parallax
      const fov = 500;
      for (const p of particles) {
        p.z -= 0.45;
        if (p.z < 60) p.z = 1000;
        const px = p.x - mouseX * 45;
        const py = p.y - mouseY * 35 - scrollRatio * 240;
        const scale = fov / p.z;
        const sx = width / 2 + px * scale;
        const sy = height / 2 + ((py % 1000) + 1000) % 1000 - 500;
        if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) {
          ctx.beginPath();
          ctx.arc(sx, sy, p.r * scale, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }
      }

      // Draw 3D Wireframe Icosahedron (reacts to scroll + mouse)
      const ax = t * 0.7 + scrollRatio * Math.PI * 1.4 + mouseY * 0.35;
      const ay = t + scrollRatio * Math.PI * 1.8 + mouseX * 0.45;
      const radius = Math.min(width, height) * 0.24;
      const cx = width * 0.78;
      const cy = height * 0.45 - scrollRatio * 120;

      const projected = rawVerts.map((v) => {
        const [rx, ry, rz] = rotatePoint(v, ax, ay);
        const scale = fov / (fov + rz * radius + 260);
        return [cx + rx * radius * scale, cy + ry * radius * scale, rz];
      });

      ctx.lineWidth = 1.1;
      for (const [i, j] of edges) {
        const [x1, y1, z1] = projected[i];
        const [x2, y2, z2] = projected[j];
        const alpha = Math.max(0.06, 0.26 - ((z1 + z2) / 2) * 0.1);
        ctx.strokeStyle = `rgba(99, 102, 241, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      for (const [vx, vy, vz] of projected) {
        const alpha = Math.max(0.15, 0.65 - vz * 0.25);
        ctx.beginPath();
        ctx.arc(vx, vy, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(34, 211, 238, ${alpha.toFixed(2)})`;
        ctx.fill();
      }

      requestAnimationFrame(render3D);
    }
    render3D();
  }

  // ---- 3. 3D Mouse Tilt Helper ----
  function attach3DTilt(el, maxTilt = 10) {
    if (!el) return;
    el.addEventListener('mousemove', (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = x * maxTilt * 2;
      const rotateX = -y * maxTilt * 2;
      el.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    });
  }

  attach3DTilt(document.getElementById('portrait-3d-card'), 9);
  document.querySelectorAll('.skill-card').forEach((card) => attach3DTilt(card, 6));

  // ---- 4. Mobile Menu Toggle ----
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

  // ---- 5. 3D Scroll Reveal Animation ----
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
      { threshold: 0.08 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('visible'));
  }

  // ---- 6. Load Projects Dynamically + 3D Tilt ----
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
      attach3DTilt(card, 7);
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

  // ---- 7. Profile Photo + Direct Owner Photo Change on Hero ----
  const imgEl = document.getElementById('profile-photo');
  const fallbackEl = document.getElementById('portrait-fallback');
  const ownerPhotoBar = document.getElementById('owner-photo-bar');
  const quickPhotoInput = document.getElementById('quick-photo-input');
  const quickPhotoBtn = document.getElementById('quick-photo-btn');

  async function loadProfilePhoto() {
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
      // Keep fallback crest
    }
  }

  async function checkOwnerQuickPhoto() {
    if (!ownerPhotoBar || !quickPhotoBtn || !quickPhotoInput) return;
    try {
      const res = await fetch('/api/admin/me');
      if (res.ok) {
        ownerPhotoBar.classList.remove('hidden');
      }
    } catch {
      // Not owner
    }

    quickPhotoBtn.addEventListener('click', () => quickPhotoInput.click());
    quickPhotoInput.addEventListener('change', () => {
      const file = quickPhotoInput.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        alert('Please select an image smaller than 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        quickPhotoBtn.textContent = 'Uploading...';
        const uploadRes = await fetch('/api/admin/profile-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        quickPhotoBtn.textContent = 'Add / Change Photo';
        if (uploadRes.ok) {
          await loadProfilePhoto();
        }
      };
      reader.readAsDataURL(file);
    });
  }

  loadProfilePhoto();
  checkOwnerQuickPhoto();

  // ---- 8. Contact Form Submission ----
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
        submitBtn.textContent = 'Submit Contact Details →';
      }
    });
  }
});
