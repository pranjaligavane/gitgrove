/* ============================================================
   GITGROVE — script.js
   GitHub Public API: No key needed (60 req/hour)
   Features: Profile, Languages, Top Repos, Scatter, Activity
   ============================================================ */

// ── SAGE & CREAM CHART COLORS ──
const CHART_COLORS = [
  '#588157', '#A3B18A', '#3A5A40', '#748C6B', '#DAD7CD',
  '#C5D5BE', '#283618', '#9AA888', '#B5C9A3', '#4E7048',
];
const CHART_BORDERS = [
  '#3A5A40', '#748C6B', '#283618', '#588157', '#A3B18A',
  '#9AA888', '#1A2510', '#748C6B', '#8FB07C', '#3A5A40',
];

// Language → color map (popular languages)
const LANG_COLORS = {
  JavaScript: '#F7DF1E', TypeScript: '#3178C6', Python: '#3572A5',
  Java: '#B07219', 'C++': '#F34B7D', C: '#555555', 'C#': '#178600',
  Ruby: '#701516', Go: '#00ADD8', Rust: '#DEA584', PHP: '#4F5D95',
  Swift: '#FA7343', Kotlin: '#A97BFF', Dart: '#00B4AB',
  HTML: '#E34C26', CSS: '#563D7C', Shell: '#89E051',
  Vue: '#41B883', Svelte: '#FF3E00', Scala: '#C22D40',
  R: '#198CE7', MATLAB: '#E16737', Jupyter: '#DA5B0B',
  default: '#A3B18A'
};

// ── STATE ──
let allRepos = [];
let displayedCount = 12;
let currentSort = 'stars';
let charts = {};

// ── DOM ──
const usernameInput = document.getElementById('username-input');
const searchBtn     = document.getElementById('search-btn');
const btnText       = document.getElementById('btn-text');
const btnLoader     = document.getElementById('btn-loader');
const errorMsg      = document.getElementById('error-msg');
const errorText     = document.getElementById('error-text');
const results       = document.getElementById('results');
const loadMoreBtn   = document.getElementById('load-more-btn');

// ── EVENT LISTENERS ──
searchBtn.addEventListener('click', runSearch);
usernameInput.addEventListener('keydown', e => { if (e.key === 'Enter') runSearch(); });

document.querySelectorAll('.quick-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    usernameInput.value = chip.dataset.user;
    runSearch();
  });
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentSort = btn.dataset.sort;
    renderRepoGrid();
  });
});

loadMoreBtn.addEventListener('click', () => {
  displayedCount += 12;
  renderRepoGrid();
});

// ── MAIN SEARCH ──
async function runSearch() {
  const username = usernameInput.value.trim();
  if (!username) { shake(usernameInput); return; }

  setLoading(true);
  hideError();
  results.classList.add('hidden');
  allRepos = [];
  displayedCount = 12;
  currentSort = 'stars';
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-sort="stars"]').classList.add('active');

  try {
    // Fetch user profile + repos + activity in parallel
    const [user, repos, events] = await Promise.all([
      ghFetch(`https://api.github.com/users/${username}`),
      fetchAllRepos(username),
      ghFetch(`https://api.github.com/users/${username}/events/public?per_page=20`),
    ]);

    allRepos = repos;
    destroyCharts();

    renderProfile(user);
    renderSummaryCards(repos);
    renderLanguageChart(repos);
    renderTopReposChart(repos);
    renderScatterChart(repos);
    renderRepoGrid();
    renderActivityFeed(events);

    results.classList.remove('hidden');
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });

  } catch (err) {
    showError(err.message || 'Something went wrong. Please try again.');
  } finally {
    setLoading(false);
  }
}

// ── GITHUB FETCH ──
async function ghFetch(url) {
  const res = await fetch(url, {
    headers: { 'Accept': 'application/vnd.github.v3+json' }
  });
  if (res.status === 404) throw new Error('User not found. Please check the username.');
  if (res.status === 403) throw new Error('GitHub rate limit reached. Please wait a minute and try again.');
  if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
  return res.json();
}

