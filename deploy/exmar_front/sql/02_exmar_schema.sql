-- =====================================================================
-- Exmar dans le projet Supabase du CRM Aissociate : schéma séparé `exmar`
-- Prérequis : 01_crm_hardening.sql (comptes Exmar sans accès au CRM).
--
-- Source : migrations du dépôt Aissociate/exmar_front (schéma consolidé
-- 20260630120342 + contact_submissions + site_settings), avec ces écarts :
--   * tout est créé dans le schéma `exmar` (aucun objet dans public) ;
--   * les règles d'accès d'origine sont remplacées : l'accès anonyme total
--     (migration open_all_tables_public_access) n'est PAS repris ;
--   * accès réservé aux comptes Exmar approuvés (exmar.profiles.approved) ;
--   * compartiments de stockage préfixés exmar- ; déclencheur auth propre.
-- =====================================================================

create schema if not exists exmar;
set local search_path to exmar, public, extensions;
-- =====================================================
-- MIGRATION 1: Main schema
-- =====================================================

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text,
  role text DEFAULT 'expert' CHECK (role IN ('expert', 'assistant', 'admin')),
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;





CREATE TABLE IF NOT EXISTS dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  dossier_number text UNIQUE NOT NULL DEFAULT '',
  type text NOT NULL CHECK (type IN ('vessel_incident', 'container_incident', 'vessel_evaluation')),
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'in_progress', 'inspection_complete', 'report_generated', 'validated', 'archived')),
  vessel_name text,
  vessel_type text,
  imo_number text,
  flag text,
  port text,
  owner text,
  insurer text,
  incident_date date,
  inspection_date date,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE dossiers ENABLE ROW LEVEL SECURITY;






CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_type text NOT NULL,
  file_size bigint NOT NULL,
  category text DEFAULT 'other' CHECK (category IN ('certificates', 'previous_reports', 'initial_photos', 'correspondence', 'other')),
  uploaded_at timestamptz DEFAULT now()
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;





CREATE TABLE IF NOT EXISTS questionnaire_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vessel_type text NOT NULL,
  name text NOT NULL,
  sections jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE questionnaire_templates ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS questionnaire_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  template_id uuid REFERENCES questionnaire_templates(id),
  question_id text NOT NULL,
  section_name text NOT NULL,
  question_text text NOT NULL,
  rating integer CHECK (rating IN (1, 2, 3, 4)),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(dossier_id, question_id)
);

ALTER TABLE questionnaire_responses ENABLE ROW LEVEL SECURITY;






CREATE TABLE IF NOT EXISTS photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  response_id uuid REFERENCES questionnaire_responses(id) ON DELETE SET NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint NOT NULL,
  caption text,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE photos ENABLE ROW LEVEL SECURITY;






CREATE TABLE IF NOT EXISTS audio_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  response_id uuid REFERENCES questionnaire_responses(id) ON DELETE SET NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint NOT NULL,
  duration integer DEFAULT 0,
  transcription text,
  transcription_status text DEFAULT 'pending' CHECK (transcription_status IN ('pending', 'processing', 'completed', 'failed')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE audio_comments ENABLE ROW LEVEL SECURITY;






CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  version integer DEFAULT 1,
  content text,
  valuation_low numeric(15,2),
  valuation_mid numeric(15,2),
  valuation_high numeric(15,2),
  valuation_justification text,
  prompt_used text,
  model_used text,
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  pdf_path text,
  generated_at timestamptz DEFAULT now(),
  finalized_at timestamptz
);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;






CREATE OR REPLACE FUNCTION generate_dossier_number()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  year_str TEXT;
  sequence_num INTEGER;
BEGIN
  year_str := TO_CHAR(CURRENT_DATE, 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(dossier_number FROM '[0-9]+$') AS INTEGER)), 0) + 1
  INTO sequence_num FROM dossiers WHERE dossier_number LIKE 'DOS-' || year_str || '-%';
  RETURN 'DOS-' || year_str || '-' || LPAD(sequence_num::TEXT, 4, '0');
