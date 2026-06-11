import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { EMPTY_REPORT_SECTIONS } from '../lib/reportSections';
import type {
  Dossier,
  DossierDocument,
  EstimationData,
  ExpertiseReport,
  QuestionnaireData,
  QuestionnairePhoto,
  ReportSections,
} from '../lib/types';

/** Colonnes de `dossiers` utilisées par le wizard mais absentes du type générique. */
export type WizardDossier = Dossier & {
  client_name?: string | null;
  client_address?: string | null;
  inspection_location?: string | null;
  questionnaire_data?: QuestionnaireData | null;
};

export type PhotoWithUrl = QuestionnairePhoto & { url: string; caption: string };

export interface ReportFormData {
  expert_name: string;
  expert_title: string;
  expert_address: string;
  expert_contact: string;
  visit_date: string;
  visit_location: string;
  navigation_history: string;
}

/**
 * Charge toutes les données nécessaires au wizard de rapport :
 * dossier, rapport (créé au besoin), questionnaire, photos (URLs signées)
 * et documents. Expose les états éditables (sections, prompts, estimation).
 */
export function useReportWizardData(dossierId?: string, reportId?: string) {
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [loading, setLoading] = useState(true);
  const [dossier, setDossier] = useState<WizardDossier | null>(null);
  const [report, setReport] = useState<ExpertiseReport | null>(null);
  const [questionnaireData, setQuestionnaireData] = useState<QuestionnaireData | null>(null);
  const [photosWithUrls, setPhotosWithUrls] = useState<PhotoWithUrl[]>([]);
  const [documents, setDocuments] = useState<DossierDocument[]>([]);

  const [sections, setSections] = useState<ReportSections>(EMPTY_REPORT_SECTIONS);
  const [customPrompts, setCustomPrompts] = useState<ReportSections>(EMPTY_REPORT_SECTIONS);
  const [estimationData, setEstimationData] = useState<EstimationData>({
    method: 'cost_based',
    baseValue: 0,
    depreciation: 0,
    repairCosts: [],
  });
  const [formData, setFormData] = useState<ReportFormData>({
    expert_name: 'Yannick DURAND',
    expert_title: "Expert près de la Cour d'Appel",
    expert_address: '2, impasse de Tromelin, 97419 La Possession',
    expert_contact: '06 92 86 01 10 - exmar.oi.contact@gmail.com',
    visit_date: new Date().toISOString().split('T')[0],
    visit_location: '',
    navigation_history: '',
  });

  const loadData = useCallback(async () => {
    try {
      let dossierData: WizardDossier;
      let reportData: ExpertiseReport;

      if (reportId) {
        const { data, error } = await supabase
          .from('expertise_reports')
          .select('*, dossier:dossiers(*)')
          .eq('id', reportId)
          .eq('expert_id', user?.id)
          .single();

        if (error) throw error;
        reportData = data;
        dossierData = data.dossier;
      } else if (dossierId) {
        const { data, error } = await supabase
          .from('dossiers')
          .select('*')
          .eq('id', dossierId)
          .eq('user_id', user?.id)
          .single();

        if (error) throw error;
        dossierData = data;

        const { data: existingReport, error: reportError } = await supabase
          .from('expertise_reports')
          .select('*')
          .eq('dossier_id', dossierId)
          .maybeSingle();

        if (reportError && reportError.code !== 'PGRST116') throw reportError;

        if (!existingReport) {
          const { data: newReport, error: createError } = await supabase
            .from('expertise_reports')
            .insert({
              dossier_id: dossierId,
              expert_id: user?.id,
              owner_name: dossierData.client_name,
              owner_address: dossierData.client_address,
              requester_name: dossierData.client_name,
              requester_address: dossierData.client_address,
            })
            .select()
            .single();

          if (createError) throw createError;
          reportData = newReport;
        } else {
          reportData = existingReport;
        }
      } else {
        return;
      }

      setDossier(dossierData);
      setReport(reportData);

      const actualDossierId = dossierId || dossierData.id;

      if (dossierData.questionnaire_data) {
        setQuestionnaireData(dossierData.questionnaire_data);
      }

      const { data: photosData } = await supabase
        .from('questionnaire_photos')
        .select('*')
        .eq('dossier_id', actualDossierId);

      if (photosData && photosData.length > 0) {
        const photosWithSignedUrls = await Promise.all(
          (photosData as QuestionnairePhoto[]).map(async (photo, index) => {
            const { data: urlData } = await supabase.storage
              .from('questionnaire-media')
              .createSignedUrl(photo.storage_path, 3600);

            return {
              ...photo,
              url: urlData?.signedUrl || '',
              caption: photo.caption || `Photo ${index + 1}`,
            };
          })
        );
        setPhotosWithUrls(photosWithSignedUrls);
      }

      const { data: documentsData } = await supabase
        .from('documents')
        .select('*')
        .eq('dossier_id', actualDossierId);

      setDocuments(documentsData || []);

      setSections({
        expert_presentation: reportData.expert_presentation_section || '',
        identification: reportData.identification_section || '',
        contexte: reportData.contexte_section || '',
        constatations: reportData.constatations_section || '',
        analyse: reportData.analyse_section || '',
        estimation: reportData.estimation_section || '',
      });

      if (reportData.estimation_data) {
        setEstimationData({
          method: reportData.estimation_data.method || 'cost_based',
          baseValue: reportData.estimation_data.baseValue || 0,
          depreciation: reportData.estimation_data.depreciation || 0,
          repairCosts: reportData.estimation_data.repairCosts || [],
        });
      }

      setFormData(prev => ({
        ...prev,
        visit_location: dossierData.inspection_location || '',
        navigation_history: reportData.navigation_history || '',
      }));
    } catch (error: unknown) {
      showToast(
        error instanceof Error ? error.message : 'Erreur lors du chargement des données',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [dossierId, reportId, user?.id, showToast]);

  useEffect(() => {
    if (user && (dossierId || reportId)) {
      loadData();
    }
  }, [user, dossierId, reportId, loadData]);

  return {
    loading,
    dossier,
    report,
    questionnaireData,
    photosWithUrls,
    documents,
    sections,
    setSections,
    customPrompts,
    setCustomPrompts,
    estimationData,
    setEstimationData,
    formData,
    setFormData,
  };
}
