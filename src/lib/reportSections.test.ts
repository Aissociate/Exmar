import { describe, expect, it } from 'vitest';
import {
  EMPTY_REPORT_SECTIONS,
  REPORT_SECTION_NAMES,
  REPORT_SECTION_TITLES,
  sectionsToDbColumns,
} from './reportSections';

describe('reportSections', () => {
  it('chaque section a un titre et une valeur initiale vide', () => {
    for (const name of REPORT_SECTION_NAMES) {
      expect(REPORT_SECTION_TITLES[name]).toBeTruthy();
      expect(EMPTY_REPORT_SECTIONS[name]).toBe('');
    }
  });

  it('sectionsToDbColumns mappe chaque section vers sa colonne *_section', () => {
    const sections = {
      expert_presentation: 'a',
      identification: 'b',
      contexte: 'c',
      constatations: 'd',
      analyse: 'e',
      estimation: 'f',
    };

    expect(sectionsToDbColumns(sections)).toEqual({
      expert_presentation_section: 'a',
      identification_section: 'b',
      contexte_section: 'c',
      constatations_section: 'd',
      analyse_section: 'e',
      estimation_section: 'f',
    });
  });
});