END;
$$;

CREATE OR REPLACE FUNCTION set_dossier_number()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.dossier_number IS NULL OR NEW.dossier_number = '' THEN
    NEW.dossier_number := generate_dossier_number();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_set_dossier_number ON dossiers;
CREATE TRIGGER trigger_set_dossier_number
  BEFORE INSERT ON dossiers FOR EACH ROW EXECUTE FUNCTION set_dossier_number();

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  NEW.updated_at = NOW(); RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_update_profiles_updated_at ON profiles;
CREATE TRIGGER trigger_update_profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_update_dossiers_updated_at ON dossiers;
CREATE TRIGGER trigger_update_dossiers_updated_at
  BEFORE UPDATE ON dossiers FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_update_questionnaire_templates_updated_at ON questionnaire_templates;
CREATE TRIGGER trigger_update_questionnaire_templates_updated_at
  BEFORE UPDATE ON questionnaire_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_update_questionnaire_responses_updated_at ON questionnaire_responses;
CREATE TRIGGER trigger_update_questionnaire_responses_updated_at
  BEFORE UPDATE ON questionnaire_responses FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS idx_dossiers_user_id ON dossiers(user_id);

-- =====================================================
-- MIGRATION 2: Activity logs
-- =====================================================

CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  details jsonb DEFAULT '{}',
  ip_address text,
  user_agent text,
  level text DEFAULT 'info' CHECK (level IN ('info', 'warning', 'error', 'success')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;




-- =====================================================
-- MIGRATION 3: Add questionnaire_type to dossiers
-- =====================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'dossiers' AND column_name = 'questionnaire_type') THEN
    ALTER TABLE dossiers ADD COLUMN questionnaire_type text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'dossiers' AND column_name = 'questionnaire_data') THEN
    ALTER TABLE dossiers ADD COLUMN questionnaire_data jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;

-- =====================================================
-- MIGRATION 4: Questionnaire media tables
-- =====================================================

CREATE TABLE IF NOT EXISTS questionnaire_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  question_id text NOT NULL,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  file_size integer NOT NULL,
  mime_type text NOT NULL,
  caption text,
  photo_url text,
  created_at timestamptz DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL
);

CREATE TABLE IF NOT EXISTS questionnaire_audio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  question_id text NOT NULL,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  file_size integer NOT NULL,
  duration integer DEFAULT 0,
  transcription text,
  transcription_status text DEFAULT 'pending',
  ai_analysis text,
  ai_analysis_status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL
);

ALTER TABLE questionnaire_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE questionnaire_audio ENABLE ROW LEVEL SECURITY;











-- =====================================================
-- MIGRATION 6: Expertise reports schema
-- =====================================================

