/*
  # Sécurisation du bucket questionnaire-media

  1. Changements
    - Le bucket `questionnaire-media` devient privé (public = false)
    - Suppression de la politique de lecture publique
    - Ajout d'une politique SELECT réservée aux utilisateurs authentifiés
      propriétaires du dossier
    - Format de chemin : {questionnaire-photos|questionnaire-audio}/{dossierId}/{questionId}/{fichier}
      → le 2e segment de dossier est l'id du dossier

  2. Sécurité
    - Les photos et enregistrements audio ne sont plus accessibles
      par URL publique directe
    - L'accès en lecture côté client passe par des URLs signées
      (supabase.storage.createSignedUrl), couvertes par la politique SELECT
*/

UPDATE storage.buckets
SET public = false
WHERE id = 'questionnaire-media';

DROP POLICY IF EXISTS "Public read access for questionnaire media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read questionnaire media" ON storage.objects;

CREATE POLICY "Users can read questionnaire media from own dossiers"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'questionnaire-media'
    AND (storage.foldername(name))[2] IN (
      SELECT dossiers.id::text
      FROM dossiers
      WHERE dossiers.user_id = auth.uid()
    )
  );
