import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { auth, db, firebaseReady } from './firebase.js';
import { DEFAULT_PROFILE, DAILY_QUESTS, EXERCISES } from './data.js';

const $ = (id) => document.getElementById(id);
const state = {
  mode: 'login',
  user: null,
  local: false,
  profile: { ...DEFAULT_PROFILE, completedQuests: [] },
  workouts: [],
  posts: [],
  stopWorkouts: null,
  stopPosts: null,
  authFlowBusy: false,
  selectedExercises: [],
  exerciseQuery: '',
  exerciseCategory: 'all',
  favoritesOnly: false,
  favorites: new Set(),
  calendarDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
};
const LOCAL_KEY = 'titan-qg-local-v2';

function toast(message) {
  const box = $('toast');
  if (!box) return;
  box.textContent = message;
  box.classList.add('visible');
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => box.classList.remove('visible'), 3200);
}

function showAuthMessage(message, isError = false) {
  const box = $('authMessage');
  box.textContent = message || '';
  box.className = 'form-message' + (isError ? ' error' : ' success');
}

function escapeHTML(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function previousDateKey(key) {
  const date = new Date(key + 'T12:00:00');
  date.setDate(date.getDate() - 1);
  return localDateKey(date);
}

function markDailyActivity() {
  const today = localDateKey();
  const last = state.profile.lastActiveDate || '';
  if (last === today) return false;
  state.profile.streak = last === previousDateKey(today)
    ? Math.max(0, Number(state.profile.streak) || 0) + 1
    : 1;
  state.profile.lastActiveDate = today;
  return true;
}

function configureSEO() {
  const configured = String(import.meta.env.VITE_SITE_URL || '').trim();
  let canonical;
  try {
    canonical = configured
      ? new URL(configured.endsWith('/') ? configured : configured + '/')
      : new URL(window.location.pathname, window.location.origin);
    canonical.search = '';
    canonical.hash = '';
    const link = $('canonicalUrl');
    if (link) link.href = canonical.toString();
    const ogUrl = $('ogUrl');
    if (ogUrl) ogUrl.content = canonical.toString();

    const existing = document.getElementById('structuredWebsiteData');
    if (existing) existing.remove();
    const schema = document.createElement('script');
    schema.id = 'structuredWebsiteData';
    schema.type = 'application/ld+json';
    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'TITAN QG',
      description: 'Application web de journal d’entraînement, de routines adaptables et de progression personnelle.',
      url: canonical.toString(),
      inLanguage: 'fr-FR'
    });
    document.head.appendChild(schema);
  } catch (error) {
    console.warn('SEO metadata could not be configured:', error);
  }
}

function setAuthMode(mode) {
  state.mode = mode;
  const registering = mode === 'register';
  $('loginTab').classList.toggle('active', !registering);
  $('registerTab').classList.toggle('active', registering);
  $('nameField').hidden = !registering;
  $('displayName').required = registering;
  $('confirmPasswordField').hidden = !registering;
  $('confirmPassword').required = registering;
  $('confirmPassword').value = '';
  $('password').minLength = registering ? 8 : 6;
  $('password').placeholder = registering ? '8 caractères minimum' : 'Ton mot de passe';
  $('authHeading').textContent = registering ? 'Rejoins le QG.' : 'Content de te revoir.';
  $('authSubheading').textContent = registering
    ? 'Crée ton espace personnel en quelques instants.'
    : 'Connecte-toi pour retrouver ton espace.';
  $('authSubmit').innerHTML = registering ? 'Créer mon compte <span>→</span>' : 'Se connecter <span>→</span>';
  $('password').autocomplete = registering ? 'new-password' : 'current-password';
  showAuthMessage('', false);
}

function setView(isLoggedIn) {
  $('authView').hidden = isLoggedIn;
  $('appView').hidden = !isLoggedIn;
  $('publicInfo').hidden = isLoggedIn;
  $('signOutButton').hidden = !isLoggedIn;
  $('connectionStatus').textContent = state.local
    ? 'Mode local'
    : (isLoggedIn ? 'Firebase connecté' : (firebaseReady ? 'Firebase disponible' : 'Firebase à configurer'));
}

function renderPreferenceSummary() {
  const experienceLabels = {
    discovery: 'Je découvre les bases',
    basics: 'Je connais quelques mouvements',
    explore: 'Je préfère explorer librement'
  };
  const interestLabels = {
    exercises: 'Exercices',
    journal: 'Journal',
    technique: 'Technique et sécurité',
    activity: 'Statistiques',
    mobility: 'Mobilité et récupération'
  };
  const equipmentLabels = {
    none: 'Sans matériel',
    bands: 'Élastiques',
    dumbbells: 'Haltères',
    machines: 'Machines de salle',
    unsure: 'À découvrir'
  };
  const interests = (state.profile.trainingInterests || []).map((key) => interestLabels[key]).filter(Boolean);
  const equipment = (state.profile.equipmentPreferences || []).map((key) => equipmentLabels[key]).filter(Boolean);
  const parts = [];
  if (experienceLabels[state.profile.experienceLevel]) parts.push(experienceLabels[state.profile.experienceLevel]);
  if (interests.length) parts.push(interests.join(', '));
  if (equipment.length) parts.push(equipment.join(', '));
  $('profilePreferenceSummary').textContent = parts.length ? parts.join(' · ') : 'Pas encore renseignées.';
}