CREATE TABLE IF NOT EXISTS expertise_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  report_number text,
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'in_progress', 'completed')),
  expert_name text DEFAULT 'Yannick DURAND',
  expert_title text DEFAULT 'Expert près de la Cour d''Appel',
  expert_address text,
  expert_contact text,
  owner_name text,
  owner_address text,
  requester_name text,
  requester_address text,
  visit_date date,
  visit_location text,
  mission text DEFAULT 'Evaluer la valeur vénale',
  navigation_history text,
  maintenance_state_content jsonb,
  valuation_method text,
  hull_value numeric(10,2),
  engine_value numeric(10,2),
  navigation_equipment_value numeric(10,2),
  total_value numeric(10,2),
  value_range_min numeric(10,2),
  value_range_max numeric(10,2),
  conclusions text,
  identification_section text,
  contexte_section text,
  constatations_section text,
  analyse_section text,
  estimation_section text,
  estimation_data jsonb DEFAULT '{}'::jsonb,
  expert_presentation_section text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  expert_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE connamespace = 'exmar'::regnamespace AND conname = 'expertise_reports_dossier_id_key') THEN
    ALTER TABLE expertise_reports ADD CONSTRAINT expertise_reports_dossier_id_key UNIQUE (dossier_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS report_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES expertise_reports(id) ON DELETE CASCADE NOT NULL,
  section_type text NOT NULL,
  section_title text NOT NULL,
  content text,
  ai_generated boolean DEFAULT false,
  generation_prompt text,
  order_index integer NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE expertise_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_sections ENABLE ROW LEVEL SECURITY;











-- =====================================================
-- MIGRATION 7: Add extraction columns to documents
-- =====================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'extraction_status') THEN
    ALTER TABLE documents ADD COLUMN extraction_status text DEFAULT 'pending';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'extracted_text') THEN
    ALTER TABLE documents ADD COLUMN extracted_text text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'metadata') THEN
    ALTER TABLE documents ADD COLUMN metadata jsonb DEFAULT '{}';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'storage_path') THEN
    ALTER TABLE documents ADD COLUMN storage_path text;
    UPDATE documents SET storage_path = file_path WHERE file_path IS NOT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'updated_at') THEN
    ALTER TABLE documents ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'uploaded_at')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'exmar' AND table_name = 'documents' AND column_name = 'created_at') THEN
    ALTER TABLE documents RENAME COLUMN uploaded_at TO created_at;
  END IF;
END $$;

-- =====================================================
-- MIGRATION 8: Questionnaire checklist responses
-- =====================================================

CREATE TABLE IF NOT EXISTS questionnaire_checklist_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid REFERENCES dossiers(id) ON DELETE CASCADE NOT NULL,
  item_id integer NOT NULL,
  status text NOT NULL CHECK (status IN ('RAS', 'AS', 'D', 'NA')),
  comment text DEFAULT '',
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(dossier_id, item_id)
);

ALTER TABLE questionnaire_checklist_responses ENABLE ROW LEVEL SECURITY;






-- =====================================================
-- MIGRATION 9: Expert profiles
-- =====================================================

CREATE TABLE IF NOT EXISTS expert_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  full_name text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  registration_number text DEFAULT '',
  qualifications text DEFAULT '',
  signature_url text DEFAULT '',
  language text DEFAULT 'fr' CHECK (language IN ('fr', 'en')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE expert_profiles ENABLE ROW LEVEL SECURITY;





-- =====================================================
-- MIGRATION 11: site_settings
-- =====================================================

CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

INSERT INTO site_settings (key, value)
VALUES ('contact_notification_email', 'contact@exmar-oi.com')
ON CONFLICT (key) DO NOTHING;



CREATE TABLE IF NOT EXISTS contact_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text DEFAULT '',
  company text DEFAULT '',
  subject text NOT NULL,
  message text NOT NULL,
  location text DEFAULT '',
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;










CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;







INSERT INTO site_settings (key, value)
VALUES ('contact_notification_email', 'contact@exmar-oi.com')
ON CONFLICT (key) DO NOTHING;



-- =====================================================================
-- Ajouts propres à l'installation dans le CRM
-- =====================================================================

-- Validation des comptes : un compte Exmar n'a accès aux données qu'une fois approuvé.
alter table exmar.profiles add column if not exists approved boolean not null default false;

-- Toutes les fonctions du schéma travaillent dans exmar, quel que soit l'appelant.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'exmar'::regnamespace loop
    execute format('alter function %s set search_path = exmar, public, extensions', f.sig);
  end loop;
end $$;

create or replace function exmar.is_member()
returns boolean language sql stable security definer set search_path = exmar, public
as $$ select exists (select 1 from exmar.profiles where id = auth.uid() and approved); $$;

create or replace function exmar.is_admin()
returns boolean language sql stable security definer set search_path = exmar, public
as $$ select exists (select 1 from exmar.profiles where id = auth.uid() and approved and role = 'admin'); $$;

-- Profil Exmar créé à l'inscription, uniquement pour les comptes marqués app = exmar.
create or replace function exmar.handle_new_user()
returns trigger language plpgsql security definer set search_path = exmar, public
as $$
begin
  if coalesce(new.raw_app_meta_data->>'app', new.raw_user_meta_data->>'app') = 'exmar' then
    insert into exmar.profiles (id, email, full_name, role, approved)
    values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), 'expert', false)
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists exmar_on_auth_user_created on auth.users;
create trigger exmar_on_auth_user_created
  after insert on auth.users for each row execute function exmar.handle_new_user();

