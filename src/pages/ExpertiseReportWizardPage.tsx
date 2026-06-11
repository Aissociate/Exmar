import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Ship,
  ClipboardList,
  Calculator,
  Eye,
  Loader2,
  Sparkles,
  User,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotification } from '../contexts/NotificationContext';
import { SectionEditor } from '../components/SectionEditor';
import { EstimationCalculator } from '../components/EstimationCalculator';
import { WizardStepsBar, type WizardStep } from '../components/report/WizardStepsBar';
import { ReportPreview } from '../components/report/ReportPreview';
import { useReportWizardData } from '../hooks/useReportWizardData';
import { useReportAutoSave } from '../hooks/useReportAutoSave';
import { useSectionGeneration } from '../hooks/useSectionGeneration';
import { sectionsToDbColumns } from '../lib/reportSections';
import type { ReportSectionName } from '../lib/types';

interface SectionStepConfig {
  name: ReportSectionName;
  title: string;
  stepTitle: string;
  icon: WizardStep['icon'];
  description: string;
  showPhotos?: boolean;
}

const SECTION_STEPS: SectionStepConfig[] = [
  {
    name: 'expert_presentation',
    title: "Présentation de l'expert",
    stepTitle: 'Expert',
    icon: User,
    description: "Section de présentation de l'expert basée sur votre profil (paramètres).",
  },
  {
    name: 'identification',
    title: 'Identification du navire',
    stepTitle: 'Identification',
    icon: Ship,
    description: "Section d'identification complète du navire incluant les caractéristiques techniques.",
  },
  {
    name: 'contexte',
    title: 'Contexte et historique',
    stepTitle: 'Contexte',
    icon: ClipboardList,
    description: "Contexte de la mission d'expertise et historique du navire.",
  },
  {
    name: 'constatations',
    title: 'Constatations',
    stepTitle: 'Constatations',
    icon: FileText,
    description: "Constatations détaillées lors de l'inspection avec références aux photos.",
    showPhotos: true,
  },
  {
    name: 'analyse',
    title: 'Analyse technique',
    stepTitle: 'Analyse',
    icon: FileText,
    description: 'Analyse technique des constatations et recommandations.',
  },
  {
    name: 'estimation',
    title: "Rapport d'estimation",
    stepTitle: 'Estimation',
    icon: Calculator,
    description: "Rapport détaillé de l'estimation avec méthodologie et justifications.",
  },
];

export function ExpertiseReportWizardPage() {
  const { dossierId, reportId } = useParams<{ dossierId?: string; reportId?: string }>();
  const navigate = useNavigate();
  const { showToast } = useNotification();

  const [currentStep, setCurrentStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const {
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
  } = useReportWizardData(dossierId, reportId);

  const autoSaving = useReportAutoSave(report?.id, sections, estimationData);

  const { generatingSection, generatingAll, generateSection, generateAll } = useSectionGeneration({
    dossier,
    report,
    questionnaireData,
    photosWithUrls,
    documents,
    sections,
    setSections,
    customPrompts,
    estimationData,
  });

  const steps: WizardStep[] = [
    ...SECTION_STEPS.map(step => ({
      id: step.name,
      title: step.stepTitle,
      icon: step.icon,
      completed: !!sections[step.name],
    })),
    { id: 'preview', title: 'Aperçu', icon: Eye, completed: false },
  ];

  const handleSave = async () => {
    if (!report) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('expertise_reports')
        .update({
          ...formData,
          ...sectionsToDbColumns(sections),
          estimation_data: estimationData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', report.id);

      if (error) throw error;
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Erreur lors de la sauvegarde', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePrevious = async () => {
    await handleSave();
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleNext = async () => {
    await handleSave();
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const sectionStep = currentStep < SECTION_STEPS.length ? SECTION_STEPS[currentStep] : null;

  const renderSectionEditor = (step: SectionStepConfig) => (
    <SectionEditor
      title={step.title}
      sectionName={step.name}
      content={sections[step.name]}
      onContentChange={content => setSections(prev => ({ ...prev, [step.name]: content }))}
      onGenerate={() => generateSection(step.name)}
      generating={generatingSection}
      description={step.description}
      showPhotos={step.showPhotos}
      photos={step.showPhotos ? photosWithUrls : undefined}
      customPrompt={customPrompts[step.name]}
      onCustomPromptChange={prompt => setCustomPrompts(prev => ({ ...prev, [step.name]: prompt }))}
    />
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              onClick={() => (reportId ? navigate('/reports') : navigate(`/dossiers/${dossierId}`))}
              className="flex items-center space-x-2 text-slate-600 hover:text-slate-900 self-start"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
              <span className="text-sm sm:text-base">
                {reportId ? 'Retour aux rapports' : 'Retour au dossier'}
              </span>
            </button>
            <h1 className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 hidden sm:block">
              Assistant de rédaction de rapport d'expertise
            </h1>
            <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
              <button
                onClick={generateAll}
                disabled={generatingAll || generatingSection}
                className="flex items-center justify-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs sm:text-sm min-w-[120px] sm:min-w-[140px]"
              >
                {generatingAll ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />
                    <span className="whitespace-nowrap">Génération...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                    <span className="whitespace-nowrap">Générer tout</span>
                  </>
                )}
              </button>
              <div className="w-[100px] sm:w-[120px] flex items-center justify-start">
                {autoSaving && (
                  <div className="flex items-center space-x-1.5 sm:space-x-2 text-xs sm:text-sm text-slate-500">
                    <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />
                    <span className="hidden sm:inline">Sauvegarde...</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-8">
        <WizardStepsBar steps={steps} currentStep={currentStep} onStepSelect={setCurrentStep} />

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6 lg:p-8">
          {sectionStep && sectionStep.name !== 'estimation' && renderSectionEditor(sectionStep)}

          {sectionStep?.name === 'estimation' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Estimation</h2>
                <p className="text-sm text-slate-600">
                  Configurez la méthode d'estimation et les coûts de réparation.
                </p>
              </div>

              <EstimationCalculator data={estimationData} onChange={setEstimationData} />

              <div className="border-t border-slate-200 pt-6">{renderSectionEditor(sectionStep)}</div>
            </div>
          )}

          {!sectionStep && report && <ReportPreview reportId={report.id} sections={sections} />}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mt-6 sm:mt-8 pt-4 sm:pt-6 border-t border-slate-200">
            <button
              onClick={handlePrevious}
              disabled={currentStep === 0}
              className="flex-1 sm:flex-none px-4 sm:px-6 py-2 border border-slate-300 text-slate-700 text-sm sm:text-base rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Précédent
            </button>

            <button
              onClick={handleNext}
              disabled={saving}
              className="flex-1 sm:flex-none px-4 sm:px-6 py-2 bg-blue-600 text-white text-sm sm:text-base rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                  <span>Sauvegarde...</span>
                </>
              ) : (
                <span>{currentStep === steps.length - 1 ? 'Terminer' : 'Suivant'}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
