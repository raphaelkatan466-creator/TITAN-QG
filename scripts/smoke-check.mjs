import { readFile } from 'node:fs/promises';

const [html, main, css, searchConsoleRoot, searchConsolePublic, publicRobots, firebaseConfigText, envExample, firestoreRules, pwaManifestText, serviceWorker, iconGenerator] = await Promise.all([
  readFile('index.html', 'utf8'),
  readFile('src/main.js', 'utf8'),
  readFile('src/styles.css', 'utf8'),
  readFile('googleb4eb5c2ae843f23f.html', 'utf8'),
  readFile('public/googleb4eb5c2ae843f23f.html', 'utf8'),
  readFile('public/robots.txt', 'utf8'),
  readFile('.firebaserc', 'utf8'),
  readFile('.env.example', 'utf8'),
  readFile('firestore.rules', 'utf8'),
  readFile('public/manifest.webmanifest', 'utf8'),
  readFile('public/sw.js', 'utf8'),
  readFile('scripts/generate-icons.mjs', 'utf8')
]);

const failures = [];
let pwaManifest;
try {
  pwaManifest = JSON.parse(pwaManifestText);
} catch {
  failures.push('public/manifest.webmanifest must contain valid JSON.');
}
if (pwaManifest?.name !== 'TITAN QG — Training space' ||
    pwaManifest?.short_name !== 'TITAN QG' ||
    pwaManifest?.start_url !== '/TITAN-QG/' ||
    pwaManifest?.scope !== '/TITAN-QG/' ||
    pwaManifest?.display !== 'standalone') {
  failures.push('PWA manifest must use the TITAN QG name, standalone display and GitHub Pages scope.');
}
for (const size of ['192x192', '512x512']) {
  if (!pwaManifest?.icons?.some((icon) => icon.sizes === size && icon.type === 'image/png')) {
    failures.push('PWA manifest is missing a PNG icon sized ' + size + '.');
  }
}
if (!pwaManifest?.icons?.some((icon) => icon.purpose === 'maskable')) {
  failures.push('PWA manifest must include a maskable launcher icon.');
}
if (!html.includes('rel="manifest"') || !html.includes('apple-touch-icon') ||
    !html.includes('favicon-48.png') || !html.includes('id="installAppButton"')) {
  failures.push('HTML must link the PWA manifest and all platform icon types and expose the install action.');
}
if (!main.includes('function setupPWA') ||
    !main.includes("navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js'") ||
    !main.includes("beforeinstallprompt") ||
    !main.includes('Sur l’écran d’accueil')) {
  failures.push('PWA registration and platform-aware installation instructions are required.');
}
if (!css.includes('.install-app-button')) {
  failures.push('The PWA installation action must have dedicated responsive styles.');
}
if (!serviceWorker.includes("request.mode === 'navigate'") ||
    !serviceWorker.includes("request.destination") ||
    !iconGenerator.includes('favicon-48.png') ||
    !iconGenerator.includes('icon-512-maskable.png')) {
  failures.push('Offline app-shell caching or generated icon sizes are missing.');
}
const expectedFirebaseProject = 'titan-qg-881d8';
let firebaseConfig;
try {
  firebaseConfig = JSON.parse(firebaseConfigText);
} catch {
  failures.push('.firebaserc must contain valid JSON.');
}
if (firebaseConfig?.projects?.default !== expectedFirebaseProject) {
  failures.push('.firebaserc must target the active TITAN QG Firebase project.');
}
if (!envExample.includes('VITE_FIREBASE_PROJECT_ID=' + expectedFirebaseProject)) {
  failures.push('.env.example must document the active Firebase project ID.');
}
if (!firestoreRules.includes('allow update: if owns(uid)') ||
    !firestoreRules.includes('request.resource.data.createdAt == resource.data.createdAt')) {
  failures.push('Workout updates must preserve validated fields and the original creation timestamp.');
}
if (!html.includes('class="button button-google button-wide"') ||
    !html.includes('google-mark') || !html.includes('google-copy')) {
  failures.push('Google sign-in must use the branded, accessible button markup.');
}
if (!css.includes('.button-google:hover') || !css.includes('motion-ready [data-reveal]')) {
  failures.push('Premium Google-button styling and scroll-reveal styles are required.');
}
if (!main.includes('function initScrollReveals') || !main.includes('auth/web-storage-unsupported') ||
    !main.includes('Code technique :')) {
  failures.push('Scroll reveals and actionable Firebase Auth diagnostics are required.');
}
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicateIds.length) failures.push('Duplicate HTML ids: ' + [...new Set(duplicateIds)].join(', '));