const SHOP_THEMES = [
  { id: 'default', name: 'Signature TITAN', description: 'Le cuivre et le charbon originels du QG.', price: 0, accent: 'Cuivre', swatch: 'linear-gradient(135deg,#171815 0 52%,#c77b4d 52%)' },
  { id: 'midnight', name: 'Midnight Ops', description: 'Un univers graphite, bleu nuit et acier.', price: 650, accent: 'Bleu acier', swatch: 'linear-gradient(135deg,#101722 0 52%,#6d9fc8 52%)' },
  { id: 'arctic', name: 'Arctic Core', description: 'Une ambiance claire, givrée et minimaliste.', price: 850, accent: 'Glacier', swatch: 'linear-gradient(135deg,#e8f0f3 0 52%,#5a9da8 52%)' },
  { id: 'ember', name: 'Ember Protocol', description: 'Un style sombre aux accents rouge braise.', price: 1100, accent: 'Braise', swatch: 'linear-gradient(135deg,#1d1413 0 52%,#d05d45 52%)' }
];
function applyTheme() {
  const owned = Array.isArray(state.profile.ownedThemes) ? state.profile.ownedThemes : ['default'];
  const theme = owned.includes(state.profile.theme) ? state.profile.theme : 'default';
  state.profile.theme = theme;
  document.documentElement.dataset.theme = theme;
}
function renderShop() {
  const host = $('shopItems');
  if (!host) return;
  const owned = Array.isArray(state.profile.ownedThemes) ? state.profile.ownedThemes : ['default'];
  const coins = Math.max(0, Number(state.profile.coins) || 0);
  host.innerHTML = SHOP_THEMES.map((item) => {
    const isOwned = owned.includes(item.id);
    const isActive = state.profile.theme === item.id;
    const action = isActive ? 'Thème actif' : (isOwned ? 'Appliquer ce thème' : 'Débloquer');
    const disabled = isActive || (!isOwned && coins < item.price);
    return '<article class="shop-card ' + (isActive ? 'is-active' : '') + '"><div class="shop-preview theme-preview-' + item.id + '" style="background:' + item.swatch + '"><span>TQG</span><small>' + item.accent.toUpperCase() + '</small></div><div class="shop-card-copy"><div class="shop-card-title"><h4>' + escapeHTML(item.name) + '</h4><span>' + (isOwned ? 'Possédé' : item.price.toLocaleString('fr-FR') + ' ◈') + '</span></div><p>' + escapeHTML(item.description) + '</p><button class="button ' + (isActive ? 'button-outline' : 'button-primary') + ' button-wide" type="button" data-shop-theme="' + item.id + '"' + (disabled ? ' disabled' : '') + '>' + action + '</button></div></article>';
  }).join('');
}
async function purchaseOrApplyTheme(themeId) {
  const item = SHOP_THEMES.find((entry) => entry.id === themeId);
  if (!item) return;
  const owned = Array.isArray(state.profile.ownedThemes) ? state.profile.ownedThemes : ['default'];
  const alreadyOwned = owned.includes(themeId);
  if (!alreadyOwned && (Number(state.profile.coins) || 0) < item.price) {
    toast('Pas encore assez de pièces. Les défis quotidiens en rapporttent 100.');
    return;
  }
  const previous = { ...state.profile, ownedThemes: owned.slice() };
  if (!alreadyOwned) {
    state.profile.coins = Math.max(0, Number(state.profile.coins) || 0) - item.price;
    state.profile.ownedThemes = owned.concat(themeId);
  }
  state.profile.theme = themeId;
  if (await saveProfileWithRollback(previous)) {
    applyTheme();
    renderStats();
    toast(alreadyOwned ? 'Thème appliqué à tout le QG.' : 'Nouveau thème débloqué et appliqué !');
  }
}

function renderStats() {
  const profile = state.profile;
  const xp = Math.max(0, Number(profile.xp) || 0);
  const level = Math.floor(xp / 200) + 1;
  const inLevel = xp % 200;
  $('userName').textContent = profile.displayName || 'Titan';
  $('levelValue').textContent = String(level);
  $('xpBar').style.width = (inLevel / 200 * 100) + '%';
  $('xpText').textContent = inLevel + ' / 200 XP';
  $('xpStat').textContent = String(xp);
  $('gemStat').textContent = String(Math.max(0, Number(profile.gems) || 0));
  if ($('shopCoins')) $('shopCoins').textContent = String(Math.max(0, Number(profile.coins) || 0));
  if ($('shopGems')) $('shopGems').textContent = String(Math.max(0, Number(profile.gems) || 0));
  if ($('shopXp')) $('shopXp').textContent = String(Math.max(0, Number(profile.xp) || 0));
  applyTheme();
  renderShop();
  $('streakStat').textContent = (Number(profile.streak) || 0) + ' j';
  $('workoutCountStat').textContent = String(state.workouts.length);
  $('durationStat').textContent = String(state.workouts.reduce((sum, item) => sum + Math.max(0, Number(item.durationMinutes) || 0), 0)) + ' min';
  $('profileSessions').textContent = String(state.workouts.length);
  $('profileXp').textContent = String(xp);
  $('profileNamePreview').textContent = profile.displayName || 'Titan';
  $('profileAvatarPreview').textContent = profile.avatar || 'T';
  $('profileDisplayName').value = profile.displayName || 'Titan';
  $('profileAvatar').value = profile.avatar || 'T';
  renderPreferenceSummary();
}

function renderQuests() {
  const today = localDateKey();
  const completed = Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests : [];
  $('questList').innerHTML = DAILY_QUESTS.map((quest) => {
    const key = today + ':' + quest.id;
    const done = completed.includes(key);
    return '<button class="quest-item ' + (done ? 'done' : '') + '" type="button" data-quest="' + quest.id + '"' + (done ? ' disabled' : '') + '>' +
      '<span class="quest-check">' + (done ? '✓' : '+') + '</span>' +
      '<span class="quest-copy"><b>' + escapeHTML(quest.title) + '</b><small>+' + quest.reward + ' XP · +3 gemmes · +100 pièces</small></span>' +
      '<span class="quest-arrow">' + (done ? 'Terminé' : 'Valider') + '</span></button>';
  }).join('');
}