async function fetchAllRepos(username) {
  let page = 1;
  let all = [];
  while (true) {
    const batch = await ghFetch(
      `https://api.github.com/users/${username}/repos?per_page=100&page=${page}&sort=pushed`
    );
    all = [...all, ...batch];
    if (batch.length < 100) break;
    page++;
    if (page > 5) break; // safety cap at 500 repos
  }
  return all;
}

// ── RENDER PROFILE ──
function renderProfile(user) {
  document.getElementById('avatar').src = user.avatar_url;
  document.getElementById('profile-name').textContent = user.name || user.login;
  document.getElementById('profile-login').textContent = `@${user.login}`;
  document.getElementById('profile-bio').textContent   = user.bio || '';

  // Badges
  document.getElementById('badge-type').textContent = user.type || 'User';
  if (user.hireable) document.getElementById('badge-hireable').classList.remove('hidden');
  else document.getElementById('badge-hireable').classList.add('hidden');

  // Meta
  if (user.location) {
    document.getElementById('loc-text').textContent = user.location;
    document.getElementById('meta-location').classList.remove('hidden');
  }
  if (user.company) {
    document.getElementById('company-text').textContent = user.company;
    document.getElementById('meta-company').classList.remove('hidden');
  }
  if (user.blog) {
    const link = document.getElementById('blog-link');
    link.href = user.blog.startsWith('http') ? user.blog : `https://${user.blog}`;
    link.textContent = user.blog.replace(/^https?:\/\//, '');
    document.getElementById('meta-blog').classList.remove('hidden');
  }

  const joined = new Date(user.created_at);
  document.getElementById('joined-text').textContent =
    `Joined ${joined.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;

  // Stats (animated)
  animateCount(document.getElementById('stat-repos'),     user.public_repos);
  animateCount(document.getElementById('stat-followers'), user.followers);
  animateCount(document.getElementById('stat-following'), user.following);
  animateCount(document.getElementById('stat-gists'),     user.public_gists);

  // GitHub link
  const ghLink = document.getElementById('gh-link');
  ghLink.href = user.html_url;

  document.getElementById('profile-section').style.animation = 'none';
  void document.getElementById('profile-section').offsetWidth;
  document.getElementById('profile-section').style.animation = '';
}

// ── RENDER SUMMARY CARDS ──
function renderSummaryCards(repos) {
  const totalStars = repos.reduce((s, r) => s + r.stargazers_count, 0);
  const totalForks = repos.reduce((s, r) => s + r.forks_count, 0);
  const langs      = new Set(repos.map(r => r.language).filter(Boolean));
  const totalSize  = repos.reduce((s, r) => s + (r.size || 0), 0);
  const sizeFmt    = totalSize > 1024
    ? `${(totalSize / 1024).toFixed(1)} MB`
    : `${totalSize} KB`;

  animateCount(document.getElementById('val-stars'), totalStars);
  animateCount(document.getElementById('val-forks'), totalForks);
  document.getElementById('val-langs').textContent = langs.size;
  document.getElementById('val-size').textContent  = sizeFmt;
}

// ── RENDER LANGUAGE CHART ──
function renderLanguageChart(repos) {
  const freq = {};
  repos.forEach(r => {
    if (r.language) freq[r.language] = (freq[r.language] || 0) + 1;
  });

  const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const labels = sorted.map(([l]) => l);
  const data   = sorted.map(([, c]) => c);
  const colors = labels.map(l => LANG_COLORS[l] || LANG_COLORS.default);

  if (charts.lang) charts.lang.destroy();
  const ctx = document.getElementById('lang-chart').getContext('2d');
  charts.lang = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: '#FFFFFF',
        borderWidth: 3,
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${ctx.raw} repo${ctx.raw > 1 ? 's' : ''}`
          },
          bodyFont: { family: 'DM Sans', weight: '600' },
          titleFont: { family: 'DM Sans', weight: '700' },
        }
      },
      animation: { animateRotate: true, duration: 900 }
    }
  });

  // Custom legend chips
  const legend = document.getElementById('lang-legend');
  legend.innerHTML = sorted.map(([lang, count]) => `
    <div class="lang-chip">
      <span class="lang-dot" style="background:${LANG_COLORS[lang] || LANG_COLORS.default}"></span>
      ${lang} <span style="color:var(--text-muted);margin-left:2px">(${count})</span>
    </div>
  `).join('');
}

