import { describe, expect, it } from 'vitest';
import {
  isNonEmpty,
  isValidImoNumber,
  isValidIsoDate,
  validateDossierForm,
} from './validation';

describe('isValidImoNumber', () => {
  it('accepte des numéros IMO valides (clé de contrôle correcte)', () => {
    // Exemples réels : Queen Mary 2, MSC Zoe
    expect(isValidImoNumber('9074729')).toBe(true);
    expect(isValidImoNumber('9241061')).toBe(true);
  });

  it('rejette une clé de contrôle incorrecte', () => {
    expect(isValidImoNumber('9074720')).toBe(false);
    expect(isValidImoNumber('1234568')).toBe(false);
  });

  it('rejette les formats invalides', () => {
    expect(isValidImoNumber('')).toBe(false);
    expect(isValidImoNumber('907472')).toBe(false);
    expect(isValidImoNumber('90747290')).toBe(false);
    expect(isValidImoNumber('IMO9074729')).toBe(false);
    expect(isValidImoNumber('907472a')).toBe(false);
  });
});

describe('isNonEmpty', () => {
  it('détecte les chaînes non vides', () => {
    expect(isNonEmpty('navire')).toBe(true);
    expect(isNonEmpty('  x  ')).toBe(true);
  });

  it('rejette vide, espaces, null et undefined', () => {
    expect(isNonEmpty('')).toBe(false);
    expect(isNonEmpty('   ')).toBe(false);
    expect(isNonEmpty(null)).toBe(false);
    expect(isNonEmpty(undefined)).toBe(false);
  });
});

describe('isValidIsoDate', () => {
  it('accepte les dates ISO valides', () => {
    expect(isValidIsoDate('2026-06-11')).toBe(true);
    expect(isValidIsoDate('2000-02-29')).toBe(true);
  });

  it('rejette les formats et dates invalides', () => {
    expect(isValidIsoDate('11/06/2026')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });
});

describe('validateDossierForm', () => {
  it('exige le nom du navire', () => {
    const errors = validateDossierForm({ vessel_name: '' });
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe('vessel_name');
  });

  it('accepte un dossier minimal valide', () => {
    expect(validateDossierForm({ vessel_name: 'Marion Dufresne' })).toHaveLength(0);
  });

  it('ne bloque pas les champs optionnels vides', () => {
    const errors = validateDossierForm({
      vessel_name: 'Marion Dufresne',
      imo_number: '',
      incident_date: '',
      inspection_date: '',
    });
    expect(errors).toHaveLength(0);
  });

  it('signale un IMO invalide et des dates invalides', () => {
    const errors = validateDossierForm({
      vessel_name: 'Marion Dufresne',
      imo_number: '1234568',
      incident_date: '2026-02-30',
      inspection_date: 'pas-une-date',
    });
    expect(errors.map(e => e.field).sort()).toEqual(
      ['imo_number', 'incident_date', 'inspection_date'].sort()
    );
  });

  it('accepte un dossier complet valide', () => {
    const errors = validateDossierForm({
      vessel_name: 'Marion Dufresne',
      imo_number: '9074729',
      incident_date: '2026-01-15',
      inspection_date: '2026-02-01',
    });
    expect(errors).toHaveLength(0);
  });
});
