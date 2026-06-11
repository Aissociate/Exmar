export type DossierType = 'vessel_incident' | 'container_incident' | 'vessel_evaluation';
export type DossierStatus = 'draft' | 'in_progress' | 'inspection_complete' | 'report_generated' | 'validated' | 'archived';
export type DocumentCategory = 'certificates' | 'previous_reports' | 'initial_photos' | 'correspondence' | 'other';
export type QuestionRating = 1 | 2 | 3 | 4;
export type TranscriptionStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type ReportStatus = 'draft' | 'finalized';
export type UserRole = 'expert' | 'assistant' | 'admin';

export interface Profile {
  id: string;
  email: string;
  full_name?: string;
  role: UserRole;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Dossier {
  id: string;
  user_id: string;
  dossier_number: string;
  type: DossierType;
  status: DossierStatus;
  vessel_name?: string;
  vessel_type?: string;
  imo_number?: string;
  flag?: string;
  port?: string;
  owner?: string;
  insurer?: string;
  incident_date?: string;
  inspection_date?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  dossier_id: string;
  user_id: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  category: DocumentCategory;
  uploaded_at: string;
}

export interface QuestionnaireTemplate {
  id: string;
  vessel_type: string;
  name: string;
  sections: QuestionSection[];
  created_at: string;
  updated_at: string;
}

export interface QuestionSection {
  id: string;
  name: string;
  questions: Question[];
}

export interface Question {
  id: string;
  text: string;
  description?: string;
}

export interface QuestionnaireResponse {
  id: string;
  dossier_id: string;
  template_id?: string;
  question_id: string;
  section_name: string;
  question_text: string;
  rating?: QuestionRating;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Photo {
  id: string;
  dossier_id: string;
  response_id?: string;
  user_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  caption?: string;
  sort_order: number;
  created_at: string;
}

export interface AudioComment {
  id: string;
  dossier_id: string;
  response_id?: string;
  user_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  duration: number;
  transcription?: string;
  transcription_status: TranscriptionStatus;
  created_at: string;
}

export interface Report {
  id: string;
  dossier_id: string;
  user_id: string;
  version: number;
  content?: string;
  valuation_low?: number;
  valuation_mid?: number;
  valuation_high?: number;
  valuation_justification?: string;
  prompt_used?: string;
  model_used?: string;
  status: ReportStatus;
  pdf_path?: string;
  generated_at: string;
  finalized_at?: string;
}

export type ReportSectionName =
  | 'expert_presentation'
  | 'identification'
  | 'contexte'
  | 'constatations'
  | 'analyse'
  | 'estimation';

export type ReportSections = Record<ReportSectionName, string>;

export type EstimationMethod = 'cost_based' | 'market_based' | 'depreciation';

export interface RepairCost {
  item: string;
  quantity: number;
  unitCost: number;
  total: number;
}

export interface EstimationData {
  method: EstimationMethod;
  baseValue: number;
  depreciation: number;
  repairCosts: RepairCost[];
}

export interface ExpertiseReport {
  id: string;
  dossier_id: string;
  expert_id: string;
  status?: string;
  expert_presentation_section?: string | null;
  identification_section?: string | null;
  contexte_section?: string | null;
  constatations_section?: string | null;
  analyse_section?: string | null;
  estimation_section?: string | null;
  estimation_data?: Partial<EstimationData> | null;
  navigation_history?: string | null;
  owner_name?: string | null;
  owner_address?: string | null;
  requester_name?: string | null;
  requester_address?: string | null;
  created_at?: string;
  updated_at?: string;
  dossier?: Dossier;
}

export type QuestionnaireAnswer =
  | string
  | number
  | boolean
  | string[]
  | Record<string, unknown>
  | null;

export type QuestionnaireData = Record<string, QuestionnaireAnswer>;

export interface QuestionnairePhoto {
  id: string;
  dossier_id: string;
  question_id: string;
  storage_path: string;
  file_name: string;
  file_size?: number;
  caption?: string | null;
  user_id?: string;
  created_at: string;
  /** URL signée générée côté client (bucket privé) */
  signed_url?: string;
}

export interface QuestionnaireAudio {
  id: string;
  dossier_id: string;
  question_id: string;
  storage_path: string;
  file_name: string;
  file_size?: number;
  duration: number;
  transcription?: string | null;
  transcription_status: TranscriptionStatus;
  ai_analysis?: string | null;
  ai_analysis_status?: string;
  user_id?: string;
  created_at: string;
  /** URL signée générée côté client (bucket privé) */
  signed_url?: string;
}

export interface ExpertProfile {
  id?: string;
  user_id: string;
  full_name: string;
  title: string;
  address: string;
  phone: string;
  email: string;
  registration_number?: string | null;
  qualifications?: string | null;
  language_preference?: string;
}

/** Ligne de la table `documents` (avec colonnes d'extraction IA) */
export interface DossierDocument {
  id: string;
  dossier_id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  file_type?: string;
  file_size?: number;
  category?: DocumentCategory;
  extracted_text?: string | null;
  metadata?: ({ historical_context?: string | null } & Record<string, unknown>) | null;
  created_at?: string;
}