// ── RENDER TOP REPOS CHART ──
function renderTopReposChart(repos) {
  const top = [...repos]
    .filter(r => !r.fork)
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 8);

  if (charts.repos) charts.repos.destroy();
  const ctx = document.getElementById('repos-chart').getContext('2d');
  charts.repos = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: top.map(r => r.name.length > 18 ? r.name.slice(0, 17) + '…' : r.name),
      datasets: [{
        label: '⭐ Stars',
        data: top.map(r => r.stargazers_count),
        backgroundColor: CHART_COLORS.slice(0, top.length),
        borderColor: CHART_BORDERS.slice(0, top.length),
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.raw} stars` },
          bodyFont: { family: 'DM Sans', weight: '600' },
          titleFont: { family: 'DM Sans', weight: '700' },
        }
      },
      scales: {
        x: {
          grid: { color: '#F0EBE0' },
          ticks: { font: { family: 'DM Sans', weight: '600' }, color: '#9AA888' }
        },
        y: {
          grid: { display: false },
          ticks: { font: { family: 'DM Sans', weight: '700' }, color: '#5C6B50' }
        }
      },
      animation: { duration: 900 }
    }
  });
}

// ── RENDER SCATTER CHART (Stars vs Forks) ──
function renderScatterChart(repos) {
  const points = repos
    .filter(r => !r.fork && (r.stargazers_count > 0 || r.forks_count > 0))
    .map(r => ({
      x: r.stargazers_count,
      y: r.forks_count,
      name: r.name,
    }));

  if (charts.scatter) charts.scatter.destroy();
  const ctx = document.getElementById('scatter-chart').getContext('2d');
  charts.scatter = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [{
        label: 'Repositories',
        data: points,
        backgroundColor: 'rgba(88,129,87,0.55)',
        borderColor: '#3A5A40',
        borderWidth: 1.5,
        pointRadius: 7,
        pointHoverRadius: 10,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const p = ctx.raw;
              return ` ${p.name} — ⭐ ${p.x} stars · ⑂ ${p.y} forks`;
            }
          },
          bodyFont: { family: 'DM Sans', weight: '600' },
          titleFont: { family: 'DM Sans', weight: '700' },
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: '⭐ Stars',
            font: { family: 'DM Sans', weight: '700', size: 12 },
            color: '#5C6B50'
          },
          grid: { color: '#F0EBE0' },
          ticks: { font: { family: 'DM Sans', weight: '600' }, color: '#9AA888' }
        },
        y: {
          title: {
            display: true,
            text: '⑂ Forks',
            font: { family: 'DM Sans', weight: '700', size: 12 },
            color: '#5C6B50'
          },
          grid: { color: '#F0EBE0' },
          ticks: { font: { family: 'DM Sans', weight: '600' }, color: '#9AA888' }
        }
      },
      animation: { duration: 900 }
    }
  });
}

// ── RENDER REPO GRID ──
function renderRepoGrid() {
  const sorted = [...allRepos].sort((a, b) => {
    if (currentSort === 'stars')   return b.stargazers_count - a.stargazers_count;
    if (currentSort === 'forks')   return b.forks_count - a.forks_count;
    if (currentSort === 'updated') return new Date(b.pushed_at) - new Date(a.pushed_at);
    if (currentSort === 'size')    return b.size - a.size;
    return 0;
  });

  const visible = sorted.slice(0, displayedCount);
  const grid = document.getElementById('repo-grid');

  grid.innerHTML = visible.map(repo => {
    const lang  = repo.language || '';
    const color = LANG_COLORS[lang] || LANG_COLORS.default;
    const desc  = repo.description || 'No description provided.';
    const updated = timeAgo(repo.pushed_at);

    return `
      <div class="repo-card">
        <a href="${repo.html_url}" target="_blank" class="repo-name">
          ${repo.fork ? '⑂ ' : ''}${repo.name}
        </a>
        <p class="repo-desc">${escHtml(desc)}</p>
        <div class="repo-meta">
          ${lang ? `<span class="repo-lang-dot" style="background:${color}"></span>
                    <span class="repo-lang-name">${lang}</span>` : ''}
          <span class="repo-stat">⭐ ${repo.stargazers_count}</span>
          <span class="repo-stat">⑂ ${repo.forks_count}</span>
          <span class="repo-stat">🕐 ${updated}</span>
          ${repo.fork ? '<span class="repo-fork-badge">fork</span>' : ''}
        </div>
      </div>
    `;
  }).join('');

  // Load more button
  if (displayedCount < allRepos.length) {
    loadMoreBtn.textContent = `Load more (${allRepos.length - displayedCount} remaining)`;
    loadMoreBtn.classList.remove('hidden');
  } else {
    loadMoreBtn.classList.add('hidden');
  }
}

// ── RENDER ACTIVITY FEED ──
function renderActivityFeed(events) {
  const feed = document.getElementById('activity-feed');
  if (!events || events.length === 0) {
    feed.innerHTML = '<p style="color:var(--text-muted);font-weight:600;">No recent public activity found.</p>';
    return;
  }

  const eventMap = {
    PushEvent:            { emoji: '📦', label: 'Pushed to' },
    CreateEvent:          { emoji: '🌱', label: 'Created' },
    DeleteEvent:          { emoji: '🗑️', label: 'Deleted branch in' },
    WatchEvent:           { emoji: '⭐', label: 'Starred' },
    ForkEvent:            { emoji: '⑂',  label: 'Forked' },
    IssuesEvent:          { emoji: '🐛', label: 'Opened issue in' },
    PullRequestEvent:     { emoji: '🔀', label: 'Pull request in' },
    IssueCommentEvent:    { emoji: '💬', label: 'Commented in' },
    ReleaseEvent:         { emoji: '🚀', label: 'Released in' },
    PublicEvent:          { emoji: '🌍', label: 'Made public' },
    MemberEvent:          { emoji: '👥', label: 'Member event in' },
    CommitCommentEvent:   { emoji: '📝', label: 'Commented on commit in' },
  };

  feed.innerHTML = events.slice(0, 15).map(ev => {
    const info  = eventMap[ev.type] || { emoji: '⚡', label: ev.type.replace('Event', '') + ' in' };
    const repo  = ev.repo?.name || '';
    const repoUrl = `https://github.com/${repo}`;
    const ago   = timeAgo(ev.created_at);

    let extra = '';
    if (ev.type === 'PushEvent' && ev.payload?.commits?.length) {
      const n = ev.payload.commits.length;
      extra = ` <span style="color:var(--text-muted)">(${n} commit${n > 1 ? 's' : ''})</span>`;
    }
    if (ev.type === 'CreateEvent' && ev.payload?.ref_type) {
      extra = ` <span style="color:var(--text-muted)">(${ev.payload.ref_type})</span>`;
    }

    return `
      <div class="activity-item">
        <span class="activity-emoji">${info.emoji}</span>
        <div>
          <div class="activity-text">
            <strong>${info.label}</strong>
            <a href="${repoUrl}" target="_blank">${repo}</a>${extra}
          </div>
          <div class="activity-time">${ago}</div>
        </div>
      </div>
    `;
  }).join('');
}

// ── HELPERS ──

function setLoading(state) {
  btnText.classList.toggle('hidden', state);
  btnLoader.classList.toggle('hidden', !state);
  searchBtn.disabled = state;
  usernameInput.disabled = state;
}

function showError(msg) {
  errorText.textContent = msg;
  errorMsg.classList.remove('hidden');
}
function hideError() { errorMsg.classList.add('hidden'); }

function destroyCharts() {
  Object.values(charts).forEach(c => { try { c.destroy(); } catch(_) {} });
  charts = {};
}

function animateCount(el, target) {
  if (!el) return;
  const start = performance.now();
  const duration = 900;
  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(eased * target).toLocaleString();
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = target.toLocaleString();
  };
  requestAnimationFrame(step);
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shake(el) {
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = 'shake 0.4s ease';
  setTimeout(() => el.style.animation = '', 450);
}

// Inject shake keyframe dynamically
const style = document.createElement('style');
style.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%,60%  { transform: translateX(-6px); }
    40%,80%  { transform: translateX(6px); }
  }
`;
document.head.appendChild(style);
