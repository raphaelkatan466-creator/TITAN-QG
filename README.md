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
- Un projet Firebase, par défaut titan-qg.
- Firebase Authentication, Cloud Firestore et Firebase Hosting si tu souhaites utiliser la synchronisation cloud.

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

La vérification npm run check contrôle la présence des identifiants HTML utilisés par le JavaScript, l'unicité des identifiants, les onglets et le branchement des formulaires. La compilation Vite vérifie ensuite les imports et produit le dossier dist/.

## Firebase

Les paramètres du client sont lus depuis :

- VITE_FIREBASE_API_KEY
- VITE_FIREBASE_AUTH_DOMAIN
- VITE_FIREBASE_PROJECT_ID
- VITE_FIREBASE_APP_ID
- VITE_FIREBASE_MESSAGING_SENDER_ID

La configuration Web Firebase ne remplace jamais les règles de sécurité. Déploie les règles après vérification :

   firebase deploy --only firestore:rules

Pour publier sur Firebase Hosting :

   npm run build
   firebase deploy --only hosting

Le projet par défaut est titan-qg. Vérifie le projet cible avant le déploiement. Aucun compte de service, mot de passe ou clé privée ne doit être ajouté au dépôt.

## Référencement Google

Le site fournit des titres et descriptions en français, les balises Open Graph, des données structurées WebSite, un fichier robots.txt et un sitemap.xml généré lors de la compilation. Le fichier Google Search Console googleb4eb5c2ae843f23f.html est conservé à la racine du dépôt et recopié dans public/ afin d'être inclus dans dist/ après compilation.

Pour générer un sitemap avec l'URL correcte, configure VITE_SITE_URL avec l'adresse publique réelle du site, par exemple dans l'environnement de compilation :

   VITE_SITE_URL=https://ton-vrai-domaine.example npm run build

Ne conserve pas cet exemple : remplace-le par l'adresse exacte déjà validée dans Google Search Console. Le générateur n'inscrit pas d'adresse supposée. Sans VITE_SITE_URL, il autorise l'exploration mais affiche un avertissement et ne fabrique pas de sitemap avec un faux domaine. Le titre, la description et le contenu public descriptif restent présents dans le HTML initial pour être accessibles sans attendre l'exécution de l'application.

Après publication :
1. Ouvre l'outil d'inspection d'URL de Google Search Console.
2. Teste l'URL publique de la page d'accueil.
3. Vérifie que le test en direct indique que l'exploration et l'indexation sont autorisées.
4. Envoie /sitemap.xml dans le rapport Sitemaps.
5. Demande une nouvelle exploration de la page d'accueil.

Un sitemap ou une demande d'indexation aide Google à découvrir la page, mais ne garantit ni une indexation immédiate ni une position particulière. L'accès public et la qualité du contenu restent indispensables.

## Offre gratuite Firebase

La structure évite Cloud Functions et Cloud Storage. Firestore et Hosting proposent des quotas sans frais dans le forfait Spark, sous réserve des limites et conditions Firebase en vigueur. En cas de dépassement d'un quota Spark, le service concerné peut être suspendu jusqu'à la période suivante. N'associe pas de compte de facturation si tu souhaites rester exclusivement sur le gratuit.

## Sécurité et limites

- Les profils et séances sont lisibles uniquement par leur propriétaire.
- Les documents legacy players/{uid} sont accessibles uniquement en lecture à leur propriétaire.
- Les publications sont accessibles aux membres dont l'adresse e-mail est vérifiée.
- Les règles contrôlent l'identité de l'auteur et la taille des messages.
- Les règles empêchent la modification et l'effacement des publications après création.
- Les XP, gemmes et séries restent des données ludiques modifiables par le propriétaire ; elles ne sont pas anti-triche.
- Les profils et séances ne doivent pas contenir d'informations sensibles.
- Pour une ouverture publique plus large, prévoir App Check et une modération communautaire adaptée.

## Intégration continue

Le workflow GitHub Actions exécute la vérification des identifiants HTML et la compilation Vite à chaque push ou pull request vers main. Il valide le build, mais ne publie pas automatiquement le site. L'hébergement et l'URL publique doivent être configurés séparément.