function formatDate(value) {
  let date;
  if (value && typeof value.toDate === 'function') date = value.toDate();
  else date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return 'Date inconnue';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function workoutDate(workout) {
  const value = workout.createdAt || workout.date;
  const date = value && typeof value.toDate === 'function' ? value.toDate() : (value ? new Date(value) : null);
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function workoutMarkup(workout) {
  const note = workout.note ? '<p class="workout-note">' + escapeHTML(workout.note) + '</p>' : '';
  return '<article class="workout-item"><div class="workout-icon" aria-hidden="true">▤</div><div class="workout-copy"><b>' + escapeHTML(workout.title) + '</b><small>' +
    escapeHTML(formatDate(workout.createdAt || workout.date)) + ' · ' + escapeHTML(workout.durationMinutes) + ' min</small>' + note +
    '</div></article>';
}

function renderWorkouts() {
  const markup = state.workouts.length
    ? state.workouts.map(workoutMarkup).join('')
    : '<p class="muted empty-state">Aucune entrée pour le moment. Ajoute une première activité pour commencer ton journal.</p>';
  $('recentWorkouts').innerHTML = state.workouts.length ? state.workouts.slice(0,4).map(workoutMarkup).join('') : markup;
  $('workoutHistory').innerHTML = markup;
  $('workoutHistoryCount').textContent = state.workouts.length + (state.workouts.length > 1 ? ' entrées' : ' entrée');
  renderCalendar();
  renderActivityChart();
  $('workoutCountStat').textContent = String(state.workouts.length);
  $('durationStat').textContent = String(state.workouts.reduce((sum, item) => sum + Math.max(0, Number(item.durationMinutes) || 0), 0)) + ' min';
}

function renderSelectedExercises() {
  const host = $('selectedExercises');
  if (!state.selectedExercises.length) {
    host.innerHTML = '<span class="empty-chip">Aucun mouvement sélectionné</span>';
    return;
  }
  host.innerHTML = state.selectedExercises.map((id) => {
    const exercise = EXERCISES.find((item) => item.id === id);
    if (!exercise) return '';
    return '<span class="selected-chip">' + escapeHTML(exercise.name) +
      '<button type="button" data-remove-exercise="' + escapeHTML(id) + '" aria-label="Retirer ' + escapeHTML(exercise.name) + '">×</button></span>';
  }).join('');
}

function renderExercises() {
  const queryText = state.exerciseQuery.trim().toLocaleLowerCase('fr');
  const filtered = EXERCISES.filter((exercise) => {
    const haystack = [exercise.name, exercise.category, exercise.focus, exercise.equipment, exercise.detail].join(' ').toLocaleLowerCase('fr');
    const matchesText = !queryText || haystack.includes(queryText);
    const matchesCategory = state.exerciseCategory === 'all' || exercise.category === state.exerciseCategory;
    const matchesFavorite = !state.favoritesOnly || state.favorites.has(exercise.id);
    return matchesText && matchesCategory && matchesFavorite;
  });
  $('exerciseResultsCount').textContent = filtered.length + (filtered.length > 1 ? ' mouvements' : ' mouvement');
  $('exerciseList').innerHTML = filtered.length ? filtered.map((exercise) => {
    const isFavorite = state.favorites.has(exercise.id);
    const alreadySelected = state.selectedExercises.includes(exercise.id);
    const steps = exercise.steps.map((step) => '<li>' + escapeHTML(step) + '</li>').join('');
    return '<article class="exercise-card">' +
      '<div class="exercise-card-top"><div class="exercise-illustration ' + escapeHTML(exercise.tone) + '" aria-hidden="true">' + escapeHTML(exercise.icon) + '</div>' +
      '<div class="exercise-meta"><span>' + escapeHTML(exercise.category) + '</span><span>' + escapeHTML(exercise.type) + '</span></div></div>' +
      '<h3>' + escapeHTML(exercise.name) + '</h3><p class="exercise-focus">' + escapeHTML(exercise.focus) + '</p>' +
      '<p>' + escapeHTML(exercise.detail) + '</p>' +
      '<div class="exercise-card-actions"><button class="button button-outline" type="button" data-add-exercise="' + escapeHTML(exercise.id) + '">' +
      (alreadySelected ? 'Ajouté ✓' : 'Ajouter au journal +') + '</button>' +
      '<button class="favorite-toggle ' + (isFavorite ? 'active' : '') + '" type="button" data-favorite-exercise="' + escapeHTML(exercise.id) + '" aria-label="' + (isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris') + '" aria-pressed="' + String(isFavorite) + '">' + (isFavorite ? '★' : '☆') + '</button></div>' +
      '<details class="exercise-details"><summary>Voir la fiche et les repères</summary><div class="exercise-detail-content">' +
      '<div><h4>MATÉRIEL</h4><p>' + escapeHTML(exercise.equipment) + '</p></div>' +
      '<div><h4>COMMENT EXPLORER LE MOUVEMENT</h4><ol>' + steps + '</ol></div>' +
      '<div><h4>POINT DE VIGILANCE</h4><p>' + escapeHTML(exercise.avoid) + '</p></div>' +
      '<div><h4>SÉCURITÉ</h4><p>' + escapeHTML(exercise.safety) + '</p></div>' +
      '<div><h4>VARIANTE PLUS SIMPLE</h4><p>' + escapeHTML(exercise.variation) + '</p></div>' +
      '</div></details></article>';
  }).join('') : '<div class="panel empty-state"><b>Aucun mouvement trouvé.</b><p>Essaie un autre mot-clé ou enlève un filtre.</p></div>';
}

function renderActivityChart() {
  const now = new Date();
  const days = [];
  const unique = new Set();
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 12);
    const key = localDateKey(date);
    const count = state.workouts.filter((workout) => {
      const itemDate = workoutDate(workout);
      return itemDate && localDateKey(itemDate) === key;
    }).length;
    if (count) unique.add(key);
    days.push({ key, count, label: new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', '') });
  }
  $('activeDaysStat').textContent = String(unique.size);
  $('activityChart').innerHTML = days.map((day) => {
    const height = day.count ? Math.min(90, 18 + day.count * 24) : 4;
    return '<div class="chart-day"><div class="chart-bar-wrap"><div class="chart-bar" style="height:' + height + '%" title="' + day.count + ' entrée(s)"></div></div><span>' + escapeHTML(day.label) + '</span><small>' + day.count + '</small></div>';
  }).join('');
}

function renderCalendar() {
  const year = state.calendarDate.getFullYear();
  const month = state.calendarDate.getMonth();
  $('calendarMonthLabel').textContent = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(state.calendarDate);
  const firstDay = new Date(year, month, 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const entries = new Set(state.workouts.map((workout) => {
    const date = workoutDate(workout);
    return date ? localDateKey(date) : '';
  }));
  const todayKey = localDateKey();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<span class="calendar-day empty" aria-hidden="true"></span>');
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day, 12);
    const key = localDateKey(date);
    const classes = ['calendar-day'];
    if (key === todayKey) classes.push('today');
    if (entries.has(key)) classes.push('has-entry');
    cells.push('<span class="' + classes.join(' ') + '" title="' + day + (entries.has(key) ? ' · entrée enregistrée' : '') + '">' + day + '</span>');
  }
  $('calendarGrid').innerHTML = cells.join('');
}

function renderPosts() {
  if (state.local) {
    $('communityFeed').innerHTML = '<p class="muted empty-state">Le salon communautaire est disponible après connexion Firebase.</p>';
    return;
  }
  if (!state.posts.length) {
    $('communityFeed').innerHTML = '<p class="muted empty-state">Pas encore de message. Tu peux lancer la conversation.</p>';
    return;
  }
  $('communityFeed').innerHTML = state.posts.map((post) => {
    const initial = (post.authorName || 'T').trim().slice(0, 1).toUpperCase();
    return '<article class="post-item"><div class="post-avatar" aria-hidden="true">' + escapeHTML(initial) + '</div><div class="post-body"><div class="post-meta"><b>' +
      escapeHTML(post.authorName || 'Titan') + '</b><time>' + escapeHTML(formatDate(post.createdAt)) +
      '</time></div><p>' + escapeHTML(post.content) + '</p></div></article>';
  }).join('');
}

function renderApp() {
  renderStats();
  renderQuests();
  renderWorkouts();
  renderSelectedExercises();
  renderExercises();
  renderPosts();
}

function saveLocalState() {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({
      profile: state.profile,
      workouts: state.workouts
    }));
    return true;
  } catch (error) {
    console.warn('Local save unavailable', error);
    toast('Le navigateur ne permet pas de sauvegarder les données locales.');
    return false;
  }
}