const usedIds = [...new Set(Array.from(main.matchAll(/\$\('([^']+)'\)/g), (match) => match[1]))];
const missingIds = usedIds.filter((id) => !ids.includes(id));
if (missingIds.length) failures.push('JavaScript references missing HTML ids: ' + missingIds.join(', '));

const tabNames = Array.from(html.matchAll(/data-tab="([^"]+)"/g), (match) => match[1]);
const panelNames = Array.from(html.matchAll(/\bid="panel-([^"]+)"/g), (match) => match[1]);
const missingPanels = tabNames.filter((name) => !panelNames.includes(name));
if (missingPanels.length) failures.push('Navigation tabs without a panel: ' + missingPanels.join(', '));
if (!html.includes('id="panel-shop"') || !html.includes('id="shopItems"') || !main.includes('purchaseOrApplyTheme') || !html.includes('id="coinsStat"') || !css.includes('.shop-grid')) failures.push('Virtual coin shop and theme purchasing must be wired into the app.');

for (const formId of ['authForm', 'onboardingForm', 'workoutForm', 'postForm', 'profileForm']) {
  if (!html.includes('id="' + formId + '"')) failures.push('Missing form ' + formId + ' in index.html');
  if (!main.includes("$('" + formId + "').addEventListener('submit'")) failures.push('Missing submit handler for ' + formId);
}

for (const buttonId of ['loginTab', 'registerTab', 'resetPassword', 'googleSignIn', 'demoButton', 'signOutButton', 'skipOnboarding', 'editPreferences']) {
  if (!main.includes("$('" + buttonId + "').addEventListener")) failures.push('Missing click handler for ' + buttonId);
}

if (!html.includes('name="description"') || !html.includes('name="robots"')) {
  failures.push('Missing core SEO description or robots metadata');
}
if (!css.includes('@media (prefers-reduced-motion: reduce)')) {
  failures.push('Missing reduced-motion accessibility styles');
}
for (const requiredId of ['confirmPasswordField', 'confirmPassword', 'onboardingModal', 'experienceLevel', 'onboardingMessage', 'profilePreferenceSummary']) {
  if (!ids.includes(requiredId)) failures.push('Missing authentication/onboarding interface element: ' + requiredId);
}
for (const authFeature of ['createUserWithEmailAndPassword', 'signInWithEmailAndPassword', 'signInWithPopup', 'signInWithRedirect', 'getRedirectResult', 'sendEmailVerification']) {
  if (!main.includes(authFeature)) failures.push('Missing Firebase authentication feature: ' + authFeature);
}
for (const onboardingFeature of ['openOnboarding', 'saveOnboarding', 'skipOnboarding', 'trainingInterests', 'equipmentPreferences']) {
  if (!main.includes(onboardingFeature)) failures.push('Missing onboarding flow feature: ' + onboardingFeature);
}
if (!html.includes('/src/main.js')) failures.push('Main JavaScript module is not loaded by index.html');
if (!html.includes('href="/src/styles.css"')) failures.push('Stylesheet must be linked independently from JavaScript');
if (main.includes("import './styles.css'")) failures.push('CSS must not depend on the JavaScript entry module');
if (searchConsoleRoot.trim() !== searchConsolePublic.trim()) {
  failures.push('Google Search Console verification file differs between repository root and public/');
}
if (!publicRobots.includes('User-agent: *') || !publicRobots.includes('Allow: /')) {
  failures.push('public/robots.txt must allow search-engine crawling');
}
if (!publicRobots.includes('https://raphaelkatan466-creator.github.io/TITAN-QG/sitemap.xml')) {
  failures.push('public/robots.txt is missing the absolute sitemap URL');
}

const exerciseData = await readFile('src/data.js', 'utf8');
for (const requiredId of [
  'exerciseSearch', 'exerciseCategoryFilter', 'favoritesOnly', 'selectedExercises',
  'calendarGrid', 'activityChart', 'recentWorkouts', 'profileForm'
]) {
  if (!ids.includes(requiredId)) failures.push('Missing refonte interface element: ' + requiredId);
}
for (const feature of [
  'data-add-exercise', 'data-favorite-exercise', 'renderCalendar',
  'renderActivityChart', 'profileForm'
]) {
  if (!main.includes(feature)) failures.push('Missing refonte interaction: ' + feature);
}
for (const category of ['Haut du corps', 'Dos & posture', 'Bas du corps', 'Centre du corps', 'Mobilité', 'Récupération']) {
  if (!exerciseData.includes(category)) failures.push('Missing exercise category: ' + category);
}
if (!exerciseData.includes('safety:') || !exerciseData.includes('variation:')) {
  failures.push('Exercise cards must include safety and easier-variation guidance');
}

const viteConfig = await readFile('vite.config.js', 'utf8');
if (!viteConfig.includes("base: '/TITAN-QG/'")) {
  failures.push('Vite base path must match the GitHub Pages project URL');
}

if (failures.length) {
  console.error('TITAN QG smoke checks failed:');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}

const formCount = (html.match(/<form\b/g) || []).length;
console.log('TITAN QG smoke checks passed: ' + ids.length + ' HTML ids, ' +
  usedIds.length + ' JavaScript selectors, ' + tabNames.length + ' navigation tabs, ' + formCount + ' forms.');