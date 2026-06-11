# Application d'Expertise Maritime

Application web professionnelle pour la gestion de rapports d'expertise maritime avec extraction automatique d'informations par IA.

## Fonctionnalités principales

### 1. Authentification sécurisée
- Connexion par email/mot de passe individuel (comptes créés par l'administrateur via le Dashboard Supabase)
- Gestion des profils utilisateurs
- Protection des routes

### 2. Gestion de dossiers
- Création de dossiers d'expertise (sinistre navire, sinistre container, évaluation navire)
- Vue d'ensemble avec tableau de bord statistiques
- Liste et recherche de dossiers

### 3. Extraction automatique par IA ✨ NOUVEAU
- **Upload de documents** (PDF, TXT, DOC, DOCX, JSON)
- **Upload d'images** (JPG, PNG, etc.) avec OCR
- Extraction automatique des informations du navire:
  - Nom du navire
  - Type de navire
  - Numéro IMO
  - Pavillon
  - Port d'attache
  - Armateur
  - Caractéristiques techniques (dimensions, tonnages)
  - Moteur principal
  - Contexte historique

### 4. Auto-remplissage intelligent
- Les champs du formulaire se remplissent automatiquement avec les données extraites
- Fusion intelligente de multiples documents
- Affichage du contexte historique

## Configuration

### Variables d'environnement

Les variables Supabase sont déjà configurées dans le fichier `.env`:

```env
VITE_SUPABASE_URL=votre_url_supabase
VITE_SUPABASE_ANON_KEY=votre_cle_anon_supabase
```

### Configuration de OpenRouter (Obligatoire pour l'extraction IA)

**Important:** La clé OpenRouter doit être configurée dans les **secrets Supabase**, pas dans le fichier `.env` local.

#### Étape 1: Obtenir une clé OpenRouter
1. Créez un compte sur [OpenRouter](https://openrouter.ai/)
2. Allez dans **Keys** dans votre dashboard
3. Cliquez sur **Create Key**
4. Copiez la clé (elle commence par `sk-or-v1-...`)

#### Étape 2: Configurer dans Supabase
1. Ouvrez votre dashboard Supabase
2. Allez dans **Project Settings** > **Edge Functions**
3. Dans la section **Secrets**, ajoutez:
   - **Name:** `OPENROUTER_API_KEY`
   - **Value:** Votre clé OpenRouter (ex: `sk-or-v1-xxx`)
4. Cliquez sur **Add secret**

#### Étape 3: Vérifier la configuration
1. L'Edge Function `extract-vessel-info` est déjà déployée
2. Testez en uploadant un document dans l'application
3. L'extraction automatique devrait maintenant fonctionner

**Note:** Sans cette clé, l'extraction automatique ne fonctionnera pas et vous verrez une erreur "OpenRouter API key not configured".

## Installation

```bash
npm install
npm run dev
```

## Développement

```bash
npm run dev          # Serveur de développement
npm run build        # Build de production
npm run lint         # ESLint
npm run typecheck    # Vérification TypeScript
npm test             # Tests unitaires (Vitest)
npm run test:watch   # Tests en mode watch
```

Une CI GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) exécute
lint, typecheck, tests et build sur chaque push/pull request.

Voir [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) pour la configuration de production
(secrets des fonctions Edge, CORS via `ALLOWED_ORIGINS`, création des comptes).

## Utilisation

### Créer un dossier avec extraction automatique

1. Connectez-vous à l'application
2. Cliquez sur "Nouveau dossier"
3. **Uploadez des documents ou images** du navire:
   - Certificats de navigation
   - Rapports d'inspection précédents
   - Photos de plaques signalétiques
   - Documents techniques
4. L'IA extrait automatiquement les informations
5. Les champs se remplissent automatiquement
6. Vérifiez et complétez les informations
7. Créez le dossier

### Types de documents supportés

**Documents texte:**
- PDF
- TXT
- DOC/DOCX
- JSON

**Images:**
- JPG/JPEG
- PNG
- GIF
- WebP
- Tout format d'image supporté par les navigateurs modernes

L'IA utilise la vision par ordinateur pour lire le texte dans les images (OCR) et extraire les informations du navire.

## Architecture technique

- **Frontend:** React + TypeScript + Vite + TailwindCSS
- **Backend:** Supabase (base de données PostgreSQL, authentification, storage)
- **Edge Functions:** Deno (extraction IA)
- **IA:** OpenRouter avec GPT-4o-mini (texte + vision)
- **Routing:** React Router

## Base de données

La base de données comprend:
- `profiles` - Profils utilisateurs
- `dossiers` - Dossiers d'expertise
- `documents` - Documents uploadés
- `questionnaire_templates` - Templates de questionnaires par type de navire
- `questionnaire_responses` - Réponses aux questionnaires
- `photos` - Photos liées aux questions
- `audio_comments` - Commentaires audio avec transcription
- `reports` - Rapports générés par IA

Toutes les tables sont protégées par Row Level Security (RLS).

## Prochaines fonctionnalités

- [ ] Questionnaire d'inspection dynamique par type de navire
- [ ] Capture de photos avec liaison aux questions
- [ ] Enregistrement audio avec transcription automatique
- [ ] Génération de rapports complets par IA
- [ ] Export PDF des rapports
- [ ] Évaluation et estimation de valeur

## Développé avec

- React 18
- TypeScript
- Vite
- TailwindCSS
- Supabase
- OpenRouter AI
- Lucide React (icônes)
