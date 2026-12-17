document.addEventListener('DOMContentLoaded', () => {
  const scrollStage = document.getElementById('scroll-stage');
  const progressBar = document.getElementById('scroll-progress');
  const sections = Array.from(document.querySelectorAll('.stage-section'));
  const stageDots = Array.from(document.querySelectorAll('.stage-dot'));
  const navLinks = Array.from(document.querySelectorAll('.nav-menu a'));

  // ---- 1. Single-Section Scroll-Snap Controller & 3D Stage Transitions ----
  let scrollRatio = 0;

  function updateStageState() {
    if (!scrollStage) return;
    const maxScroll = scrollStage.scrollHeight - scrollStage.clientHeight;
    scrollRatio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollStage.scrollTop / maxScroll)) : 0;
    if (progressBar) {
      progressBar.style.width = `${scrollRatio * 100}%`;
    }

    const stageMid = scrollStage.scrollTop + scrollStage.clientHeight * 0.45;
    let activeId = sections[0]?.id;

    for (const sec of sections) {
      if (stageMid >= sec.offsetTop) {
        activeId = sec.id;
      }
    }

    sections.forEach((sec) => {
      sec.classList.toggle('stage-active', sec.id === activeId);
    });
    stageDots.forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.target === activeId);
    });
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
    });
  }

  if (scrollStage) {
    scrollStage.addEventListener('scroll', updateStageState, { passive: true });
    updateStageState();
  }

  function scrollToSection(id) {
    const target = document.getElementById(id);
    if (target && scrollStage) {
      scrollStage.scrollTo({ top: target.offsetTop, behavior: 'smooth' });
    }
  }

  stageDots.forEach((dot) => {
    dot.addEventListener('click', () => scrollToSection(dot.dataset.target));
  });

  document.querySelectorAll('a[href^="#stage-"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      const id = anchor.getAttribute('href').slice(1);
      scrollToSection(id);
    });
  });

  // ---- 2. Interactive 3D Geometric Mesh Canvas ----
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

    function rotatePoint([x, y, z], ax, ay) {
      const cosY = Math.cos(ay);
      const sinY = Math.sin(ay);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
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

      const fov = 520;
      const ax = t * 0.6 + scrollRatio * Math.PI * 2 + mouseY * 0.35;
      const ay = t + scrollRatio * Math.PI * 2.5 + mouseX * 0.45;
      const radius = Math.min(width, height) * 0.26;
      const cx = width * (0.72 - scrollRatio * 0.25);
      const cy = height * 0.48;

      const projected = rawVerts.map((v) => {
        const [rx, ry, rz] = rotatePoint(v, ax, ay);
        const scale = fov / (fov + rz * radius + 260);
        return [cx + rx * radius * scale, cy + ry * radius * scale];
      });

      ctx.lineWidth = 1;
      for (const [i, j] of edges) {
        const [x1, y1] = projected[i];
        const [x2, y2] = projected[j];
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.14)';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      for (const [vx, vy] of projected) {
        ctx.beginPath();
        ctx.arc(vx, vy, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
        ctx.fill();
      }

      requestAnimationFrame(render3D);
    }
    render3D();
  }

  // ---- 3. 3D Mouse Tilt Helper ----
  function attach3DTilt(el, maxTilt = 7) {
    if (!el) return;
    el.addEventListener('mousemove', (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.transform = `perspective(1000px) rotateX(${(-y * maxTilt * 2).toFixed(2)}deg) rotateY(${(x * maxTilt * 2).toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = '';
    });
  }
  document.querySelectorAll('.tilt-card').forEach((el) => attach3DTilt(el, 7));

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

  // ---- 5. Clickable 3D Project Modal ----
  const modal = document.getElementById('project-modal');
  const modalClose = document.getElementById('modal-close');
  const modalCategory = document.getElementById('modal-category');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-description');
  const modalTags = document.getElementById('modal-tags');
  const modalLinks = document.getElementById('modal-links');

  function openProjectModal(project) {
    modalCategory.textContent = project.category;
    modalTitle.textContent = project.title;
    modalDesc.textContent = project.description;

    modalTags.innerHTML = '';
    (project.tags || []).forEach((t) => {
      const span = document.createElement('span');
      span.className = 'tag';
      span.textContent = t;
      modalTags.appendChild(span);
    });

    modalLinks.innerHTML = '';
    if (project.github) {
      const gh = document.createElement('a');
      gh.href = project.github;
      gh.target = '_blank';
      gh.rel = 'noopener noreferrer';
      gh.textContent = 'View on GitHub ↗';
      modalLinks.appendChild(gh);
    }
    if (project.live) {
      const live = document.createElement('a');
      live.href = project.live;
      live.target = '_blank';
      live.rel = 'noopener noreferrer';
      live.textContent = 'Open Live Demo ↗';
      modalLinks.appendChild(live);
    }
    modal.classList.remove('hidden');
  }

  if (modalClose) modalClose.addEventListener('click', () => modal.classList.add('hidden'));
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') modal.classList.add('hidden');
    });
  }

  // ---- 6. 3D Coverflow Carousel for Projects Done ----
  const coverflowStage = document.getElementById('coverflow-stage');
  const projPrev = document.getElementById('proj-prev');
  const projNext = document.getElementById('proj-next');
  const projCounter = document.getElementById('proj-counter');
  let allProjects = [];
  let activeProjIdx = 0;

  function updateCoverflowPositions() {
    const cards = Array.from(coverflowStage.querySelectorAll('.coverflow-card'));
    const total = cards.length;
    if (total === 0) return;

    if (projCounter) {
      projCounter.textContent = `${String(activeProjIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }

    const isMobile = window.innerWidth < 768;
    const xStep = isMobile ? 220 : 320;

    cards.forEach((card, idx) => {
      let offset = idx - activeProjIdx;
      if (offset > total / 2) offset -= total;
      if (offset < -total / 2) offset += total;

      const absOffset = Math.abs(offset);
      const isCenter = offset === 0;
      card.classList.toggle('is-center', isCenter);

      if (absOffset > 2) {
        card.style.opacity = '0';
        card.style.pointerEvents = 'none';
        card.style.transform = 'translateX(0) translateZ(-400px) scale(0.6)';
        return;
      }

      const translateX = offset * xStep;
      const translateZ = isCenter ? 60 : -140 * absOffset;
      const rotateY = offset * -22;
      const scale = isCenter ? 1 : Math.max(0.75, 1 - absOffset * 0.14);

      card.style.zIndex = String(20 - absOffset);
      card.style.opacity = isCenter ? '1' : '0.68';
      card.style.pointerEvents = 'auto';
      card.style.transform = `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`;
    });
  }

  function renderCoverflow(projects) {
    coverflowStage.innerHTML = '';
    if (projects.length === 0) {
      coverflowStage.textContent = 'No projects published yet.';
      return;
    }

    projects.forEach((project, idx) => {
      const card = document.createElement('article');
      card.className = 'coverflow-card';

      const cat = document.createElement('div');
      cat.className = 'project-category';
      cat.textContent = project.category;

      const title = document.createElement('h3');
      title.textContent = project.title;

      const desc = document.createElement('p');
      desc.textContent = project.description;

      const tagsWrap = document.createElement('div');
      tagsWrap.className = 'tags';
      (project.tags || []).forEach((t) => {
        const span = document.createElement('span');
        span.className = 'tag';
        span.textContent = t;
        tagsWrap.appendChild(span);
      });

      const hint = document.createElement('span');
      hint.className = 'click-hint';
      hint.textContent = 'Click to open 3D view →';

      card.append(cat, title, desc, tagsWrap, hint);
      card.addEventListener('click', () => {
        if (idx === activeProjIdx) {
          openProjectModal(project);
        } else {
          activeProjIdx = idx;
          updateCoverflowPositions();
        }
      });
      coverflowStage.appendChild(card);
    });

    updateCoverflowPositions();
  }

  if (projPrev) {
    projPrev.addEventListener('click', () => {
      if (allProjects.length === 0) return;
      activeProjIdx = (activeProjIdx - 1 + allProjects.length) % allProjects.length;
      updateCoverflowPositions();
    });
  }
  if (projNext) {
    projNext.addEventListener('click', () => {
      if (allProjects.length === 0) return;
      activeProjIdx = (activeProjIdx + 1) % allProjects.length;
      updateCoverflowPositions();
    });
  }
  window.addEventListener('resize', updateCoverflowPositions);

  async function loadProjects() {
    try {
      const res = await fetch('/api/projects');
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      allProjects = data.projects || [];
      renderCoverflow(allProjects);
    } catch {
      coverflowStage.textContent = 'Unable to load projects right now.';
    }
  }
  loadProjects();

  // ---- 7. Interactive Floating 3D Skill Constellation ----
  const SKILLS_DATA = [
    { name: 'Dialogflow CX', group: 'ai', highlight: true },
    { name: 'Amazon Connect', group: 'ai', highlight: true },
    { name: 'Amazon Lex', group: 'ai', highlight: true },
    { name: 'IVR', group: 'ai', highlight: true },
    { name: 'Manual Testing', group: 'ai', highlight: true },
    { name: 'Core Java', group: 'lang' },
    { name: 'Python', group: 'lang' },
    { name: 'SQL', group: 'lang' },
    { name: 'JavaScript', group: 'lang' },
    { name: 'TypeScript', group: 'lang' },
    { name: 'OOP & Collections', group: 'lang' },
    { name: 'Multithreading', group: 'lang' },
    { name: 'Exception Handling', group: 'lang' },
    { name: 'Spring Boot', group: 'backend' },
    { name: 'Spring Framework', group: 'backend' },
    { name: 'Hibernate ORM', group: 'backend' },
    { name: 'JDBC', group: 'backend' },
    { name: 'Servlets & JSP', group: 'backend' },
    { name: 'REST APIs', group: 'backend' },
    { name: 'Node.js', group: 'backend' },
    { name: 'React.js', group: 'cloud' },
    { name: 'HTML5 & CSS3', group: 'cloud' },
    { name: 'Bootstrap 5', group: 'cloud' },
    { name: 'AWS', group: 'cloud', highlight: true },
    { name: 'GitHub', group: 'cloud' },
    { name: 'Eclipse & STS', group: 'cloud' },
    { name: 'VS Code', group: 'cloud' },
  ];

  const constellationEl = document.getElementById('skills-constellation');
  const skillTabs = document.querySelectorAll('#skill-tabs .filter-btn');

  function renderSkills(group) {
    if (!constellationEl) return;
    constellationEl.innerHTML = '';
    const filtered =
      group === 'all' ? SKILLS_DATA : SKILLS_DATA.filter((s) => s.group === group);

    filtered.forEach((skill, i) => {
      const orb = document.createElement('span');
      orb.className = `skill-orb${skill.highlight ? ' orb-highlight' : ''}`;
      orb.style.setProperty('--d', `${((i % 7) * 0.35).toFixed(2)}s`);
      orb.textContent = skill.name;
      constellationEl.appendChild(orb);
    });
  }

  skillTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      skillTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderSkills(btn.dataset.group);
    });
  });
  renderSkills('all');

  // ---- 8. Interactive 3D Education & Experience Deck ----
  const EDU_ITEMS = [
    {
      meta: '2020 – 2024 • CGPA: 7.56',
      short: 'B.Tech (ECE)',
      title: 'B.Tech, Electronics & Communication Engineering',
      body: 'Sri Vasavi Engineering College, Tadepalligudem. Built strong foundations in embedded communication, signal systems, and software engineering.',
    },
    {
      meta: 'Internship • AICTE',
      short: 'AI & Cloud Internship',
      title: 'Emerging Technologies (AI & Cloud) — AICTE',
      body: 'Hands-on exposure to artificial intelligence concepts, conversational workflows, and cloud platforms through AICTE.',
    },
    {
      meta: 'Verified Credentials',
      short: 'Certifications',
      title: 'Industry & Academic Certifications',
      list: [
        'Andhra Pradesh State Skill Development Corporation',
        'Space Club & Purple Techno Solutions (AICTE Sponsored)',
        'Edunet Foundation Certificate of Completion',
      ],
    },
    {
      meta: '2018 – 2020 • CGPA: 9.61',
      short: 'Intermediate',
      title: 'Higher Secondary (Intermediate)',
      body: 'AKRG Junior College, Nallajerla — graduated with a 9.61 CGPA.',
    },
    {
      meta: '2017 – 2018 • CGPA: 9.8',
      short: 'SSC',
      title: 'Secondary School Certificate (SSC)',
      body: 'ZPPH School, Singarajupalem — graduated with a 9.8 CGPA.',
    },
  ];

  const eduNavList = document.getElementById('edu-nav-list');
  const edu3dStage = document.getElementById('edu-3d-stage');
  let activeEduIdx = 0;

  function renderEduDeck() {
    if (!eduNavList || !edu3dStage) return;
    eduNavList.innerHTML = '';

    EDU_ITEMS.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `edu-nav-btn${idx === activeEduIdx ? ' active' : ''}`;

      const meta = document.createElement('span');
      meta.textContent = item.meta;
      const strong = document.createElement('strong');
      strong.textContent = item.short;

      btn.append(meta, strong);
      btn.addEventListener('click', () => {
        activeEduIdx = idx;
        renderEduDeck();
      });
      eduNavList.appendChild(btn);
    });

    const current = EDU_ITEMS[activeEduIdx];
    edu3dStage.innerHTML = '';
    const card = document.createElement('article');
    card.className = 'edu-3d-card tilt-card';

    const meta = document.createElement('span');
    meta.className = 'timeline-meta';
    meta.textContent = current.meta;

    const h3 = document.createElement('h3');
    h3.textContent = current.title;
    card.append(meta, h3);

    if (current.body) {
      const p = document.createElement('p');
      p.textContent = current.body;
      card.appendChild(p);
    }
    if (current.list) {
      const ul = document.createElement('ul');
      current.list.forEach((liText) => {
        const li = document.createElement('li');
        li.textContent = liText;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    attach3DTilt(card, 6);
    edu3dStage.appendChild(card);
  }
  renderEduDeck();

  // ---- 9. Profile Details & Photo ----
  const imgEl = document.getElementById('profile-photo');
  const fallbackEl = document.getElementById('portrait-fallback');
  const ownerPhotoBar = document.getElementById('owner-photo-bar');
  const quickPhotoInput = document.getElementById('quick-photo-input');
  const quickPhotoBtn = document.getElementById('quick-photo-btn');

  async function loadProfile() {
    try {
      const res = await fetch('/api/profile');
      if (!res.ok) return;
      const p = await res.json();

      if (p.fullName) document.getElementById('nav-brand-name').textContent = p.fullName;
      if (p.roleLine) document.getElementById('hero-role-line').textContent = p.roleLine;
      if (p.tagline) document.getElementById('hero-tagline').textContent = p.tagline;
      if (p.phone) {
        const navPhone = document.getElementById('nav-phone');
        const cPhoneLink = document.getElementById('contact-phone-link');
        const cPhoneText = document.getElementById('contact-phone-text');
        navPhone.textContent = p.phone;
        navPhone.href = `tel:${p.phone}`;
        cPhoneLink.href = `tel:${p.phone}`;
        cPhoneText.textContent = p.phone;
      }
      if (p.email) {
        document.getElementById('contact-email-link').href = `mailto:${p.email}`;
        document.getElementById('contact-email-text').textContent = p.email;
      }
      if (p.location) document.getElementById('contact-location-text').textContent = p.location;
      if (p.linkedin) document.getElementById('contact-linkedin-link').href = p.linkedin;
      if (p.github) document.getElementById('contact-github-link').href = p.github;

      if (p.profileImage && imgEl && fallbackEl) {
        imgEl.src = p.profileImage;
        imgEl.onload = () => {
          imgEl.classList.remove('hidden');
          fallbackEl.classList.add('hidden');
        };
      }
    } catch {
      // Keep defaults
    }
  }

  async function checkOwnerQuickPhoto() {
    if (!ownerPhotoBar || !quickPhotoBtn || !quickPhotoInput) return;
    try {
      const res = await fetch('/api/admin/me');
      if (res.ok) ownerPhotoBar.classList.remove('hidden');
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
        if (uploadRes.ok) await loadProfile();
      };
      reader.readAsDataURL(file);
    });
  }

  loadProfile();
  checkOwnerQuickPhoto();

  // ---- 10. Contact Form Submission ----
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
      }
    });
  }
});
