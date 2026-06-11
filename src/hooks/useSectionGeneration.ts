import { useState } from 'react';
import { supabase, getAccessToken } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { REPORT_SECTION_NAMES } from '../lib/reportSections';
import type {
  DossierDocument,
  EstimationData,
  ExpertiseReport,
  QuestionnaireData,
  ReportSectionName,
  ReportSections,
} from '../lib/types';
import type { PhotoWithUrl, WizardDossier } from './useReportWizardData';

interface UseSectionGenerationParams {
  dossier: WizardDossier | null;
  report: ExpertiseReport | null;
  questionnaireData: QuestionnaireData | null;
  photosWithUrls: PhotoWithUrl[];
  documents: DossierDocument[];
  sections: ReportSections;
  setSections: React.Dispatch<React.SetStateAction<ReportSections>>;
  customPrompts: ReportSections;
  estimationData: EstimationData;
}

/**
 * Génération des sections du rapport via la fonction Edge
 * `generate-report-section` (une section ou toutes à la suite).
 */
export function useSectionGeneration({
  dossier,
  report,
  questionnaireData,
  photosWithUrls,
  documents,
  sections,
  setSections,
  customPrompts,
  estimationData,
}: UseSectionGenerationParams) {
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();
  const [generatingSection, setGeneratingSection] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);

  const generateSection = async (sectionName: ReportSectionName) => {
    if (!dossier || !report) {
      showToast('Données du rapport non chargées', 'error');
      return;
    }

    setGeneratingSection(true);
    try {
      let expertProfile = null;
      if (sectionName === 'expert_presentation') {
        const { data: profile } = await supabase
          .from('expert_profiles')
          .select('*')
          .eq('user_id', user?.id)
          .maybeSingle();
        expertProfile = profile;
      }

      const historicalContext = documents
        .map(doc => doc.extracted_text || doc.metadata?.historical_context)
        .filter(Boolean)
        .join('\n\n');

      const questionnaireAnswers = questionnaireData
        ? Object.entries(questionnaireData).map(([question, answer]) => ({
            question,
            answer,
            photos: photosWithUrls
              .filter(p => p.question_id === question)
              .map(p => p.url),
          }))
        : [];

      const photoData = photosWithUrls.map((p, index) => ({
        url: p.url,
        caption: p.caption || `Photo ${index + 1}`,
        checkpoint: p.question_id,
      }));

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

      const response = await fetch(`${supabaseUrl}/functions/v1/generate-report-section`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await getAccessToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          section: sectionName,
          customPrompt: customPrompts[sectionName] || undefined,
          expertProfile: expertProfile || undefined,
          dossierData: {
            vessel_name: dossier.vessel_name,
            vessel_type: dossier.vessel_type,
            imo_number: dossier.imo_number,
            flag: dossier.flag,
            port: dossier.port,
            owner: dossier.owner,
            incident_date: dossier.incident_date,
            inspection_date: dossier.inspection_date,
            notes: dossier.notes,
          },
          historicalContext,
          questionnaireAnswers,
          photos: photoData,
          previousSections: {
            expert_presentation: sections.expert_presentation,
            identification: sections.identification,
            contexte: sections.contexte,
            constatations: sections.constatations,
            analyse: sections.analyse,
          },
          estimationMethod: sectionName === 'estimation' ? estimationData : undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erreur lors de la génération');
      }

      const result = await response.json();

      setSections(prev => ({
        ...prev,
        [sectionName]: result.content,
      }));

      const { error: saveError } = await supabase
        .from('expertise_reports')
        .update({
          [`${sectionName}_section`]: result.content,
          updated_at: new Date().toISOString(),
        })
        .eq('id', report.id);

      if (saveError) {
        showToast('Section générée mais erreur lors de la sauvegarde. Veuillez réessayer.', 'error');
        return;
      }

      showToast('Section générée et sauvegardée avec succès!', 'success');
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Erreur inconnue', 'error');
    } finally {
      setGeneratingSection(false);
    }
  };

  const generateAll = () => {
    showConfirm(
      'Voulez-vous générer toutes les sections du rapport ? Les sections existantes seront écrasées.',
      async () => {
        setGeneratingAll(true);
        try {
          for (const sectionName of REPORT_SECTION_NAMES) {
            await generateSection(sectionName);
            // Petite pause entre les sections pour limiter la charge API.
            await new Promise(resolve => setTimeout(resolve, 2000));
          }

          showToast('Toutes les sections ont été générées avec succès!', 'success');
        } catch (error: unknown) {
          showToast(
            error instanceof Error
              ? error.message
              : 'Erreur lors de la génération complète du rapport',
            'error'
          );
        } finally {
          setGeneratingAll(false);
        }
      },
      'Générer toutes les sections'
    );
  };

  return { generatingSection, generatingAll, generateSection, generateAll };
}