-- Règles d'accès ------------------------------------------------------
do $$
declare t record; p record;
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'exmar'::regnamespace and c.relkind = 'r' loop
    execute format('alter table exmar.%I enable row level security', t.relname);
    for p in select policyname from pg_policies where schemaname = 'exmar' and tablename = t.relname loop
      execute format('drop policy %I on exmar.%I', p.policyname, t.relname);
    end loop;
    if t.relname not in ('profiles', 'contact_submissions', 'site_settings') then
      execute format('create policy exmar_members_all on exmar.%I for all to authenticated using ((select exmar.is_member())) with check ((select exmar.is_member()))', t.relname);
    end if;
  end loop;
end $$;

-- profiles : chacun voit le sien (même en attente) ; les membres voient l'équipe ;
-- chacun modifie le sien sans pouvoir s'approuver ni changer de rôle ; l'admin gère tout.
create policy profiles_select on exmar.profiles for select to authenticated
  using (id = auth.uid() or (select exmar.is_member()));
create policy profiles_update_self on exmar.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid()
              and approved = (select pr.approved from exmar.profiles pr where pr.id = auth.uid())
              and role = (select pr.role from exmar.profiles pr where pr.id = auth.uid()));
create policy profiles_admin_all on exmar.profiles for all to authenticated
  using ((select exmar.is_admin())) with check ((select exmar.is_admin()));

-- Formulaire de contact du site public : dépôt anonyme, lecture par les membres.
create policy contact_insert_public on exmar.contact_submissions for insert to anon, authenticated
  with check (true);
create policy contact_members_manage on exmar.contact_submissions for all to authenticated
  using ((select exmar.is_member())) with check ((select exmar.is_member()));

-- Réglages : membres en lecture, admin en écriture.
create policy site_settings_members_read on exmar.site_settings for select to authenticated
  using ((select exmar.is_member()));
create policy site_settings_admin_write on exmar.site_settings for all to authenticated
  using ((select exmar.is_admin())) with check ((select exmar.is_admin()));

-- Droits SQL (les droits par défaut de Supabase ne couvrent que public) -----
grant usage on schema exmar to anon, authenticated, service_role;
grant all on all tables in schema exmar to authenticated, service_role;
grant insert on exmar.contact_submissions to anon;
grant all on all sequences in schema exmar to authenticated, service_role;
grant execute on all functions in schema exmar to authenticated, service_role;
revoke execute on function exmar.handle_new_user() from public, anon, authenticated;
alter default privileges in schema exmar grant all on tables to authenticated, service_role;
alter default privileges in schema exmar grant all on sequences to authenticated, service_role;

-- Stockage ------------------------------------------------------------
-- Publics comme dans l'application d'origine (elle utilise getPublicUrl) : lecture
-- par URL ; écriture réservée aux membres Exmar.
insert into storage.buckets (id, name, public) values
  ('exmar-documents', 'exmar-documents', true),
  ('exmar-questionnaire-media', 'exmar-questionnaire-media', true)
on conflict (id) do nothing;

create policy exmar_storage_members on storage.objects for all to authenticated
  using (bucket_id in ('exmar-documents', 'exmar-questionnaire-media') and (select exmar.is_member()))
  with check (bucket_id in ('exmar-documents', 'exmar-questionnaire-media') and (select exmar.is_member()));
