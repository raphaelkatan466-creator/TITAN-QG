import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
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
  stopPosts: null
};

const LOCAL_KEY = 'titan-qg-local-v2';

function toast(message) {
  const box = $('toast');
  box.textContent = message;
  box.classList.add('visible');
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => box.classList.remove('visible'), 3200);
}

function showAuthMessage(message, isError) {
  const box = $('authMessage');
  box.textContent = message || '';
  box.className = 'form-message' + (isError ? ' error' : ' success');
}

function escapeHTML(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
  });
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
  $('signOutButton').hidden = !isLoggedIn;
  $('connectionStatus').textContent = state.local ? 'Mode local' : (isLoggedIn ? 'Firebase connecté' : 'Firebase prêt');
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
  const today = new Date().toISOString().slice(0, 10);
  const completed = Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests : [];
  $('questList').innerHTML = DAILY_QUESTS.map(function (quest) {
    const key = today + ':' + quest.id;
    const done = completed.includes(key);
    return '<button class="quest-item ' + (done ? 'done' : '') + '" type="button" data-quest="' + quest.id + '"' + (done ? ' disabled' : '') + '>' +
      '<span class="quest-check">' + (done ? '✓' : '+') + '</span>' +
      '<span class="quest-copy"><b>' + escapeHTML(quest.title) + '</b><small>+' + quest.reward + ' XP</small></span>' +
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
  return '<article class="workout-item"><div class="workout-icon">↗</div><div class="workout-copy"><b>' + escapeHTML(workout.title) + '</b><small>' +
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
  $('exerciseList').innerHTML = EXERCISES.map(function (exercise, index) {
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
  $('communityFeed').innerHTML = state.posts.map(function (post) {
    const initial = (post.authorName || 'T').trim().slice(0, 1).toUpperCase();
    return '<article class="post-item"><div class="post-avatar">' + escapeHTML(initial) + '</div><div class="post-body"><div class="post-meta"><b>' +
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
  } catch (error) {
    console.warn('Local save unavailable', error);
  }
}

async function saveProfile() {
  if (state.local) {
    saveLocalState();
    renderStats();
    return;
  }
  if (!state.user || !db) return;
  const payload = {
    displayName: state.profile.displayName,
    avatar: state.profile.avatar,
    theme: state.profile.theme,
    xp: Math.max(0, Math.floor(Number(state.profile.xp) || 0)),
    gems: Math.max(0, Math.floor(Number(state.profile.gems) || 0)),
    streak: Math.max(0, Math.floor(Number(state.profile.streak) || 0)),
    lastActiveDate: state.profile.lastActiveDate || '',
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
  const workoutsQuery = query(collection(db, 'users', state.user.uid, 'workouts'), orderBy('createdAt', 'desc'), limit(30));
  state.stopWorkouts = onSnapshot(workoutsQuery, function (snapshot) {
    state.workouts = snapshot.docs.map(function (item) { return { id: item.id, ...item.data() }; });
    renderWorkouts();
  }, function (error) {
    console.error('Workout listener:', error);
    toast('Impossible de charger le journal. Vérifie les règles Firestore.');
  });

  const postsQuery = query(collection(db, 'communityPosts'), orderBy('createdAt', 'desc'), limit(30));
  state.stopPosts = onSnapshot(postsQuery, function (snapshot) {
    state.posts = snapshot.docs.map(function (item) { return { id: item.id, ...item.data() }; });
    renderPosts();
  }, function (error) {
    console.error('Community listener:', error);
    $('communityFeed').innerHTML = '<p class="muted empty-state">Le salon est indisponible. Vérifie les règles Firestore.</p>';
  });
}

async function enterCloud(user) {
  state.user = user;
  state.local = false;
  const userRef = doc(db, 'users', user.uid);
  const snapshot = await getDoc(userRef);
  if (snapshot.exists()) {
    const stored = snapshot.data();
    state.profile = { ...DEFAULT_PROFILE, ...stored };
    if (!state.profile.displayName) state.profile.displayName = user.displayName || 'Titan';
  } else {
    let migratedName = user.displayName || 'Titan';
    try {
      const legacy = await getDoc(doc(db, 'players', user.uid));
      if (legacy.exists()) migratedName = legacy.data().pseudo || migratedName;
    } catch (error) {
      console.info('No legacy profile to migrate', error);
    }
    state.profile = { ...DEFAULT_PROFILE, displayName: migratedName, completedQuests: [] };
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
    state.profile = { ...DEFAULT_PROFILE, ...(saved.profile || {}), completedQuests: (saved.profile && saved.profile.completedQuests) || [] };
    state.workouts = Array.isArray(saved.workouts) ? saved.workouts : [];
  } catch (error) {
    state.profile = { ...DEFAULT_PROFILE, completedQuests: [] };
    state.workouts = [];
  }
  $('connectionStatus').textContent = 'Mode local';
  setView(true);
  renderApp();
  toast('Espace local ouvert sur cet appareil.');
}

function switchTab(name) {
  document.querySelectorAll('.nav-tab').forEach(function (button) {
    button.classList.toggle('active', button.dataset.tab === name);
  });
  document.querySelectorAll('.tab-panel').forEach(function (panel) {
    panel.hidden = panel.id !== 'panel-' + name;
  });
}

async function handleAuth(event) {
  event.preventDefault();
  if (!firebaseReady || !auth) {
    showAuthMessage('Firebase n’est pas encore configuré. Tu peux utiliser le mode local.', true);
    return;
  }
  const email = $('email').value.trim();
  const password = $('password').value;
  const displayName = $('displayName').value.trim();
  const button = $('authSubmit');
  button.disabled = true;
  try {
    if (state.mode === 'register') {
      if (displayName.length < 2) throw new Error('Choisis un pseudo de 2 caractères minimum.');
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(credential.user);
      await setDoc(doc(db, 'users', credential.user.uid), {
        ...DEFAULT_PROFILE,
        displayName: displayName.slice(0, 24),
        completedQuests: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      showAuthMessage('Compte créé. Un e-mail de vérification vient de t’être envoyé.', false);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
      showAuthMessage('Connexion réussie.', false);
    }
  } catch (error) {
    showAuthMessage(friendlyAuthError(error), true);
  } finally {
    button.disabled = false;
  }
}

function friendlyAuthError(error) {
  const code = error && error.code;
  const messages = {
    'auth/email-already-in-use': 'Cette adresse e-mail possède déjà un compte.',
    'auth/invalid-email': 'Cette adresse e-mail n’est pas valide.',
    'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
    'auth/user-disabled': 'Ce compte est désactivé.',
    'auth/too-many-requests': 'Trop de tentatives. Réessaie plus tard.',
    'auth/popup-closed-by-user': 'La fenêtre Google a été fermée.'
  };
  return messages[code] || error.message || 'Une erreur est survenue. Réessaie.';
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
    setView(false);
    return;
  }
  if (auth) await signOut(auth);
}

async function completeQuest(questId) {
  const quest = DAILY_QUESTS.find(function (item) { return item.id === questId; });
  if (!quest) return;
  const today = new Date().toISOString().slice(0, 10);
  const key = today + ':' + questId;
  const completed = Array.isArray(state.profile.completedQuests) ? state.profile.completedQuests : [];
  if (completed.includes(key)) return;
  state.profile.completedQuests = completed.concat(key).slice(-1000);
  state.profile.xp = (Number(state.profile.xp) || 0) + quest.reward;
  await saveProfile();
  renderStats();
  renderQuests();
  toast('Défi validé : +' + quest.reward + ' XP.');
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
    durationMinutes: durationMinutes,
    note: note.slice(0, 240)
  };
  try {
    if (state.local) {
      state.workouts.unshift({ ...entry, date: new Date().toISOString() });
      saveLocalState();
    } else {
      await addDoc(collection(db, 'users', state.user.uid, 'workouts'), {
        ...entry,
        createdAt: serverTimestamp()
      });
    }
    $('workoutForm').reset();
    $('workoutDuration').value = '20';
    if (state.local) renderWorkouts();
    toast('Séance enregistrée dans ton journal.');
  } catch (error) {
    console.error(error);
    toast('Enregistrement impossible. Vérifie Firestore et ses règles.');
  }
}

async function handlePostSubmit(event) {
  event.preventDefault();
  if (state.local || !state.user) {
    toast('Connecte-toi avec Firebase pour publier dans le salon.');
    return;
  }
  const content = $('postContent').value.trim();
  if (!content || content.length > 400) return;
  try {
    await addDoc(collection(db, 'communityPosts'), {
      authorId: state.user.uid,
      authorName: (state.profile.displayName || 'Titan').slice(0, 24),
      content: content,
      createdAt: serverTimestamp()
    });
    $('postForm').reset();
    $('postCount').textContent = '0 / 400';
    toast('Message publié.');
  } catch (error) {
    console.error(error);
    toast('Publication impossible. Vérifie les règles Firestore.');
  }
}

$('loginTab').addEventListener('click', function () { setAuthMode('login'); });
$('registerTab').addEventListener('click', function () { setAuthMode('register'); });
$('authForm').addEventListener('submit', handleAuth);
$('resetPassword').addEventListener('click', handleResetPassword);
$('googleSignIn').addEventListener('click', handleGoogleSignIn);
$('demoButton').addEventListener('click', enterLocal);
$('signOutButton').addEventListener('click', handleSignOut);
$('workoutForm').addEventListener('submit', handleWorkoutSubmit);
$('postForm').addEventListener('submit', handlePostSubmit);

$('questList').addEventListener('click', function (event) {
  const button = event.target.closest('[data-quest]');
  if (button && !button.disabled) completeQuest(button.dataset.quest);
});

$('postContent').addEventListener('input', function (event) {
  $('postCount').textContent = event.target.value.length + ' / 400';
});

document.querySelectorAll('.nav-tab').forEach(function (button) {
  button.addEventListener('click', function () { switchTab(button.dataset.tab); });
});
document.querySelectorAll('[data-open-tab]').forEach(function (button) {
  button.addEventListener('click', function () { switchTab(button.dataset.openTab); });
});

renderExercises();
setAuthMode('login');
setView(false);
if (firebaseReady && auth) {
  $('connectionStatus').textContent = 'Firebase prêt';
  onAuthStateChanged(auth, function (user) {
    if (user) {
      enterCloud(user).catch(function (error) {
        console.error('Cloud startup failed:', error);
        toast('Connexion réussie, mais le profil n’a pas pu être chargé.');
      });
    } else {
      stopListeners();
      state.user = null;
      state.workouts = [];
      state.posts = [];
      setView(false);
      $('connectionStatus').textContent = 'Firebase prêt';
    }
  });
} else {
  $('connectionStatus').textContent = 'Firebase à configurer';
}

window.addEventListener('beforeunload', stopListeners);