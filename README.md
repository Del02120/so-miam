# So’Miam · Accueil et famille

Pour essayer sur Mac, décompresse le dossier et ouvre index.html dans Chrome. Une connexion Internet est nécessaire. Le compte Mon essentiel reste le même.

## Où modifier l’application ?

- index.html contient les écrans et charge les fichiers dans l’ordre prévu.
- css/style.css définit les couleurs, les tailles et les dispositions Mac et iPhone.
- images/ contient les illustrations séparées.

- js/config.js — Adresse du projet et clé publique Supabase.
- js/supabase.js — Accès aux données et session en mémoire.
- js/accueil.js — Message de bienvenue et date.
- js/connexion.js — Connexion et déconnexion.
- js/reglages.js — Prénom et jour des courses.
- js/famille.js — Profils et présences habituelles.

## GitHub

Utilise un dépôt dédié à So’Miam. Place index.html et les dossiers css, images et js directement à la racine du dépôt, avec README.md. Ne dépose ni l’archive ZIP ni le dossier parent. Conserve les noms en minuscules. Aucun outil de compilation à installer.

Les modifications des profils enregistrés passent par Réglages puis Ma famille. Les valeurs proposées dans famille.js servent uniquement lors de la première création. Les données restent dans Supabase. Ne publie jamais de mot de passe ni de clé secrète dans le dépôt.

Les rubriques courses, menus, invitations, tableau familial et recettes restent des aperçus.