async function saveProfile() {
  if (state.local) {
    const saved = saveLocalState();
    renderStats();
    if (!saved) throw new Error('La sauvegarde locale a échoué.');
    return;
  }
  if (!state.user || !db) throw new Error('Aucun compte Firebase actif.');
  const payload = {
    displayName: String(state.profile.displayName || 'Titan').slice(0, 24),
    avatar: String(state.profile.avatar || '⚡').slice(0, 32),
    theme: String(state.profile.theme || 'default').slice(0, 32),
    xp: Math.max(0, Math.floor(Number(state.profile.xp) || 0)),
    gems: Math.max(0, Math.floor(Number(state.profile.gems) || 0)),
    coins: Math.max(0, Math.floor(Number(state.profile.coins) || 0)),
    ownedThemes: Array.isArray(state.profile.ownedThemes) ? [...new Set(state.profile.ownedThemes.filter((item) => ['default', 'midnight', 'arctic', 'ember'].includes(item)))] : ['default'],
    streak: Math.max(0, Math.floor(Number(state.profile.streak) || 0)),
    lastActiveDate: String(state.profile.lastActiveDate || ''),
    completedQuests: Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests.slice(-1000) : [],
    onboardingCompleted: state.profile.onboardingCompleted === true,
    experienceLevel: ['discovery', 'basics', 'explore'].includes(state.profile.experienceLevel) ? state.profile.experienceLevel : '',
    trainingInterests: Array.isArray(state.profile.trainingInterests)
      ? state.profile.trainingInterests.filter((item) => ['exercises', 'journal', 'technique', 'activity', 'mobility'].includes(item)).slice(0, 5)
      : [],
    equipmentPreferences: Array.isArray(state.profile.equipmentPreferences)
      ? state.profile.equipmentPreferences.filter((item) => ['none', 'bands', 'dumbbells', 'machines', 'unsure'].includes(item)).slice(0, 5)
      : [],
    updatedAt: serverTimestamp()
  };
  await setDoc(doc(db, 'users', state.user.uid), payload, { merge: true });
}

function stopListeners() {
  if (state.stopWorkouts) state.stopWorkouts();
  if (state.stopPosts) state.stopPosts();
  state.stopWorkouts = null;
  state.stopPosts = null;
}

function startCloudListeners() {
  stopListeners();
  if (!state.user || !db) return;
  const workoutsQuery = query(collection(db, 'users', state.user.uid, 'workouts'), orderBy('createdAt', 'desc'), limit(30));
  state.stopWorkouts = onSnapshot(workoutsQuery, (snapshot) => {
    state.workouts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    renderWorkouts();
    renderStats();
  }, (error) => {
    console.error('Workout listener:', error);
    toast('Impossible de charger le journal. Vérifie les règles Firestore.');
  });

  const postsQuery = query(collection(db, 'communityPosts'), orderBy('createdAt', 'desc'), limit(30));
  state.stopPosts = onSnapshot(postsQuery, (snapshot) => {
    state.posts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    renderPosts();
  }, (error) => {
    console.error('Community listener:', error);
    $('communityFeed').innerHTML = '<p class="muted empty-state">Le salon est indisponible. Vérifie les règles Firestore.</p>';
  });
}

function cleanLegacyProfile(data, fallbackName) {
  const completed = Array.isArray(data.completedQuests)
    ? data.completedQuests.filter((item) => typeof item === 'string').slice(-1000)
    : [];
  return {
    ...DEFAULT_PROFILE,
    displayName: String(data.pseudo || fallbackName || 'Titan').slice(0, 24),
    avatar: String(data.avatar || '⚡').slice(0, 32),
    theme: String(data.theme || 'default').slice(0, 32),
    xp: Math.max(0, Math.min(1000000, Math.floor(Number(data.xp) || 0))),
    gems: Math.max(0, Math.min(1000000, Math.floor(Number(data.gems) || 0))),
    streak: Math.max(0, Math.min(10000, Math.floor(Number(data.streak) || 0))),
    lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : '',
    completedQuests: completed
  };
}

