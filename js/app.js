// ── LOCAL STORAGE HELPERS ──────────────────
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

// ── UTILS ───────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

function todayKey() {
  return new Date().toISOString().split('T')[0];
}

// ── NAV ACTIVE LINK ─────────────────────────
const sections = $$('section[id]');
const navLinks = $$('.nav-link');

const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      navLinks.forEach(l => l.classList.remove('active'));
      const link = $(`a[href="#${e.target.id}"]`);
      if (link) link.classList.add('active');
    }
  });
}, { threshold: 0.4 });

sections.forEach(s => observer.observe(s));

// ── MOBILE NAV ──────────────────────────────
$('.nav-toggle').addEventListener('click', () => {
  const links = $('.nav-links');
  links.style.display = links.style.display === 'flex' ? 'none' : 'flex';
  links.style.flexDirection = 'column';
  links.style.position = 'absolute';
  links.style.top = '64px';
  links.style.left = '0';
  links.style.right = '0';
  links.style.background = 'white';
  links.style.padding = '1rem 2rem';
  links.style.boxShadow = '0 8px 24px rgba(0,0,0,0.1)';
  links.style.zIndex = '999';
});

// ── MOOD TRACKER ────────────────────────────
let selectedMood = null;
let selectedFactors = [];

$$('.mood-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.mood-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedMood = parseInt(btn.dataset.mood);
    $('#moodExtra').classList.remove('hidden');
    $('#moodSaved').classList.add('hidden');
  });
});

$$('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    chip.classList.toggle('active');
    const f = chip.dataset.factor;
    if (selectedFactors.includes(f)) {
      selectedFactors = selectedFactors.filter(x => x !== f);
    } else {
      selectedFactors.push(f);
    }
  });
});

$('#saveMood').addEventListener('click', () => {
  if (!selectedMood) return;
  const key = todayKey();
  const history = store.get('moodHistory') || {};
  history[key] = { mood: selectedMood, factors: selectedFactors };
  store.set('moodHistory', history);

  $('#moodExtra').classList.add('hidden');
  $('#moodSaved').classList.remove('hidden');
  renderMoodChart();
});

// ── MOOD CHART ───────────────────────────────
function getLast7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days;
}

function renderMoodChart() {
  const history = store.get('moodHistory') || {};
  const days = getLast7Days();
  const labels = days.map(d => {
    const date = new Date(d);
    return ['Нед', 'Пон', 'Вто', 'Сре', 'Чет', 'Пет', 'Саб'][date.getDay()];
  });
  const data = days.map(d => history[d] ? history[d].mood : null);

  const ctx = $('#moodChart').getContext('2d');

  if (window._moodChart) window._moodChart.destroy();

  window._moodChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Расположение',
        data,
        borderColor: '#22c55e',
        backgroundColor: 'rgba(34,197,94,0.12)',
        tension: 0.4,
        pointRadius: 6,
        pointBackgroundColor: '#22c55e',
        pointBorderColor: 'white',
        pointBorderWidth: 3,
        fill: true,
        spanGaps: true
      }]
    },
    options: {
      scales: {
        y: {
          min: 1, max: 5,
          ticks: {
            callback: v => ['', '😞', '😔', '😐', '😊', '😄'][v],
            font: { size: 14 }
          },
          grid: { color: '#f1f5f9' }
        },
        x: { grid: { display: false } }
      },
      plugins: { legend: { display: false } },
      responsive: true
    }
  });
}

renderMoodChart();

// ── STRESS QUIZ ─────────────────────────────
let quizAnswers = [];
let currentQ = 0;

function renderQuestion() {
  const q = STRESS_QUESTIONS[currentQ];
  const pct = (currentQ / STRESS_QUESTIONS.length) * 100;
  $('#quizFill').style.width = pct + '%';
  $('#quizCounter').textContent = `${currentQ + 1} / ${STRESS_QUESTIONS.length}`;
  $('#questionText').textContent = q.text;

  const opts = $('#quizOptions');
  opts.innerHTML = '';
  q.opts.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'quiz-opt';
    btn.textContent = opt;
    btn.addEventListener('click', () => {
      // Reverse last question (support = lower is worse)
      const val = (currentQ === 4) ? (3 - i) : i;
      quizAnswers.push(val);
      if (currentQ < STRESS_QUESTIONS.length - 1) {
        currentQ++;
        renderQuestion();
      } else {
        showQuizResult();
      }
    });
    opts.appendChild(btn);
  });
}

function showQuizResult() {
  const total = quizAnswers.reduce((a, b) => a + b, 0);
  const result = STRESS_RESULTS.find(r => total >= r.range[0] && total <= r.range[1])
    || STRESS_RESULTS[STRESS_RESULTS.length - 1];

  $('#quizQuestion').classList.add('hidden');
  $('#quizFill').style.width = '100%';
  $('#quizCounter').textContent = '✓ Завршено';

  const el = $('#quizResult');
  el.classList.remove('hidden');
  el.innerHTML = `
    <div class="result-emoji">${result.emoji}</div>
    <div class="result-title">${result.title}</div>
    <div class="result-desc">${result.desc}</div>
    <ul class="result-tips">
      ${result.tips.map(t => `<li>${t}</li>`).join('')}
    </ul>
    <br/>
    <button class="btn btn-primary" id="retakeQuiz">Повторно пробај 🔄</button>
  `;

  $('#retakeQuiz').addEventListener('click', () => {
    quizAnswers = [];
    currentQ = 0;
    el.classList.add('hidden');
    $('#quizQuestion').classList.remove('hidden');
    renderQuestion();
  });
}

