import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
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
import './styles.css';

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
  authFlowBusy: false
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
  $('streakStat').textContent = (Number(profile.streak) || 0) + ' j';
}

function renderQuests() {
  const today = localDateKey();
  const completed = Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests : [];
  $('questList').innerHTML = DAILY_QUESTS.map((quest) => {
    const key = today + ':' + quest.id;
    const done = completed.includes(key);
    return '<button class="quest-item ' + (done ? 'done' : '') + '" type="button" data-quest="' + quest.id + '"' + (done ? ' disabled' : '') + '>' +
      '<span class="quest-check">' + (done ? '✓' : '+') + '</span>' +
      '<span class="quest-copy"><b>' + escapeHTML(quest.title) + '</b><small>+' + quest.reward + ' XP · +3 gemmes</small></span>' +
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

function workoutMarkup(workout) {
  const note = workout.note ? '<p class="workout-note">' + escapeHTML(workout.note) + '</p>' : '';
  return '<article class="workout-item"><div class="workout-icon" aria-hidden="true">↗</div><div class="workout-copy"><b>' + escapeHTML(workout.title) + '</b><small>' +
    escapeHTML(formatDate(workout.createdAt || workout.date)) + ' · ' + escapeHTML(workout.durationMinutes) + ' min</small>' + note +
    '</div></article>';
}

function renderWorkouts() {
  const markup = state.workouts.length
    ? state.workouts.map(workoutMarkup).join('')
    : '<p class="muted empty-state">Aucune séance enregistrée pour le moment.</p>';
  $('recentWorkouts').innerHTML = markup;
  $('workoutHistory').innerHTML = markup;
}

function renderExercises() {
  $('exerciseList').innerHTML = EXERCISES.map((exercise, index) => {
    return '<article class="exercise-item"><span class="exercise-number">0' + (index + 1) + '</span><div class="exercise-copy"><b>' +
      escapeHTML(exercise.name) + '</b><p>' + escapeHTML(exercise.detail) + '</p><small>' +
      escapeHTML(exercise.focus) + ' · ' + escapeHTML(exercise.duration) + '</small></div></article>';
  }).join('');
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
    streak: Math.max(0, Math.floor(Number(state.profile.streak) || 0)),
    lastActiveDate: String(state.profile.lastActiveDate || ''),
    completedQuests: Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests.slice(-1000) : [],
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
  toast('Espace local ouvert sur cet appareil.');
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
    'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
    'auth/user-disabled': 'Ce compte est désactivé.',
    'auth/too-many-requests': 'Trop de tentatives. Réessaie plus tard.',
    'auth/popup-closed-by-user': 'La fenêtre Google a été fermée.',
    'auth/network-request-failed': 'Connexion réseau impossible. Vérifie Internet puis réessaie.'
  };
  return messages[error?.code] || error?.message || 'Une erreur est survenue. Réessaie.';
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
    showAuthMessage('Configure Firebase pour activer la connexion Google.', true);
    return;
  }
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    showAuthMessage(friendlyAuthError(error), true);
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
  markDailyActivity();
  if (await saveProfileWithRollback(previous)) {
    renderQuests();
    toast('Défi validé : +' + quest.reward + ' XP et +3 gemmes.');
  }
}

async function handleWorkoutSubmit(event) {
  event.preventDefault();
  const title = $('workoutTitle').value.trim();
  const durationMinutes = Number($('workoutDuration').value);
  const note = $('workoutNote').value.trim();
  if (!title || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    toast('Vérifie le titre et la durée de ta séance.');
    return;
  }
  const entry = {
    title: title.slice(0, 60),
    durationMinutes,
    note: note.slice(0, 240)
  };
  try {
    if (state.local) {
      state.workouts.unshift({ ...entry, date: new Date().toISOString() });
      markDailyActivity();
      saveLocalState();
      renderWorkouts();
      renderStats();
    } else {
      if (!state.user) throw new Error('Connecte-toi pour enregistrer ta séance.');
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
        toast('Séance enregistrée, mais la série n’a pas pu être mise à jour.');
        return;
      }
    }
    $('workoutForm').reset();
    $('workoutDuration').value = '20';
    toast('Séance enregistrée dans ton journal.');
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
$('resetPassword').addEventListener('click', handleResetPassword);
$('googleSignIn').addEventListener('click', handleGoogleSignIn);
$('demoButton').addEventListener('click', enterLocal);
$('signOutButton').addEventListener('click', handleSignOut);
$('workoutForm').addEventListener('submit', handleWorkoutSubmit);
$('postForm').addEventListener('submit', handlePostSubmit);

$('questList').addEventListener('click', (event) => {
  const button = event.target.closest('[data-quest]');
  if (button && !button.disabled) completeQuest(button.dataset.quest);
});
$('postContent').addEventListener('input', (event) => {
  $('postCount').textContent = event.target.value.length + ' / 400';
});
document.querySelectorAll('.nav-tab').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.tab));
});
document.querySelectorAll('[data-open-tab]').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.openTab));
});

configureSEO();
renderExercises();
setAuthMode('login');
setView(false);
if (firebaseReady && auth) {
  $('connectionStatus').textContent = 'Firebase disponible';
  onAuthStateChanged(auth, handleAuthState);
} else {
  $('connectionStatus').textContent = 'Mode local disponible';
}
window.addEventListener('beforeunload', stopListeners);