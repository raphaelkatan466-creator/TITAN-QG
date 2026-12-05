# TITAN QG — refonte modulaire

Cette branche contient une refonte Vite + Firebase, avec une interface responsive, une authentification, un journal personnel de séances et un petit salon communautaire.

## Ce qui a changé

- Application découpée en modules JavaScript et feuille de style dédiée.
- Connexion et création de compte par e-mail/mot de passe, vérification d’adresse et réinitialisation.
- Connexion Google en option.
- Profils privés et journal de séances dans Cloud Firestore.
- Salon communautaire en temps réel pour les membres connectés.
- Mode local de démonstration sans compte Firebase.
- Règles Firestore fournies, limites de longueur et séparation des données privées.
- L’ancien fichier reste conservé dans legacy/index-v1.html sur cette branche.

Les points XP et gemmes sont des éléments ludiques calculés par le navigateur. Ils ne sont pas une preuve d’activité réelle et ne doivent pas servir à un classement compétitif ou à une récompense ayant une valeur réelle. Aucun classement public n’est inclus.

## Prérequis

- Node.js 22.12 ou plus récent.
- Un projet Firebase nommé titan-qg, ou adapte le fichier .firebaserc et les variables d’environnement.
- Les services Firebase Authentication, Cloud Firestore et Firebase Hosting.

## Installation locale

1. Copie .env.example vers .env.local.
2. Renseigne les valeurs de configuration de ton application Web Firebase dans .env.local.
3. Dans Firebase Console, active Authentication avec e-mail/mot de passe. Active Google seulement si tu souhaites ce mode de connexion.
4. Crée la base Cloud Firestore.
5. Dans un terminal à la racine du projet, exécute :

   npm install
   npm run dev

Vite affiche une adresse locale à ouvrir dans le navigateur. Pour vérifier la version de production :

   npm run build
   npm run preview

## Configuration Firebase

Dans Firebase Console, ouvre les paramètres du projet, puis tes applications Web. Copie les valeurs de configuration vers .env.local :

- VITE_FIREBASE_API_KEY
- VITE_FIREBASE_AUTH_DOMAIN
- VITE_FIREBASE_PROJECT_ID
- VITE_FIREBASE_APP_ID
- VITE_FIREBASE_MESSAGING_SENDER_ID (facultatif pour cette version)

Ne publie jamais un mot de passe de compte de service, une clé privée ou un fichier de service account dans ce dépôt. La configuration Web Firebase n’est pas une autorisation d’accès : les règles Firestore sont indispensables.

Déploie les règles :

   firebase deploy --only firestore:rules

Pour publier l’application sur Firebase Hosting :

   npm run build
   firebase deploy --only hosting

Le projet Firebase sélectionné par défaut est titan-qg. Vérifie qu’il s’agit bien du bon projet avant tout déploiement.

## Offre gratuite Firebase

La structure évite Cloud Functions et Cloud Storage, qui nécessitent un forfait Blaze dans les conditions Firebase actuelles. Elle n’active ni facturation ni service payant automatiquement.

Firestore et Hosting proposent des quotas sans frais dans le forfait Spark, sous réserve des limites et conditions Firebase en vigueur. En cas de dépassement d’un quota Spark, le service concerné peut être suspendu jusqu’à la période suivante. N’associe pas de compte de facturation si tu souhaites rester exclusivement sur le gratuit.

Consulte la page officielle des tarifs Firebase avant le déploiement et surveille l’usage dans la console. L’offre gratuite n’est pas une garantie de capacité illimitée.

## Sécurité et limites

- Les profils et séances sont lisibles uniquement par leur propriétaire.
- Les messages communautaires sont accessibles aux membres authentifiés.
- Les règles contrôlent l’identité de l’auteur et la taille des messages.
- L’ancien document players/{uid} est uniquement lu pour récupérer un pseudo lors de la première connexion ; le code ne le modifie pas.
- Les règles n’empêchent pas un utilisateur de modifier ses propres points. Les XP restent donc non fiables.
- Les profils et séances ne doivent pas contenir d’informations sensibles.
- Pour une application publique, ajoute App Check et une modération communautaire adaptée avant d’ouvrir largement les inscriptions.

## Déploiement prudent

La refonte est préparée sur la branche refonte-titan-qg-2026. Le fichier index.html d’origine est archivé dans legacy/. Ne fusionne cette branche dans main qu’après test de l’application, configuration Firebase et validation des règles Firestore.