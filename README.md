## Installer TITAN QG comme une application

Le site est préparé comme une Progressive Web App (PWA). Sur un navigateur compatible, le bouton **Installer** permet d'ajouter TITAN QG à l'écran d'accueil ou au menu des applications, avec son icône et une fenêtre autonome.

- **Android / Chrome** : ouvre le site puis choisis **Installer** (ou le menu du navigateur > Installer l'application).
- **iPhone / iPad** : ouvre le site dans Safari, touche **Partager**, puis **Sur l'écran d'accueil**.
- **Ordinateur** : utilise le bouton **Installer** ou l'option d'installation du navigateur si elle est proposée.

Une partie de l'interface peut être mise en cache pour une ouverture ultérieure hors connexion. Les connexions Google, la synchronisation Firebase et les données cloud nécessitent toujours Internet ; le mode invité conserve ses données localement sur l'appareil.

Les icônes PNG pour Google Search, Android et iOS sont générées depuis le dessin existant de `public/favicon.svg` pendant `npm run build`, afin de garder une identité visuelle identique entre les plateformes.

# TITAN QG

TITAN QG est une application web responsive de journal d'entraînement, d'idées de routines adaptables, de petits objectifs et d'échanges communautaires.

## Fonctionnalités

- Connexion et création de compte par e-mail/mot de passe.
- Vérification de l'adresse e-mail avant l'accès à l'espace cloud.
- Connexion Google en option.
- Réinitialisation de mot de passe.
- Profil personnel et journal de séances privé.
- Salon communautaire en temps réel réservé aux comptes vérifiés.
- Défis quotidiens ludiques et compteur de série calculé selon la date locale.
- Mode local de démonstration sans compte Firebase.
- Migration en lecture seule du pseudo et de quelques statistiques depuis l'ancien document players/{uid}.
- Interface responsive, animations légères et prise en compte de prefers-reduced-motion.

Les XP et gemmes sont des éléments ludiques calculés par le navigateur. Ils ne constituent pas une preuve d'activité réelle et ne doivent pas servir à un classement compétitif ou à une récompense ayant une valeur réelle. Aucun classement public n'est inclus.

## Prérequis

- Node.js 24.12 ou plus récent.
- Un projet Firebase : `titan-qg-881d8` pour l’installation actuelle.
- Firebase Authentication et Cloud Firestore si tu souhaites utiliser la synchronisation cloud.

## Installer et lancer

1. Copie .env.example vers .env.local.
2. Renseigne les valeurs de configuration de ton application Web Firebase.
3. Dans Firebase Console, active Authentication avec e-mail/mot de passe. Active Google uniquement si tu souhaites cette méthode.
4. Crée la base Cloud Firestore.
5. Dans un terminal à la racine :

   npm install
   npm run dev

Vite affiche une adresse locale à ouvrir dans le navigateur.

## Vérifications

   npm run check
   npm run build
   npm run preview

La vérification npm run check contrôle les identifiants HTML, les formulaires, la navigation, la copie Search Console, le fichier robots.txt et le chemin GitHub Pages. La compilation Vite produit le dossier dist/ avec les fichiers statiques publiables.

## Déploiement GitHub Pages

Le site est servi à l'adresse :

   https://raphaelkatan466-creator.github.io/TITAN-QG/

Le fichier vite.config.js définit base: '/TITAN-QG/' pour que les fichiers JavaScript, CSS et favicon soient chargés depuis le bon sous-chemin.

Le workflow .github/workflows/pages.yml construit dist/ et publie le résultat sur GitHub Pages à chaque mise à jour de main. Dans GitHub, ouvre Settings > Pages et sélectionne GitHub Actions comme source de publication. Le workflow de contrôle .github/workflows/ci.yml vérifie séparément le code et la compilation.

## Sitemap et Google Search Console

Le script scripts/generate-seo.mjs génère automatiquement, pendant npm run build :

- dist/sitemap.xml, au format XML attendu par les moteurs de recherche ;
- dist/robots.txt, qui autorise l'exploration et indique l'URL du sitemap ;
- une balise canonical, og:url et les données structurées WebSite dans le HTML compilé.

Le sitemap du site est :

   https://raphaelkatan466-creator.github.io/TITAN-QG/sitemap.xml

Le fichier robots.txt du projet est :

   https://raphaelkatan466-creator.github.io/TITAN-QG/robots.txt

Attention : GitHub Pages héberge ce projet dans un sous-chemin. Le fichier robots.txt standard d'un hôte se trouve à la racine du domaine (https://raphaelkatan466-creator.github.io/robots.txt) et ne peut pas être remplacé depuis ce seul dépôt de projet. Le robots.txt du projet est tout de même généré avec le sitemap ; pour une politique robots au niveau du domaine, il faut un dépôt Pages utilisateur séparé nommé raphaelkatan466-creator.github.io.

Dans Google Search Console, choisis la propriété correspondant à l'URL du site et soumets l'adresse complète du sitemap ci-dessus dans le rapport « Sitemaps ». Il faut soumettre l'URL du fichier XML, pas un HTML. L'envoi du sitemap facilite la découverte, mais ne garantit ni indexation immédiate ni position particulière.

Le fichier Google Search Console googleb4eb5c2ae843f23f.html est conservé à la racine du dépôt et dans public/ afin d'être inclus dans le dossier publié.

## Firebase : activer les comptes et la synchronisation

Le site contient déjà les parcours Firebase suivants :
- création de compte par e-mail et mot de passe, avec vérification de l'adresse e-mail ;
- connexion à un compte existant ;
- connexion / création du compte avec Google ;
- réinitialisation du mot de passe ;
- profil, préférences d'accueil et journal synchronisés avec Cloud Firestore ;
- salon communautaire réservé aux comptes dont l'adresse e-mail est vérifiée.

Tant que les paramètres de l'application Web ne sont pas ajoutés au build GitHub Pages, ces boutons affichent un message expliquant que Firebase n'est pas configuré. Le mode invité reste disponible et conserve les données sur le navigateur utilisé.

### 1. Créer ou vérifier ton projet Firebase

1. Ouvre la [console Firebase](https://console.firebase.google.com/).
2. Crée un projet, ou ouvre le projet existant que tu souhaites utiliser.
3. Dans les paramètres du projet, ajoute une application Web (icône `</>`) nommée `TITAN QG`.
4. Copie les paramètres de l'application Web. Tu auras besoin de `apiKey`, `authDomain`, `projectId`, `appId` et, si fourni, `messagingSenderId`.
5. Vérifie que le `projectId` choisi correspond au projet que tu souhaites utiliser. Le fichier `.firebaserc` de ce dépôt cible le projet `titan-qg-881d8` pour les commandes Firebase CLI. Vérifie que cette cible correspond bien au projet affiché dans la console avant tout déploiement.

### 2. Activer les fournisseurs de connexion

Dans Firebase Console :
1. Ouvre **Authentication** puis **Sign-in method** / **Méthode de connexion**.
2. Active **Email/Password**.
3. Active **Google** et renseigne l'adresse e-mail d'assistance demandée par Firebase.
4. Dans les paramètres d'Authentication, ouvre **Authorized domains** / **Domaines autorisés** et ajoute exactement `raphaelkatan466-creator.github.io` (sans `https://`, sans chemin).
5. Pour développer en local, ajoute aussi `localhost` si Firebase ne l'a pas déjà dans la liste.

Le site utilise une fenêtre Google lorsque le navigateur l'autorise et bascule vers une redirection si les fenêtres pop-up sont bloquées. Pour un compte créé avec e-mail et mot de passe, le lien de vérification reçu par e-mail doit être ouvert avant la connexion.

### 3. Créer la base Firestore

1. Dans Firebase Console, ouvre **Firestore Database**.
2. Crée une base Cloud Firestore.
3. Choisis une région adaptée à tes utilisateurs (par exemple une région européenne) : l'emplacement d'une base est un choix important à faire au moment de sa création.
4. Ouvre l'onglet **Rules** et publie le contenu du fichier `firestore.rules` de ce dépôt.

Les profils, préférences et journaux sont stockés sous `users/{uid}` et `users/{uid}/workouts`. Les règles limitent chaque utilisateur à ses propres documents. Les publications communautaires sont accessibles aux membres vérifiés.

Pour publier les règles depuis un terminal avec Firebase CLI :

```bash
npm install
npm install -g firebase-tools
firebase login
firebase use titan-qg-881d8
firebase deploy --only firestore:rules
```

Si tu utilises un autre identifiant de projet, sélectionne-le avec `firebase use --add` ou remplace la cible `titan-qg-881d8` avant la commande de déploiement. Vérifie toujours le projet affiché par la CLI avant de publier.

### 4. Relier la configuration au site GitHub Pages

Le site publié est compilé par GitHub Actions. Il faut donc renseigner les variables du dépôt pour que la configuration Firebase soit intégrée au prochain build :

1. Ouvre le dépôt GitHub **TITAN-QG**.
2. Va dans **Settings → Secrets and variables → Actions → Variables**.
3. Crée une variable par ligne, avec exactement ces noms et les valeurs copiées dans la configuration de l'application Web Firebase :

| Nom de variable GitHub | Champ Firebase |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |

4. Enregistre les variables.
5. Ouvre l'onglet **Actions**, sélectionne **Build and deploy TITAN QG to GitHub Pages**, puis lance **Run workflow** sur `main` (ou pousse un commit sur `main`).

Ces valeurs de configuration Web sont intégrées au JavaScript livré au navigateur : elles ne sont pas des mots de passe ni des clés d'administration. Leur présence dans le code livré au navigateur est normale. La protection des données repose sur les règles Firestore et la configuration Authentication. **Ne place jamais de clé privée de compte de service, de mot de passe ou de fichier JSON d'administration dans le dépôt, dans les variables VITE_ ou dans le navigateur.**

Pour travailler en local, copie `.env.example` vers `.env.local` et renseigne les mêmes valeurs, puis lance `npm run dev`.

### 5. Vérifier que tout fonctionne

Après le déploiement :
- le statut de connexion ne doit plus indiquer que Firebase n'est pas configuré ;
- crée un compte de test avec e-mail et mot de passe, puis ouvre le lien de vérification reçu ;
- déconnecte-toi et reconnecte-toi avec ce même compte ;
- essaie **Continuer avec Google** ;
- enregistre une entrée dans le journal, recharge la page et vérifie qu'elle est toujours présente ;
- vérifie que tes préférences d'accueil restent associées au compte après une reconnexion.

Si l'écran indique que le domaine n'est pas autorisé, vérifie l'étape 2. Si Firestore refuse une écriture ou une lecture, vérifie que les règles du dépôt ont bien été publiées sur le même projet que celui indiqué par `VITE_FIREBASE_PROJECT_ID`.

## Fonctionnalités gratuites et limites

Le projet privilégie les fonctions Firebase compatibles avec un démarrage sans frais : Firebase Authentication par e-mail / Google et Cloud Firestore dans les quotas du forfait Spark. Au moment de la rédaction, Firebase annonce pour Cloud Firestore Standard un quota sans frais de 1 Gio stocké, 50 000 lectures de documents par jour et 20 000 écritures par jour. Ces plafonds et leurs conditions peuvent évoluer ; au-delà des quotas Spark, le service concerné peut être interrompu jusqu'au cycle suivant. N'ajoute pas de compte de facturation et ne passe pas au forfait Blaze si ton objectif est de rester sans frais.

Les favoris d'exercices restent enregistrés localement dans le navigateur. Le mode invité reste local : ses données ne sont pas automatiquement synchronisées sur le cloud. Les fonctions de connexion, le journal cloud et la communauté nécessitent les étapes Firebase ci-dessus.

## Sécurité et limites

- Les profils et séances sont lisibles uniquement par leur propriétaire.
- Les documents legacy players/{uid} sont accessibles uniquement en lecture à leur propriétaire.
- Les publications sont accessibles aux membres dont l'adresse e-mail est vérifiée.
- Les règles contrôlent l'identité de l'auteur et la taille des messages.
- Les règles empêchent la modification et l'effacement des publications après création.
- Les XP, gemmes et séries restent des données ludiques modifiables par le propriétaire ; elles ne sont pas anti-triche.
- Les profils et séances ne doivent pas contenir d'informations sensibles.
- Pour une ouverture publique plus large, prévoir App Check et une modération communautaire adaptée.

## Refonte visuelle TITAN QG

L'interface adopte une direction artistique « salle premium » : graphite, acier, cuivre et photographie de salle de sport. Les vues principales sont l'aperçu, la bibliothèque de mouvements, le journal avec calendrier, la communauté et le profil.

La bibliothèque pédagogique est fournie dans `src/data.js`. Les fiches décrivent le matériel, les étapes de découverte, les points de vigilance, les repères de sécurité et des variantes simples. Elles ne constituent pas un programme d'entraînement individualisé.

Les favoris sont conservés localement dans le navigateur. Les entrées du journal restent compatibles avec le schéma Firestore existant : titre, durée, note et date. Les mouvements sélectionnés sont consignés dans la note pour ne pas modifier les règles Firestore actuelles.

### Crédit photo

La photo principale de la page d'accueil est « Modern gym with treadmills and exercise equipment » de Palak Pitroda, publiée sur Unsplash et disponible sous la licence Unsplash : https://unsplash.com/photos/modern-gym-with-treadmills-and-exercise-equipment-M60S0E3XuM8
