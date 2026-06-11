import type { ReportSectionName, ReportSections } from './types';

export const REPORT_SECTION_NAMES: ReportSectionName[] = [
  'expert_presentation',
  'identification',
  'contexte',
  'constatations',
  'analyse',
  'estimation',
];

export const EMPTY_REPORT_SECTIONS: ReportSections = {
  expert_presentation: '',
  identification: '',
  contexte: '',
  constatations: '',
  analyse: '',
  estimation: '',
};

/** Titres affichés dans l'aperçu et l'export DOCX. */
export const REPORT_SECTION_TITLES: Record<ReportSectionName, string> = {
  expert_presentation: "L'EXPERT",
  identification: 'I - Identification du navire',
  contexte: 'II - Contexte et historique',
  constatations: 'III - Constatations',
  analyse: 'IV - Analyse technique',
  estimation: 'V - Estimation',
};

/** Mappe l'état des sections vers les colonnes de la table expertise_reports. */
export function sectionsToDbColumns(sections: ReportSections) {
  return {
    expert_presentation_section: sections.expert_presentation,
    identification_section: sections.identification,
    contexte_section: sections.contexte,
    constatations_section: sections.constatations,
    analyse_section: sections.analyse,
    estimation_section: sections.estimation,
  };
}