async function enterCloud(user) {
  state.user = user;
  state.local = false;
  const userRef = doc(db, 'users', user.uid);
  const snapshot = await getDoc(userRef);
  if (snapshot.exists()) {
    state.profile = { ...DEFAULT_PROFILE, ...snapshot.data() };
    if (!state.profile.displayName) state.profile.displayName = user.displayName || 'Titan';
  } else {
    let migratedProfile = { ...DEFAULT_PROFILE, displayName: user.displayName || 'Titan', completedQuests: [] };
    try {
      const legacy = await getDoc(doc(db, 'players', user.uid));
      if (legacy.exists()) migratedProfile = cleanLegacyProfile(legacy.data(), user.displayName || 'Titan');
    } catch (error) {
      console.info('Legacy profile not available for migration:', error);
    }
    state.profile = migratedProfile;
    await setDoc(userRef, { ...state.profile, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
  setView(true);
  renderApp();
  if (!state.profile.onboardingCompleted) openOnboarding();
  startCloudListeners();
}

function enterLocal() {
  stopListeners();
  state.user = null;
  state.local = true;
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
    state.profile = { ...DEFAULT_PROFILE, ...(saved.profile || {}), completedQuests: Array.isArray(saved.profile?.completedQuests) ? saved.profile.completedQuests : [] };
    state.workouts = Array.isArray(saved.workouts) ? saved.workouts : [];
  } catch (error) {
    state.profile = { ...DEFAULT_PROFILE, completedQuests: [] };
    state.workouts = [];
  }
  setView(true);
  renderApp();
  if (!state.profile.onboardingCompleted) openOnboarding();
  toast('Espace invité ouvert sur cet appareil.');
}

function openOnboarding() {
  const interests = Array.isArray(state.profile.trainingInterests) ? state.profile.trainingInterests : [];
  const equipment = Array.isArray(state.profile.equipmentPreferences) ? state.profile.equipmentPreferences : [];
  document.querySelectorAll('input[name="trainingInterest"]').forEach((input) => {
    input.checked = interests.includes(input.value);
  });
  document.querySelectorAll('input[name="equipmentPreference"]').forEach((input) => {
    input.checked = equipment.includes(input.value);
  });
  $('experienceLevel').value = state.profile.experienceLevel || '';
  $('onboardingMessage').textContent = '';
  $('onboardingModal').hidden = false;
  $('experienceLevel').focus();
}

function closeOnboarding() {
  $('onboardingModal').hidden = true;
}

async function saveOnboarding(event) {
  event.preventDefault();
  const interests = [...document.querySelectorAll('input[name="trainingInterest"]:checked')].map((input) => input.value).slice(0, 5);
  const equipment = [...document.querySelectorAll('input[name="equipmentPreference"]:checked')].map((input) => input.value).slice(0, 5);
  const experienceLevel = $('experienceLevel').value;
  if (!experienceLevel) {
    $('onboardingMessage').textContent = 'Choisis la réponse qui te correspond le mieux.';
    $('onboardingMessage').className = 'form-message error';
    return;
  }
  if (!interests.length) {
    $('onboardingMessage').textContent = 'Choisis au moins un sujet que tu aimerais retrouver dans ton QG.';
    $('onboardingMessage').className = 'form-message error';
    return;
  }

  const previous = {
    ...state.profile,
    trainingInterests: [...(state.profile.trainingInterests || [])],
    equipmentPreferences: [...(state.profile.equipmentPreferences || [])]
  };
  state.profile.onboardingCompleted = true;
  state.profile.experienceLevel = experienceLevel;
  state.profile.trainingInterests = interests;
  state.profile.equipmentPreferences = equipment;
  const submitButton = $('onboardingForm').querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    if (state.local) {
      if (!saveLocalState()) throw new Error('La sauvegarde locale est indisponible.');
    } else {
      await saveProfile();
    }
    closeOnboarding();
    renderApp();
    toast('Tes préférences ont été enregistrées.');
  } catch (error) {
    state.profile = previous;
    $('onboardingMessage').textContent = 'Impossible d’enregistrer tes réponses. Vérifie la connexion puis réessaie.';
    $('onboardingMessage').className = 'form-message error';
    console.error('Onboarding save failed:', error);
  } finally {
    submitButton.disabled = false;
  }
}

async function skipOnboarding() {
  const previous = { ...state.profile };
  state.profile.onboardingCompleted = true;
  try {
    if (state.local) {
      if (!saveLocalState()) throw new Error('La sauvegarde locale est indisponible.');
    } else {
      await saveProfile();
    }
    closeOnboarding();
    renderApp();
    toast('Tu pourras renseigner tes préférences depuis ton profil.');
  } catch (error) {
    state.profile = previous;
    $('onboardingMessage').textContent = 'Impossible d’enregistrer ce choix. Réessaie.';
    $('onboardingMessage').className = 'form-message error';
    console.error('Onboarding skip failed:', error);
  }
}

function switchTab(name) {
  document.querySelectorAll('.nav-tab').forEach((button) => {
    const active = button.dataset.tab === name;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.hidden = panel.id !== 'panel-' + name;
  });
}

function isUnverifiedPasswordUser(user) {
  return Boolean(user && user.emailVerified !== true &&
    user.providerData?.some((provider) => provider.providerId === 'password'));
}

function friendlyAuthError(error) {
  const messages = {
    'auth/email-already-in-use': 'Cette adresse e-mail possède déjà un compte.',
    'auth/invalid-email': 'Cette adresse e-mail n’est pas valide.',
    'auth/weak-password': 'Le mot de passe doit contenir au moins 8 caractères.',
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
    'auth/user-disabled': 'Ce compte est désactivé.',
    'auth/too-many-requests': 'Trop de tentatives. Réessaie plus tard.',
    'auth/popup-closed-by-user': 'La fenêtre Google s’est refermée avant la fin de la connexion.',
    'auth/popup-blocked': 'Le navigateur a bloqué la fenêtre Google. Autorise les fenêtres pop-up ou utilise la redirection.',
    'auth/cancelled-popup-request': 'Une autre tentative de connexion Google est déjà en cours. Ferme les fenêtres de connexion ouvertes puis réessaie.',
    'auth/web-storage-unsupported': 'Ce navigateur ne prend pas correctement en charge le stockage de session nécessaire à Google. Essaie un navigateur récent et vérifie que les cookies sont autorisés.',
    'auth/operation-not-supported-in-this-environment': 'Ce navigateur ou cet environnement ne prend pas en charge cette méthode de connexion. Essaie un navigateur récent.',
    'auth/operation-not-allowed': 'Cette méthode de connexion n’est pas activée dans Firebase Authentication.',
    'auth/unauthorized-domain': 'Le domaine du site n’est pas autorisé dans Firebase Authentication. Ajoute raphaelkatan466-creator.github.io aux domaines autorisés.',
    'auth/auth-domain-config-required': 'Le domaine Firebase de l’application est absent. Vérifie VITE_FIREBASE_AUTH_DOMAIN dans les variables GitHub.',
    'auth/invalid-api-key': 'La clé de configuration Firebase est absente ou incorrecte.',
    'auth/invalid-oauth-client-id': 'La configuration du client OAuth Google est invalide. Vérifie le fournisseur Google dans Firebase.',
    'auth/account-exists-with-different-credential': 'Cette adresse est déjà associée à une autre méthode de connexion. Essaie la méthode utilisée lors de la création du compte.',
    'auth/network-request-failed': 'Connexion réseau impossible. Vérifie Internet puis réessaie.',
    'auth/internal-error': 'Google n’a pas pu terminer l’autorisation. Le navigateur est peut-être trop ancien ou la configuration OAuth doit être vérifiée.'
  };
  if (messages[error?.code]) return messages[error.code];
  const code = error?.code || 'code inconnu';
  return 'La connexion a échoué. Code technique : ' + code + '. Essaie avec un navigateur récent ; ce code permettra d’identifier précisément le réglage à corriger.';
}

async function handleAuth(event) {
  event.preventDefault();
  if (!firebaseReady || !auth || !db) {
    showAuthMessage('Firebase n’est pas encore configuré. Tu peux utiliser le mode local.', true);
    return;
  }
  const email = $('email').value.trim();
  const password = $('password').value;
  const displayName = $('displayName').value.trim();
  const button = $('authSubmit');
  button.disabled = true;
  state.authFlowBusy = true;
  try {
    if (state.mode === 'register') {
      if (displayName.length < 2) throw new Error('Choisis un pseudo de 2 caractères minimum.');
      if (password.length < 8) throw new Error('Choisis un mot de passe d’au moins 8 caractères.');
      if (password !== $('confirmPassword').value) throw new Error('Les deux mots de passe ne correspondent pas.');
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: displayName.slice(0, 24) });
      await setDoc(doc(db, 'users', credential.user.uid), {
        ...DEFAULT_PROFILE,
        displayName: displayName.slice(0, 24),
        completedQuests: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await sendEmailVerification(credential.user);
      await signOut(auth);
      showAuthMessage('Compte créé ! Vérifie ton adresse e-mail avec le lien reçu, puis connecte-toi.', false);
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await reload(credential.user);
      const refreshedUser = auth.currentUser || credential.user;
      if (isUnverifiedPasswordUser(refreshedUser)) {
        try { await sendEmailVerification(refreshedUser); } catch (verificationError) {
          console.info('Verification email could not be resent:', verificationError);
        }
        await signOut(auth);
        showAuthMessage('Ton adresse e-mail n’est pas encore vérifiée. Consulte ta boîte de réception, puis réessaie.', true);
        return;
      }
    }
  } catch (error) {
    showAuthMessage(friendlyAuthError(error), true);
  } finally {
    state.authFlowBusy = false;
    button.disabled = false;
    if (auth) handleAuthState(auth.currentUser);
  }
}

async function handleResetPassword() {
  if (!firebaseReady || !auth) {
    showAuthMessage('Configure Firebase pour activer la réinitialisation du mot de passe.', true);
    return;
  }
  const email = $('email').value.trim();
  if (!email) {
    showAuthMessage('Saisis ton adresse e-mail avant de demander un lien de réinitialisation.', true);
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthMessage('Un lien de réinitialisation a été envoyé si le compte existe.', false);
  } catch (error) {
    showAuthMessage(friendlyAuthError(error), true);
  }
}

async function handleGoogleSignIn() {
  if (!firebaseReady || !auth) {
    showAuthMessage('Configure Firebase pour activer la connexion Google. Le mode invité reste disponible.', true);
    return;
  }
  const button = $('googleSignIn');
  if (button.disabled) return;
  const idleMarkup = button.innerHTML;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  button.disabled = true;
  button.classList.add('is-loading');
  button.setAttribute('aria-busy', 'true');
  showAuthMessage('Ouverture de la connexion Google…', false);
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.warn('[TITAN QG] Google popup sign-in failed:', {
      code: error?.code || 'unknown',
      message: error?.message || String(error)
    });
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error?.code)) {
      try {
        showAuthMessage('La fenêtre de connexion n’est pas disponible. Tentative avec la redirection Google…', false);
        await signInWithRedirect(auth, provider);
        return;
      } catch (redirectError) {
        console.warn('[TITAN QG] Google redirect sign-in failed:', {
          code: redirectError?.code || 'unknown',
          message: redirectError?.message || String(redirectError)
        });
        showAuthMessage(friendlyAuthError(redirectError), true);
        return;
      }
    }
    showAuthMessage(friendlyAuthError(error), true);
  } finally {
    button.disabled = false;
    button.classList.remove('is-loading');
    button.removeAttribute('aria-busy');
    button.innerHTML = idleMarkup;
  }
}

