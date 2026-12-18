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

      const accentRgb =
        getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() ||
        '249, 115, 22';

      ctx.lineWidth = 1;
      for (const [i, j] of edges) {
        const [x1, y1] = projected[i];
        const [x2, y2] = projected[j];
        ctx.strokeStyle = `rgba(${accentRgb}, 0.16)`;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      for (const [vx, vy] of projected) {
        ctx.beginPath();
        ctx.arc(vx, vy, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${accentRgb}, 0.36)`;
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
  document.querySelectorAll('.tilt-card, .tilt-text-3d').forEach((el) => attach3DTilt(el, 6));

  // ---- 3a. Tap Scrolling DHANUNJAI Watermark to Pause for 5 Seconds ----
  const heroMarquee = document.getElementById('hero-marquee');
  let marqueeTimer = null;
  if (heroMarquee) {
    heroMarquee.addEventListener('click', () => {
      heroMarquee.classList.add('is-paused');
      if (marqueeTimer) clearTimeout(marqueeTimer);
      marqueeTimer = setTimeout(() => {
        heroMarquee.classList.remove('is-paused');
      }, 5000);
    });
  }

  // ---- 3b. Wave Navbar Text Splitter ----
  document.querySelectorAll('.wave-link').forEach((link) => {
    const text = link.textContent;
    link.textContent = '';
    Array.from(text).forEach((ch, idx) => {
      const span = document.createElement('span');
      span.className = 'wave-char';
      span.style.setProperty('--char-i', String(idx));
      span.textContent = ch === ' ' ? '\u00A0' : ch;
      link.appendChild(span);
    });
  });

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

  function triggerBubblesBlast(originX, originY) {
    const layer = document.createElement('div');
    layer.className = 'bubble-blast-layer';
    document.body.appendChild(layer);

    const count = 20;
    for (let i = 0; i < count; i++) {
      const b = document.createElement('span');
      const isDark = i % 4 === 0;
      b.className = `blast-bubble${isDark ? ' bubble-dark' : ''}`;
      const size = Math.round(14 + Math.random() * 28);
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 120 + Math.random() * 240;
      b.style.width = `${size}px`;
      b.style.height = `${size}px`;
      b.style.left = `${originX}px`;
      b.style.top = `${originY}px`;
      b.style.setProperty('--bx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      b.style.setProperty('--by', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      layer.appendChild(b);
    }

    setTimeout(() => layer.remove(), 900);
  }

  function openProjectModal(project, originEl) {
    if (originEl) {
      const rect = originEl.getBoundingClientRect();
      triggerBubblesBlast(rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else {
      triggerBubblesBlast(window.innerWidth / 2, window.innerHeight / 2);
    }

    modalCategory.textContent = project.category;
    modalTitle.textContent = project.title;

    const parts = String(project.description || '').split('\n• ');
    modalDesc.textContent = parts[0] || '';

    const oldList = modalDesc.parentElement.querySelector('.modal-highlights');
    if (oldList) oldList.remove();

    if (parts.length > 1) {
      const ul = document.createElement('ul');
      ul.className = 'modal-highlights';
      parts.slice(1).forEach((point) => {
        const li = document.createElement('li');
        li.textContent = point.trim();
        ul.appendChild(li);
      });
      modalDesc.insertAdjacentElement('afterend', ul);
    }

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

  // ---- 6. 360-Degree Drag/Slide Orbital Showcase for Projects Done ----
  const orbitalDragZone = document.getElementById('orbital-drag-zone');
  const orbitalNodesEl = document.getElementById('orbital-nodes');
  const orbitalSpotlightEl = document.getElementById('orbital-spotlight');
  const projPrev = document.getElementById('proj-prev');
  const projNext = document.getElementById('proj-next');
  const projCounter = document.getElementById('proj-counter');
  let allProjects = [];
  let activeProjIdx = 0;
  let currentOrbitDeg = 0;
  let lastRenderedIdx = -1;

  function renderOrbitalSpotlight(project) {
    if (!orbitalSpotlightEl || !project) return;
    orbitalSpotlightEl.innerHTML = '';

    orbitalSpotlightEl.style.animation = 'none';
    void orbitalSpotlightEl.offsetWidth;
    orbitalSpotlightEl.style.animation = '';

    const cat = document.createElement('div');
    cat.className = 'project-category';
    cat.textContent = project.category;

    const title = document.createElement('h3');
    title.textContent = project.title;

    const parts = String(project.description || '').split('\n• ');
    const desc = document.createElement('p');
    desc.textContent = parts[0] || '';

    const tagsWrap = document.createElement('div');
    tagsWrap.className = 'tags';
    (project.tags || []).forEach((t) => {
      const span = document.createElement('span');
      span.className = 'tag';
      span.textContent = t;
      tagsWrap.appendChild(span);
    });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill-cta';
    btn.innerHTML = '<span>Details</span><span class="pill-cta-circle">&rarr;</span>';
    btn.addEventListener('click', () => openProjectModal(project, btn));

    orbitalSpotlightEl.append(cat, title, desc, tagsWrap, btn);
  }

  function updateOrbitalPositions(skipSpotlightCheck = false) {
    if (!orbitalNodesEl) return;
    const nodes = Array.from(orbitalNodesEl.querySelectorAll('.orbital-node'));
    const total = nodes.length;
    if (total === 0) return;

    const stepDeg = 360 / total;
    const radiusX = window.innerWidth < 768 ? 115 : 155;
    const radiusZ = 135;

    let frontIdx = 0;
    let bestCos = -2;

    nodes.forEach((node, idx) => {
      const deg = idx * stepDeg + currentOrbitDeg;
      const rad = (deg * Math.PI) / 180;
      const x = Math.sin(rad) * radiusX;
      const z = Math.cos(rad) * radiusZ;
      const y = -Math.cos(rad) * 32;
      const cosVal = Math.cos(rad);

      if (cosVal > bestCos) {
        bestCos = cosVal;
        frontIdx = idx;
      }

      const scale = Math.max(0.7, 0.88 + cosVal * 0.24);
      node.style.zIndex = String(Math.round(100 + cosVal * 50));
      node.style.opacity = String(Math.max(0.48, 0.72 + cosVal * 0.28));
      node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) scale(${scale.toFixed(2)})`;
    });

    activeProjIdx = frontIdx;
    nodes.forEach((n, i) => n.classList.toggle('is-active', i === activeProjIdx));

    if (projCounter) {
      projCounter.textContent = `${String(activeProjIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }

    if (!skipSpotlightCheck && activeProjIdx !== lastRenderedIdx) {
      lastRenderedIdx = activeProjIdx;
      renderOrbitalSpotlight(allProjects[activeProjIdx]);
    }
  }

  function rotateToIndex(idx) {
    if (allProjects.length === 0) return;
    const stepDeg = 360 / allProjects.length;
    currentOrbitDeg = -idx * stepDeg;
    updateOrbitalPositions();
  }

  function renderOrbitalProjects(projects) {
    if (!orbitalNodesEl) return;
    orbitalNodesEl.innerHTML = '';
    if (projects.length === 0) {
      orbitalNodesEl.textContent = 'No projects published yet.';
      return;
    }

    projects.forEach((project, idx) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'orbital-node';

      const num = document.createElement('span');
      num.className = 'orbital-node-num';
      num.textContent = String(idx + 1).padStart(2, '0');

      const title = document.createElement('span');
      title.className = 'orbital-node-title';
      title.textContent = project.title;

      node.append(num, title);
      node.addEventListener('click', () => {
        if (idx === activeProjIdx) {
          openProjectModal(project, node);
        } else {
          rotateToIndex(idx);
        }
      });
      orbitalNodesEl.appendChild(node);
    });

    lastRenderedIdx = -1;
    rotateToIndex(0);
  }

  // Smooth 360° Drag / Slide left & right
  if (orbitalDragZone) {
    let isDragging = false;
    let startX = 0;
    let startDeg = 0;
    let moved = false;

    const onStart = (clientX) => {
      isDragging = true;
      moved = false;
      startX = clientX;
      startDeg = currentOrbitDeg;
      orbitalNodesEl?.querySelectorAll('.orbital-node').forEach((n) => {
        n.style.transition = 'none';
      });
    };

    const onMove = (clientX) => {
      if (!isDragging) return;
      const dx = clientX - startX;
      if (Math.abs(dx) > 5) moved = true;
      currentOrbitDeg = startDeg + dx * 0.65;
      updateOrbitalPositions();
    };

    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      orbitalNodesEl?.querySelectorAll('.orbital-node').forEach((n) => {
        n.style.transition = '';
      });
      if (moved && allProjects.length > 0) {
        rotateToIndex(activeProjIdx);
      }
    };

    orbitalDragZone.addEventListener('mousedown', (e) => onStart(e.clientX));
    window.addEventListener('mousemove', (e) => onMove(e.clientX));
    window.addEventListener('mouseup', onEnd);

    orbitalDragZone.addEventListener('touchstart', (e) => onStart(e.touches[0].clientX), { passive: true });
    orbitalDragZone.addEventListener('touchmove', (e) => onMove(e.touches[0].clientX), { passive: true });
    orbitalDragZone.addEventListener('touchend', onEnd);
  }

  if (projPrev) {
    projPrev.addEventListener('click', () => {
      if (allProjects.length === 0) return;
      currentOrbitDeg += 360 / allProjects.length;
      updateOrbitalPositions();
    });
  }
  if (projNext) {
    projNext.addEventListener('click', () => {
      if (allProjects.length === 0) return;
      currentOrbitDeg -= 360 / allProjects.length;
      updateOrbitalPositions();
    });
  }
  window.addEventListener('resize', () => updateOrbitalPositions(true));

  async function loadProjects() {
    try {
      const res = await fetch('/api/projects');
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      allProjects = data.projects || [];
      renderOrbitalProjects(allProjects);
    } catch {
      if (orbitalNodesEl) orbitalNodesEl.textContent = 'Unable to load projects right now.';
    }
  }
  loadProjects();

  // ---- 7. Interactive Floating 3D Skill Constellation (DB + Owner Click-to-Delete) ----
  let skillsData = [];
  let activeSkillGroup = 'all';
  let isOwner = false;
  let selectedSkill = null;

  const constellationEl = document.getElementById('skills-constellation');
  const skillTabs = document.querySelectorAll('#skill-tabs .filter-btn');
  const ownerSkillBar = document.getElementById('owner-skill-bar');
  const deleteSelectedSkillBtn = document.getElementById('delete-selected-skill-btn');

  function updateDeleteSkillButton() {
    if (!deleteSelectedSkillBtn) return;
    if (isOwner && selectedSkill) {
      deleteSelectedSkillBtn.textContent = `Delete "${selectedSkill.name}"`;
      deleteSelectedSkillBtn.classList.remove('hidden');
    } else {
      deleteSelectedSkillBtn.classList.add('hidden');
    }
  }

  function renderSkills(group) {
    activeSkillGroup = group;
    if (!constellationEl) return;
    constellationEl.innerHTML = '';
    const filtered =
      group === 'all' ? skillsData : skillsData.filter((s) => s.group === group);

    filtered.forEach((skill, i) => {
      const isSelected = selectedSkill && selectedSkill.id === skill.id;
      const orb = document.createElement('span');
      orb.className = `skill-orb${skill.highlight ? ' orb-highlight' : ''}${isSelected ? ' is-selected' : ''}`;
      orb.style.setProperty('--d', `${((i % 7) * 0.35).toFixed(2)}s`);
      orb.textContent = skill.name;

      if (isOwner) {
        orb.addEventListener('click', () => {
          selectedSkill = isSelected ? null : skill;
          updateDeleteSkillButton();
          renderSkills(activeSkillGroup);
        });
      }

      constellationEl.appendChild(orb);
    });
    updateDeleteSkillButton();
  }

  if (deleteSelectedSkillBtn) {
    deleteSelectedSkillBtn.addEventListener('click', async () => {
      if (!isOwner || !selectedSkill) return;
      const targetId = selectedSkill.id;
      const res = await fetch(`/api/skills/${targetId}`, { method: 'DELETE' });
      if (res.ok) {
        skillsData = skillsData.filter((s) => s.id !== targetId);
        selectedSkill = null;
        renderSkills(activeSkillGroup);
      }
    });
  }

  async function loadSkills() {
    try {
      const res = await fetch('/api/skills');
      if (!res.ok) return;
      const data = await res.json();
      skillsData = data.skills || [];
      renderSkills(activeSkillGroup);
    } catch {
      // Ignore
    }
  }

  skillTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      skillTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderSkills(btn.dataset.group);
    });
  });

  if (ownerSkillBar) {
    ownerSkillBar.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('new-skill-name');
      const groupSelect = document.getElementById('new-skill-group');
      const name = nameInput.value.trim();
      if (!name) return;

      const res = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, group: groupSelect.value }),
      });
      if (res.ok) {
        const data = await res.json();
        skillsData.push(data.skill);
        nameInput.value = '';
        renderSkills(activeSkillGroup);
      }
    });
  }

  loadSkills();

  // ---- 8. HR-Friendly 3-Column Education, Internships & Certifications + Resume ----
  let credentialsData = [];

  const hrCredGrid = document.getElementById('hr-cred-grid');
  const ownerCredBar = document.getElementById('owner-cred-bar');

  function renderEduStack() {
    if (!hrCredGrid) return;
    hrCredGrid.innerHTML = '';

    const groups = [
      { key: 'education', label: 'Education' },
      { key: 'internship', label: 'Internships' },
      { key: 'certification', label: 'Certifications' },
    ];

    groups.forEach((grp) => {
      const items = credentialsData.filter((c) => c.kind === grp.key);
      const col = document.createElement('section');
      col.className = 'hr-column-card tilt-card';

      const head = document.createElement('h3');
      head.className = 'hr-col-title';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = grp.label;
      const countSpan = document.createElement('span');
      countSpan.className = 'hr-col-count';
      countSpan.textContent = String(items.length).padStart(2, '0');
      head.append(titleSpan, countSpan);

      const list = document.createElement('div');
      list.className = 'hr-item-list';

      if (items.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'loading-state';
        empty.textContent = `No ${grp.label.toLowerCase()} added yet.`;
        list.appendChild(empty);
      } else {
        items.forEach((item) => {
          const row = document.createElement('div');
          row.className = 'hr-item';

          const meta = document.createElement('span');
          meta.className = 'hr-item-meta';
          meta.textContent = item.meta;

          const h4 = document.createElement('h4');
          h4.textContent = item.title;

          row.append(meta, h4);

          if (item.description) {
            const p = document.createElement('p');
            p.textContent = item.description;
            row.appendChild(p);
          }

          if (isOwner) {
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'hr-del-btn';
            delBtn.textContent = 'Delete';
            delBtn.addEventListener('click', async () => {
              const res = await fetch(`/api/credentials/${item.id}`, { method: 'DELETE' });
              if (res.ok) {
                credentialsData = credentialsData.filter((c) => c.id !== item.id);
                renderEduStack();
              }
            });
            row.appendChild(delBtn);
          }

          list.appendChild(row);
        });
      }

      col.append(head, list);
      attach3DTilt(col, 5);
      hrCredGrid.appendChild(col);
    });
  }

  async function loadCredentials() {
    try {
      const res = await fetch('/api/credentials');
      if (!res.ok) return;
      const data = await res.json();
      credentialsData = data.credentials || [];
      renderEduStack();
    } catch {
      // Ignore
    }
  }

  if (ownerCredBar) {
    ownerCredBar.addEventListener('submit', async (e) => {
      e.preventDefault();
      const kind = document.getElementById('new-cred-kind').value;
      const meta = document.getElementById('new-cred-meta').value.trim();
      const title = document.getElementById('new-cred-title').value.trim();
      const description = document.getElementById('new-cred-desc').value.trim();
      if (!meta || !title) return;

      const res = await fetch('/api/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, meta, title, description }),
      });
      if (res.ok) {
        const data = await res.json();
        credentialsData.unshift(data.credential);
        ownerCredBar.reset();
        renderEduStack();
      }
    });
  }

  loadCredentials();

  // ---- 8b. Resume Download (Public + Admin) & Owner Update/Delete ----
  const downloadResumeBtn = document.getElementById('download-resume-btn');
  const contactResumeBtn = document.getElementById('contact-resume-btn');
  const noResumeNote = document.getElementById('no-resume-note');
  const ownerResumeInput = document.getElementById('owner-resume-input');
  const ownerResumeUpdateBtn = document.getElementById('owner-resume-update');
  const ownerResumeDeleteBtn = document.getElementById('owner-resume-delete');
  let hasUploadedResume = false;

  async function loadResumeState() {
    try {
      const res = await fetch('/api/resume');
      if (!res.ok) return;
      const data = await res.json();
      hasUploadedResume = Boolean(data.hasResume);
      if (hasUploadedResume && downloadResumeBtn) {
        downloadResumeBtn.href = data.resumeUrl;
        downloadResumeBtn.setAttribute('download', data.fileName || 'Dhanunjai_Vamisetti_Resume.pdf');
        downloadResumeBtn.classList.remove('hidden');
        if (contactResumeBtn) {
          contactResumeBtn.href = data.resumeUrl;
          contactResumeBtn.setAttribute('download', data.fileName || 'Dhanunjai_Vamisetti_Resume.pdf');
          contactResumeBtn.classList.remove('hidden');
        }
        if (noResumeNote) noResumeNote.classList.add('hidden');
      } else {
        if (downloadResumeBtn) downloadResumeBtn.classList.add('hidden');
        if (contactResumeBtn) contactResumeBtn.classList.add('hidden');
        if (noResumeNote) noResumeNote.classList.toggle('hidden', !isOwner);
      }
      if (ownerResumeDeleteBtn) {
        ownerResumeDeleteBtn.classList.toggle('hidden', !(isOwner && hasUploadedResume));
      }
    } catch {
      // Ignore
    }
  }

  if (ownerResumeUpdateBtn && ownerResumeInput) {
    ownerResumeUpdateBtn.addEventListener('click', () => ownerResumeInput.click());
    ownerResumeInput.addEventListener('change', () => {
      const file = ownerResumeInput.files[0];
      if (!file) return;
      if (file.type !== 'application/pdf') {
        alert('Please select a PDF file.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert('Resume PDF must be 5MB or smaller.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        ownerResumeUpdateBtn.textContent = 'Uploading...';
        const res = await fetch('/api/admin/resume', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: reader.result, fileName: file.name }),
        });
        ownerResumeUpdateBtn.textContent = 'Update Resume';
        if (res.ok) await loadResumeState();
      };
      reader.readAsDataURL(file);
    });
  }

  if (ownerResumeDeleteBtn) {
    ownerResumeDeleteBtn.addEventListener('click', async () => {
      const res = await fetch('/api/admin/resume', { method: 'DELETE' });
      if (res.ok) await loadResumeState();
    });
  }

  loadResumeState();

  // ---- 9. Profile Details, Photo & Top-Right Owner/SignOut ----
  const imgEl = document.getElementById('profile-photo');
  const fallbackEl = document.getElementById('portrait-fallback');
  const ownerPhotoBar = document.getElementById('owner-photo-bar');
  const quickPhotoInput = document.getElementById('quick-photo-input');
  const quickPhotoBtn = document.getElementById('quick-photo-btn');
  const navOwnerLogin = document.getElementById('nav-owner-login');
  const navProfilePill = document.getElementById('nav-profile-pill');
  const navMiniAvatar = document.getElementById('nav-mini-avatar');
  const navMiniInitials = document.getElementById('nav-mini-initials');
  const navSignoutBtn = document.getElementById('nav-signout-btn');

  async function loadProfile() {
    try {
      const res = await fetch('/api/profile');
      if (!res.ok) return;
      const p = await res.json();

      if (p.fullName) {
        document.getElementById('nav-brand-name').textContent = p.fullName.toUpperCase();
        const displayEl = document.getElementById('hero-display-name');
        if (displayEl) displayEl.textContent = p.fullName.toUpperCase();
      }
      if (p.roleLine) document.getElementById('hero-role-line').textContent = p.roleLine;
      if (p.tagline) document.getElementById('hero-tagline').textContent = p.tagline;
      if (p.phone) {
        const cPhoneLink = document.getElementById('contact-phone-link');
        const cPhoneText = document.getElementById('contact-phone-text');
        if (cPhoneLink) cPhoneLink.href = `tel:${p.phone}`;
        if (cPhoneText) cPhoneText.textContent = p.phone;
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
        if (navMiniAvatar && navMiniInitials) {
          navMiniAvatar.src = p.profileImage;
          navMiniAvatar.classList.remove('hidden');
          navMiniInitials.classList.add('hidden');
        }
      }
    } catch {
      // Keep defaults
    }
  }

  async function checkOwnerQuickPhoto() {
    if (!ownerPhotoBar || !quickPhotoBtn || !quickPhotoInput) return;
    try {
      const res = await fetch('/api/admin/me');
      if (res.ok) {
        isOwner = true;
        ownerPhotoBar.classList.remove('hidden');
        if (ownerSkillBar) ownerSkillBar.classList.remove('hidden');
        if (ownerCredBar) ownerCredBar.classList.remove('hidden');
        if (ownerResumeUpdateBtn) ownerResumeUpdateBtn.classList.remove('hidden');
        if (navOwnerLogin) navOwnerLogin.classList.add('hidden');
        if (navProfilePill) navProfilePill.classList.remove('hidden');
        renderSkills(activeSkillGroup);
        renderEduStack();
        loadResumeState();
      } else {
        isOwner = false;
        ownerPhotoBar.classList.add('hidden');
        if (ownerSkillBar) ownerSkillBar.classList.add('hidden');
        if (ownerCredBar) ownerCredBar.classList.add('hidden');
        if (ownerResumeUpdateBtn) ownerResumeUpdateBtn.classList.add('hidden');
        if (ownerResumeDeleteBtn) ownerResumeDeleteBtn.classList.add('hidden');
        if (navOwnerLogin) navOwnerLogin.classList.remove('hidden');
        if (navProfilePill) navProfilePill.classList.add('hidden');
      }
    } catch {
      // Not owner
    }

    if (navSignoutBtn) {
      navSignoutBtn.addEventListener('click', async () => {
        await fetch('/api/admin/logout', { method: 'POST' });
        isOwner = false;
        ownerPhotoBar.classList.add('hidden');
        if (ownerSkillBar) ownerSkillBar.classList.add('hidden');
        if (ownerCredBar) ownerCredBar.classList.add('hidden');
        if (ownerResumeUpdateBtn) ownerResumeUpdateBtn.classList.add('hidden');
        if (ownerResumeDeleteBtn) ownerResumeDeleteBtn.classList.add('hidden');
        if (navProfilePill) navProfilePill.classList.add('hidden');
        if (navOwnerLogin) navOwnerLogin.classList.remove('hidden');
        renderSkills(activeSkillGroup);
        renderEduStack();
        loadResumeState();
      });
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

  // ---- 10. Copy Buttons & Recruiter Contact Form Submission ----
  const copyEmailBtn = document.getElementById('copy-email-btn');
  const copyPhoneBtn = document.getElementById('copy-phone-btn');

  function wireCopyButton(btn, getText) {
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const val = getText();
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        const orig = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => {
          btn.textContent = orig;
        }, 1800);
      } catch {
        // Fallback ignored
      }
    });
  }

  wireCopyButton(copyEmailBtn, () => document.getElementById('contact-email-text')?.textContent.trim());
  wireCopyButton(copyPhoneBtn, () => document.getElementById('contact-phone-text')?.textContent.trim());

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
        email: document.getElementById('contact-email').value.trim(),
        company: document.getElementById('contact-company').value.trim(),
        mobile: document.getElementById('contact-mobile').value.trim(),
        subject: document.getElementById('contact-subject').value,
        message: document.getElementById('contact-message').value.trim(),
      };

      if (payload.name.length < 2) {
        showFeedback('error', 'Please enter your full name.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        showFeedback('error', 'Please enter a valid work email address.');
        return;
      }
      if (payload.mobile) {
        const digits = payload.mobile.replace(/[\s\-+()]/g, '');
        if (!/^\d{10,15}$/.test(digits)) {
          showFeedback('error', 'Please enter a valid 10–15 digit phone number.');
          return;
        }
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
          showFeedback('error', data.error || 'Could not send your message.');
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