renderQuestion();

// ── HABITS ──────────────────────────────────
const habitsGrid = $('#habitsGrid');
const todayHabits = store.get('habits_' + todayKey()) || [];

HABITS.forEach(habit => {
  const card = document.createElement('div');
  card.className = 'habit-card' + (todayHabits.includes(habit.id) ? ' done' : '');
  card.innerHTML = `
    <span class="habit-check">✅</span>
    <div class="habit-icon">${habit.icon}</div>
    <div class="habit-name">${habit.name}</div>
    <div class="habit-desc">${habit.desc}</div>
  `;
  card.addEventListener('click', () => {
    const saved = store.get('habits_' + todayKey()) || [];
    if (saved.includes(habit.id)) {
      const idx = saved.indexOf(habit.id);
      saved.splice(idx, 1);
      card.classList.remove('done');
    } else {
      saved.push(habit.id);
      card.classList.add('done');
    }
    store.set('habits_' + todayKey(), saved);
    updateRing();
  });
  habitsGrid.appendChild(card);
});

function updateRing() {
  const done = (store.get('habits_' + todayKey()) || []).length;
  const total = HABITS.length;
  const circumference = 264;
  const offset = circumference - (done / total) * circumference;

  $('#ringFg').style.strokeDashoffset = offset;
  $('#ringNum').textContent = done;
  $('#ringTotal').textContent = total;

  const msgs = [
    "Започни со означување на навиките!",
    "Одличен почеток! Продолжи!",
    "Одлично напредуваш! 🌱",
    "На половина пат — браво! 💪",
    "Многу добро! Уште малку!",
    "Неверојатно! Речиси го имаш!",
    "Совршен ден! Си шампион/ка! 🏆"
  ];
  const idx = Math.min(Math.floor((done / total) * (msgs.length - 1)), msgs.length - 1);
  $('#summaryMsg').textContent = msgs[idx];
}

updateRing();

// ── STATS TABS ──────────────────────────────
function renderTab(tab) {
  const data = HBSC_TABS[tab];
  const colors = { mental: '#8b5cf6', physical: '#22c55e', digital: '#f97316', social: '#3b82f6' };
  const color = colors[tab] || '#22c55e';

  $('#tabContent').innerHTML = `
    <div class="stats-cards">
      ${data.map(s => `
        <div class="stat-card" style="border-color:${s.color || color}">
          <div class="stat-num" style="color:${s.color || color}">${s.num}</div>
          <div class="stat-label">${s.label}</div>
          <div class="stat-note">${s.note}</div>
        </div>
      `).join('')}
    </div>
  `;
}

$$('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTab(btn.dataset.tab);
  });
});

renderTab('mental');

// ── CHARTS ──────────────────────────────────
// Stress by age
new Chart($('#stressChart').getContext('2d'), {
  type: 'bar',
  data: {
    labels: ['11 год.', '13 год.', '15 год.'],
    datasets: [
      {
        label: 'Девојки (%)',
        data: [32, 46, 58],
        backgroundColor: 'rgba(236,72,153,0.7)',
        borderRadius: 8
      },
      {
        label: 'Момчиња (%)',
        data: [24, 33, 41],
        backgroundColor: 'rgba(59,130,246,0.7)',
        borderRadius: 8
      }
    ]
  },
  options: {
    responsive: true,
    plugins: { legend: { position: 'bottom' } },
    scales: {
      y: { max: 80, ticks: { callback: v => v + '%' }, grid: { color: '#f1f5f9' } },
      x: { grid: { display: false } }
    }
  }
});

// Physical activity
new Chart($('#activityChart').getContext('2d'), {
  type: 'doughnut',
  data: {
    labels: ['Доволно активни (≥60 мин)', 'Недоволно активни'],
    datasets: [{
      data: [18, 82],
      backgroundColor: ['#22c55e', '#e2e8f0'],
      borderWidth: 0,
      hoverOffset: 8
    }]
  },
  options: {
    cutout: '70%',
    plugins: {
      legend: { position: 'bottom' },
      tooltip: { callbacks: { label: ctx => ctx.label + ': ' + ctx.parsed + '%' } }
    }
  }
});

// ── FACTS ───────────────────────────────────
$('#factsCarousel').innerHTML = FACTS.map(f => `
  <div class="fact-card">
    <div class="fact-emoji">${f.emoji}</div>
    <h4>${f.title}</h4>
    <p>${f.text}</p>
    <div class="fact-src">📖 ${f.src}</div>
  </div>
`).join('');

// ── TIPS ─────────────────────────────────────
$('#tipsGrid').innerHTML = TIPS.map(t => `
  <div class="tip-item">
    <div class="tip-icon">${t.icon}</div>
    <div class="tip-body">
      <h5>${t.title}</h5>
      <p>${t.desc}</p>
    </div>
  </div>
`).join('');

// ── INIT MSG ─────────────────────────────────
console.log('💚 ОК Сум — HBSC Wellness Platform loaded!');
