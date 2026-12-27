# Déploiement de exmar_front sur https://www.aissociate.re/exmar/

Page **non répertoriée** : aucun lien depuis aissociate.re, `noindex` dans le HTML
et en-tête `X-Robots-Tag` via `.htaccess`. Le back-office est servi sous `/exmar/admin`.

## Contenu

| Fichier | Rôle |
|---|---|
| `exmar.patch` | Correctif de `exmar_front@cd22750` : sous-chemin (`BASE_PATH`, routeurs, images, `noindex`) ; schéma Supabase `exmar` ; stockage `exmar-documents` / `exmar-questionnaire-media` ; fonctions `exmar-*` appelées avec le jeton de l'utilisateur ; connexion par e-mail et mot de passe personnels, ceux du CRM (le mot de passe commun écrit en dur est supprimé) ; garde des pages admin et écran « compte en attente de validation ». |
| `sql/` | `01` durcissement du CRM, `02` schéma `exmar`, `03` correctif des profils, `04` exposition du schéma et accès des administrateurs du CRM. Déjà appliqués au projet du CRM (`vkirutbpxzybucuiyjnb`). |
| `functions/` | Fonctions `exmar-*` déployées dans le projet du CRM ; `_exmar_guard.ts` n'accepte que les comptes Exmar approuvés (sauf `exmar-send-contact-email`, publique). `reset-all-passwords` de l'amont n'est volontairement pas reprise. |
| `htaccess` | Copié en `.htaccess` : réécritures SPA (site + `/admin`), non-indexation, cache. Apache/LiteSpeed. |
| `build.sh` | Clone `exmar_front`, applique le patch, compile pour `/exmar/`, produit `out/exmar/` et `out/exmar.zip`. |
| `upload.sh` | Envoie `out/exmar/` vers `public_html/exmar/` (rsync SSH ou lftp FTP). |

## Procédure

```bash
VITE_SUPABASE_URL=https://vkirutbpxzybucuiyjnb.supabase.co VITE_SUPABASE_ANON_KEY=<clé anon « legacy » du projet CRM> ./deploy/exmar_front/build.sh
```

Puis **au choix** :

- **hPanel → Gestionnaire de fichiers** : dans `public_html/`, téléverser `out/exmar.zip`, puis
  « Extraire ». Vérifier que le fichier caché `.htaccess` est bien présent dans `public_html/exmar/`.
- **SSH** (activer l'accès SSH dans hPanel → Avancé → Accès SSH) :
  ```bash
  HOST=<ip ssh> USER=u<id> PORT=65002 MODE=ssh ./deploy/exmar_front/upload.sh
  ```
  `REMOTE_DIR` vaut par défaut `domains/aissociate.re/public_html/exmar` ; à adapter si
  aissociate.re est le domaine principal (`public_html/exmar`).

## Côté Supabase

Déjà fait par `sql/04` : schéma `exmar` exposé, administrateurs du CRM administrateurs d'Exmar
(connexion avec leurs identifiants du CRM). Pour ajouter un expert : créer son compte dans
Authentication → Users, puis `insert into exmar.profiles (id, email, role, approved) values (...)`.
Secrets des fonctions (`OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `RESEND_API_KEY`…) : communs au projet.

## Vérification

- https://www.aissociate.re/exmar/ et https://www.aissociate.re/exmar/contact (rechargement direct : pas de 404)
- https://www.aissociate.re/exmar/admin → page de connexion
- `curl -sI https://www.aissociate.re/exmar/ | grep -i x-robots-tag` → `noindex, nofollow, noarchive`

## Mise en ligne effective : VPS Hostinger (Docker + Traefik)

aissociate.re est servi par des conteneurs sur le VPS `srv1679958`, derrière Traefik. Exmar y tourne
comme projet Docker Manager `exmar` (`vps/docker-compose.yml`) : un nginx qui télécharge
`dist/exmar.zip` depuis GitHub (URL figée par commit, empreinte SHA-256 vérifiée) et le sert sous
`https://aissociate.re/exmar/` (routeur Traefik prioritaire sur ce seul chemin ; le reste du site est inchangé).

Mise à jour : `./build.sh`, copier `out/exmar.zip` dans `dist/` (`git add -f`), pousser, reporter le
nouveau commit et `sha256sum` dans `ZIP_URL` / `ZIP_SHA256` de `vps/docker-compose.yml`, pousser, puis
redéployer le projet `exmar` (Docker Manager de hPanel, ou API `vps_docker_create` avec l'URL brute du fichier).
