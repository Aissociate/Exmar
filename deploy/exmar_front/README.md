# Déploiement de exmar_front sur https://www.aissociate.re/exmar/

Page **non répertoriée** : aucun lien depuis aissociate.re, `noindex` dans le HTML
et en-tête `X-Robots-Tag` via `.htaccess`. Le back-office est servi sous `/exmar/admin`.

## Contenu

| Fichier | Rôle |
|---|---|
| `subpath.patch` | Rend l'app compatible avec un sous-chemin (`BASE_PATH`) : `base` Vite, `basename` des deux routeurs, chemins d'images, lien « Admin », balise `noindex`. Sans `BASE_PATH`, le comportement reste celui d'origine (racine). Basé sur `exmar_front@cd22750`. |
| `htaccess` | Copié en `.htaccess` : réécritures SPA (site + `/admin`), non-indexation, cache. Apache/LiteSpeed. |
| `build.sh` | Clone `exmar_front`, applique le patch, compile pour `/exmar/`, produit `out/exmar/` et `out/exmar.zip`. |
| `upload.sh` | Envoie `out/exmar/` vers `public_html/exmar/` (rsync SSH ou lftp FTP). |

## Procédure

```bash
VITE_SUPABASE_URL=https://<projet>.supabase.co VITE_SUPABASE_ANON_KEY=<clé anon> ./deploy/exmar_front/build.sh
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

## Côté Supabase (à faire une fois)

Dans Authentication → URL Configuration du projet Exmar, ajouter
`https://www.aissociate.re/exmar/admin/**` aux **Redirect URLs** (connexion, réinitialisation de mot de passe).

## Vérification

- https://www.aissociate.re/exmar/ et https://www.aissociate.re/exmar/contact (rechargement direct : pas de 404)
- https://www.aissociate.re/exmar/admin → page de connexion
- `curl -sI https://www.aissociate.re/exmar/ | grep -i x-robots-tag` → `noindex, nofollow, noarchive`