async function handleSignOut() {
  stopListeners();
  if (state.local) {
    saveLocalState();
    state.local = false;
    state.workouts = [];
    state.posts = [];
    setView(false);
    return;
  }
  if (auth) await signOut(auth);
}

async function saveProfileWithRollback(previousProfile) {
  try {
    await saveProfile();
    renderStats();
    return true;
  } catch (error) {
    state.profile = previousProfile;
    renderStats();
    toast('Enregistrement impossible. Ta progression précédente a été conservée.');
    console.error(error);
    return false;
  }
}

async function completeQuest(questId) {
  const quest = DAILY_QUESTS.find((item) => item.id === questId);
  if (!quest) return;
  const today = localDateKey();
  const key = today + ':' + questId;
  const completed = Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests : [];
  if (completed.includes(key)) return;
  const previous = { ...state.profile, completedQuests: completed.slice() };
  state.profile.completedQuests = completed.concat(key).slice(-1000);
  state.profile.xp = (Number(state.profile.xp) || 0) + quest.reward;
  state.profile.gems = (Number(state.profile.gems) || 0) + 3;
  state.profile.coins = (Number(state.profile.coins) || 0) + 100;
  markDailyActivity();
  if (await saveProfileWithRollback(previous)) {
    renderQuests();
    toast('Défi validé : +' + quest.reward + ' XP, +3 gemmes et +100 pièces.');
  }
}

