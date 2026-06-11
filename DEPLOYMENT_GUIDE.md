# Guide de Déploiement en Production

## Configuration des Variables d'Environnement

### 1. Variables Requises

Votre application nécessite les variables d'environnement suivantes:

```
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre-clé-anonyme
```

## Sécurité (configuration obligatoire)

### Secrets des fonctions Edge (Supabase Dashboard → Edge Functions → Secrets)

| Secret | Rôle |
|---|---|
| `OPENROUTER_API_KEY` | Génération de rapports et analyses IA |
| `OPENAI_API_KEY` | Transcription audio (Whisper) |
| `ALLOWED_ORIGINS` | Origines autorisées pour CORS, séparées par des virgules (ex: `https://mon-app.netlify.app`). **À configurer en production** — sans cette variable, les fonctions acceptent toutes les origines. |

### Authentification

- Les fonctions Edge (`extract-vessel-info`, `transcribe-audio`, `analyze-audio`,
  `generate-report-section`) exigent désormais un **JWT utilisateur valide** :
  un utilisateur doit être connecté pour les appeler.
- L'auto-inscription a été retirée de l'application. **Créez les comptes experts
  via le Dashboard Supabase** (Authentication → Users → Add user), avec un mot de
  passe individuel fort par utilisateur.
- La fonction `reset-all-passwords` a été supprimée (faille critique). Si elle est
  encore déployée sur votre projet Supabase, **supprimez-la** :
  `supabase functions delete reset-all-passwords`, puis réinitialisez les mots de
  passe de tous les comptes.

### Storage

- Le bucket `questionnaire-media` est désormais **privé** (migration
  `20260611090000_make_questionnaire_media_private.sql`). L'application utilise
  des URLs signées ; aucune action requise après application des migrations.
- Vérifiez que le bucket `documents` est lui aussi **privé** dans le Dashboard
  (Storage → documents → Public bucket : désactivé).

### 2. Où Trouver Ces Valeurs

1. Connectez-vous à [Supabase Dashboard](https://supabase.com/dashboard)
2. Sélectionnez votre projet
3. Allez dans **Settings** → **API**
4. Copiez:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon/public key** → `VITE_SUPABASE_ANON_KEY`

### 3. Configuration par Plateforme

#### Netlify
1. Site Settings → Build & Deploy → Environment Variables
2. Ajoutez les deux variables
3. Redéployez le site

#### Vercel
1. Project Settings → Environment Variables
2. Ajoutez les deux variables
3. Redéployez le site

#### Autres Plateformes
Consultez la documentation de votre plateforme d'hébergement pour configurer les variables d'environnement.

## Diagnostic des Problèmes Courants

### Erreur lors de la Création de Dossier

Si vous rencontrez une erreur lors de la création de dossier, vérifiez:

#### 1. Variables d'Environnement
- Ouvrez la console du navigateur (F12)
- Vérifiez s'il y a des erreurs mentionnant "Missing Supabase environment variables"
- Si oui, vos variables d'environnement ne sont pas correctement configurées

#### 2. Authentification
- Assurez-vous d'être connecté
- Vérifiez que votre session n'a pas expiré
- Essayez de vous déconnecter puis reconnecter

#### 3. Permissions Supabase
- Vérifiez que les politiques RLS sont correctement configurées
- Les migrations doivent être appliquées

#### 4. Storage (Upload de Documents)
Si l'upload de documents échoue:
- Vérifiez que le bucket "documents" existe dans Supabase Storage
- Vérifiez les politiques de storage
- Vérifiez la taille des fichiers (limite par défaut: 50MB)

### Erreurs Spécifiques et Solutions

#### "Missing Supabase environment variables"
**Cause:** Variables d'environnement non configurées
**Solution:** Ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans votre plateforme de déploiement

#### "Database error" / "RLS policy violation"
**Cause:** Problème de permissions ou politiques RLS
**Solution:**
1. Vérifiez que toutes les migrations sont appliquées
2. Vérifiez que l'utilisateur est authentifié
3. Consultez les logs Supabase dans le Dashboard

#### "Storage upload error"
**Cause:** Problème avec le bucket de storage ou les permissions
**Solution:**
1. Vérifiez que le bucket "documents" existe
2. Vérifiez les politiques de storage
3. Vérifiez la taille du fichier

## Console de Débogage

L'application inclut des logs de débogage détaillés. Pour les voir:

1. Ouvrez la console du navigateur (F12)
2. Onglet Console
3. Observez les messages lors de la création d'un dossier

Les logs vous indiqueront exactement où le problème se produit:
- "Creating dossier for user: ..." → Début de la création
- "Dossier created successfully: ..." → Dossier créé
- "Saving documents to dossier..." → Upload des documents
- "Documents saved successfully" → Documents uploadés

## Vérification de la Configuration

Pour vérifier que votre configuration est correcte:

1. Ouvrez la console du navigateur
2. Tapez: `console.log(import.meta.env)`
3. Vérifiez que `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` sont présents

⚠️ **Note:** En production avec Vite, seules les variables commençant par `VITE_` sont exposées au client.

## Contact Support

Si le problème persiste après avoir vérifié tous ces points:
1. Notez le message d'erreur exact
2. Consultez les logs de la console du navigateur
3. Consultez les logs Supabase dans le Dashboard
4. Contactez le support avec ces informations
