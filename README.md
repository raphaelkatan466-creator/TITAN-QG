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

## Firebase

Les paramètres du client sont lus depuis :

- VITE_FIREBASE_API_KEY
- VITE_FIREBASE_AUTH_DOMAIN
- VITE_FIREBASE_PROJECT_ID
- VITE_FIREBASE_APP_ID
- VITE_FIREBASE_MESSAGING_SENDER_ID

La configuration Web Firebase ne remplace jamais les règles de sécurité. Déploie les règles après vérification :

   firebase deploy --only firestore:rules

Le projet par défaut est titan-qg. Vérifie le projet cible avant le déploiement. Aucun compte de service, mot de passe ou clé privée ne doit être ajouté au dépôt.

## Offre gratuite Firebase

La structure évite Cloud Functions et Cloud Storage. Firestore propose des quotas sans frais dans le forfait Spark, sous réserve des limites et conditions Firebase en vigueur. En cas de dépassement d'un quota Spark, le service concerné peut être suspendu jusqu'à la période suivante. N'associe pas de compte de facturation si tu souhaites rester exclusivement sur le gratuit.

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