async function handleWorkoutSubmit(event) {
  event.preventDefault();
  const title = $('workoutTitle').value.trim();
  const durationMinutes = Number($('workoutDuration').value);
  const personalNote = $('workoutNote').value.trim();
  if (!title || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    toast('Vérifie le titre et la durée de ton entrée.');
    return;
  }
  const selectedNames = state.selectedExercises
    .map((id) => EXERCISES.find((item) => item.id === id)?.name)
    .filter(Boolean);
  const exerciseNote = selectedNames.length ? 'Mouvements : ' + selectedNames.join(', ') : '';
  const storedNote = [personalNote, exerciseNote].filter(Boolean).join(' · ').slice(0, 240);
  const entry = { title: title.slice(0, 60), durationMinutes, note: storedNote };
  try {
    if (state.local) {
      state.workouts.unshift({ ...entry, date: new Date().toISOString() });
      markDailyActivity();
      saveLocalState();
      renderWorkouts();
      renderStats();
    } else {
      if (!state.user) throw new Error('Connecte-toi pour enregistrer ton entrée.');
      await addDoc(collection(db, 'users', state.user.uid, 'workouts'), {
        ...entry,
        createdAt: serverTimestamp()
      });
      const previous = { ...state.profile };
      markDailyActivity();
      const profileSaved = await saveProfileWithRollback(previous);
      if (!profileSaved) {
        $('workoutForm').reset();
        $('workoutDuration').value = '20';
        toast('Entrée enregistrée, mais la série n’a pas pu être mise à jour.');
        return;
      }
    }
    $('workoutForm').reset();
    $('workoutDuration').value = '20';
    state.selectedExercises = [];
    renderSelectedExercises();
    renderExercises();
    toast('Entrée ajoutée à ton journal.');
  } catch (error) {
    console.error(error);
    toast('Enregistrement impossible. Vérifie ta connexion et les règles Firestore.');
  }
}

async function handlePostSubmit(event) {
  event.preventDefault();
  if (state.local || !state.user || !db) {
    toast('Connecte-toi avec Firebase pour publier dans le salon.');
    return;
  }
  const content = $('postContent').value.trim();
  if (!content || content.length > 400) return;
  const submitButton = $('postForm').querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    await addDoc(collection(db, 'communityPosts'), {
      authorId: state.user.uid,
      authorName: (state.profile.displayName || 'Titan').slice(0, 24),
      content,
      createdAt: serverTimestamp()
    });
    $('postForm').reset();
    $('postCount').textContent = '0 / 400';
    toast('Message publié.');
  } catch (error) {
    console.error(error);
    toast('Publication impossible. Vérifie les règles Firestore.');
  } finally {
    submitButton.disabled = false;
  }
}

function handleAuthState(user) {
  if (state.authFlowBusy) return;
  if (!user) {
    stopListeners();
    state.user = null;
    state.workouts = [];
    state.posts = [];
    setView(false);
    return;
  }
  if (isUnverifiedPasswordUser(user)) {
    stopListeners();
    state.user = null;
    setView(false);
    showAuthMessage('Vérifie ton adresse e-mail avant d’ouvrir ton espace. Le lien t’a été envoyé lors de la création du compte.', true);
    signOut(auth).catch((error) => console.warn('Could not sign out unverified account:', error));
    return;
  }
  enterCloud(user).catch((error) => {
    console.error('Cloud startup failed:', error);
    stopListeners();
    state.user = null;
    setView(false);
    showAuthMessage('Connexion réussie, mais le profil n’a pas pu être chargé. Vérifie la configuration Firestore.', true);
  });
}

$('loginTab').addEventListener('click', () => setAuthMode('login'));
$('registerTab').addEventListener('click', () => setAuthMode('register'));
$('authForm').addEventListener('submit', handleAuth);
$('onboardingForm').addEventListener('submit', saveOnboarding);
$('skipOnboarding').addEventListener('click', skipOnboarding);
$('editPreferences').addEventListener('click', openOnboarding);
$('resetPassword').addEventListener('click', handleResetPassword);
$('googleSignIn').addEventListener('click', handleGoogleSignIn);
$('demoButton').addEventListener('click', enterLocal);
$('signOutButton').addEventListener('click', handleSignOut);
$('shopItems').addEventListener('click', (event) => {
  const button = event.target.closest('[data-shop-theme]');
  if (button && !button.disabled) purchaseOrApplyTheme(button.dataset.shopTheme);
});
$('workoutForm').addEventListener('submit', handleWorkoutSubmit);
$('postForm').addEventListener('submit', handlePostSubmit);

$('questList').addEventListener('click', (event) => {
  const button = event.target.closest('[data-quest]');
  if (button && !button.disabled) completeQuest(button.dataset.quest);
});
$('postContent').addEventListener('input', (event) => {
  $('postCount').textContent = event.target.value.length + ' / 400';
});

$('exerciseSearch').addEventListener('input', (event) => {
  state.exerciseQuery = event.target.value || '';
  renderExercises();
});
$('exerciseCategoryFilter').addEventListener('change', (event) => {
  state.exerciseCategory = event.target.value || 'all';
  renderExercises();
});
$('favoritesOnly').addEventListener('click', () => {
  state.favoritesOnly = !state.favoritesOnly;
  $('favoritesOnly').setAttribute('aria-pressed', String(state.favoritesOnly));
  $('favoritesOnly').textContent = state.favoritesOnly ? '★ Favoris affichés' : '☆ Favoris uniquement';
  renderExercises();
});
$('exerciseList').addEventListener('click', (event) => {
  const favoriteButton = event.target.closest('[data-favorite-exercise]');
  if (favoriteButton) {
    const id = favoriteButton.dataset.favoriteExercise;
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    try { localStorage.setItem('titan-qg-favorites-v1', JSON.stringify([...state.favorites])); } catch (error) {
      console.warn('Could not save local favorites:', error);
    }
    renderExercises();
    return;
  }
  const addButton = event.target.closest('[data-add-exercise]');
  if (addButton) {
    const id = addButton.dataset.addExercise;
    if (!state.selectedExercises.includes(id)) {
      state.selectedExercises.push(id);
      renderSelectedExercises();
      renderExercises();
      toast('Mouvement ajouté à ta prochaine entrée.');
    } else {
      toast('Ce mouvement est déjà sélectionné.');
    }
  }
});
$('selectedExercises').addEventListener('click', (event) => {
  const button = event.target.closest('[data-remove-exercise]');
  if (!button) return;
  state.selectedExercises = state.selectedExercises.filter((id) => id !== button.dataset.removeExercise);
  renderSelectedExercises();
  renderExercises();
});
$('clearSelectedExercises').addEventListener('click', () => {
  state.selectedExercises = [];
  renderSelectedExercises();
  renderExercises();
});
$('calendarPrev').addEventListener('click', () => {
  state.calendarDate = new Date(state.calendarDate.getFullYear(), state.calendarDate.getMonth() - 1, 1);
  renderCalendar();
});
$('calendarNext').addEventListener('click', () => {
  state.calendarDate = new Date(state.calendarDate.getFullYear(), state.calendarDate.getMonth() + 1, 1);
  renderCalendar();
});
$('profileForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const displayName = $('profileDisplayName').value.trim();
  const avatar = $('profileAvatar').value;
  if (displayName.length < 2 || displayName.length > 24) {
    toast('Le pseudo doit contenir entre 2 et 24 caractères.');
    return;
  }
  const previous = { ...state.profile };
  state.profile.displayName = displayName;
  state.profile.avatar = avatar;
  try {
    if (!state.local && state.user) await updateProfile(state.user, { displayName });
    const saved = await saveProfileWithRollback(previous);
    if (saved) {
      renderStats();
      toast('Profil mis à jour.');
    }
  } catch (error) {
    state.profile = previous;
    renderStats();
    toast('Impossible de mettre à jour le profil.');
    console.error(error);
  }
});
document.querySelectorAll('.nav-tab').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.tab));
});
document.querySelectorAll('[data-open-tab]').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.openTab));
});

function setupPWA() {
  const installButton = $('installAppButton');
  if (!installButton) return;

  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches ||
    navigator.standalone === true;
  if (isStandalone) {
    installButton.hidden = true;
  }

  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
    toast('TITAN QG est installé sur cet appareil.');
  });

  installButton.addEventListener('click', async () => {
    if (installPrompt) {
      const promptEvent = installPrompt;
      installPrompt = null;
      try {
        await promptEvent.prompt();
        const result = await promptEvent.userChoice;
        if (result?.outcome === 'accepted') {
          installButton.hidden = true;
          toast('Installation de TITAN QG confirmée.');
        } else {
          toast('Tu pourras installer TITAN QG plus tard depuis le navigateur.');
        }
      } catch (error) {
        console.info('[TITAN QG] Install prompt unavailable:', error);
        toast('Ouvre le menu du navigateur et choisis « Installer TITAN QG » si cette option est proposée.');
      }
      return;
    }

    const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isAppleMobile) {
      toast('Dans Safari, appuie sur Partager puis « Sur l’écran d’accueil ».');
    } else {
      toast('Ouvre le menu du navigateur (⋮ ou Partager), puis choisis « Installer TITAN QG » ou « Ajouter à l’écran d’accueil ».');
    }
  });

  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', {
      scope: import.meta.env.BASE_URL
    }).then(() => {
      console.info('[TITAN QG] Offline app shell is ready.');
    }).catch((error) => {
      console.info('[TITAN QG] Service worker registration unavailable:', error);
    });
  }
}

function initScrollReveals() {
  const targets = document.querySelectorAll('[data-reveal]');
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    targets.forEach((element) => element.classList.add('is-visible'));
    return;
  }
  document.documentElement.classList.add('motion-ready');
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
  targets.forEach((element) => observer.observe(element));
}

configureSEO();
setupPWA();
initScrollReveals();
try {
  const savedFavorites = JSON.parse(localStorage.getItem('titan-qg-favorites-v1') || '[]');
  state.favorites = new Set(Array.isArray(savedFavorites) ? savedFavorites.filter((id) => EXERCISES.some((item) => item.id === id)) : []);
} catch (error) {
  state.favorites = new Set();
}
renderExercises();
renderCalendar();
renderActivityChart();
renderSelectedExercises();
setAuthMode('login');
setView(false);
if (firebaseReady && auth) {
  $('connectionStatus').textContent = 'Firebase disponible';
  onAuthStateChanged(auth, handleAuthState);
  getRedirectResult(auth).catch((error) => {
    console.warn('[TITAN QG] Google redirect result failed:', {
      code: error?.code || 'unknown',
      message: error?.message || String(error)
    });
    showAuthMessage(friendlyAuthError(error), true);
  });
} else {
  $('connectionStatus').textContent = 'Firebase non configuré · mode invité disponible';
  showAuthMessage('Tu peux déjà explorer le site comme invité. Pour activer les comptes e-mail et Google, suis le guide Firebase du dépôt GitHub.', false);
}
window.addEventListener('beforeunload', stopListeners);