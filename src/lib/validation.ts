/**
 * Validation des entrées de formulaire.
 * Fonctions pures, sans dépendance, testées unitairement.
 */

export interface FieldError {
  field: string;
  message: string;
}

/**
 * Numéro IMO : 7 chiffres dont le dernier est une clé de contrôle
 * (somme des 6 premiers chiffres pondérés de 7 à 2, modulo 10).
 * Exemple valide : 9074729.
 */
export function isValidImoNumber(value: string): boolean {
  if (!/^\d{7}$/.test(value)) return false;
  const digits = value.split('').map(Number);
  const checksum = digits
    .slice(0, 6)
    .reduce((sum, digit, index) => sum + digit * (7 - index), 0);
  return checksum % 10 === digits[6];
}

export function isNonEmpty(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Date au format ISO (yyyy-mm-dd) et réellement valide. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export interface DossierFormValues {
  vessel_name?: string;
  imo_number?: string;
  incident_date?: string;
  inspection_date?: string;
}

/**
 * Valide les champs d'un formulaire de dossier.
 * Les champs vides optionnels ne génèrent pas d'erreur ;
 * seuls les formats invalides et les champs requis sont signalés.
 */
export function validateDossierForm(values: DossierFormValues): FieldError[] {
  const errors: FieldError[] = [];

  if (!isNonEmpty(values.vessel_name)) {
    errors.push({ field: 'vessel_name', message: 'Le nom du navire est requis.' });
  }

  if (isNonEmpty(values.imo_number) && !isValidImoNumber(values.imo_number!.trim())) {
    errors.push({
      field: 'imo_number',
      message: 'Numéro IMO invalide (7 chiffres avec clé de contrôle, ex. 9074729).',
    });
  }

  if (isNonEmpty(values.incident_date) && !isValidIsoDate(values.incident_date!)) {
    errors.push({ field: 'incident_date', message: "Date d'incident invalide." });
  }

  if (isNonEmpty(values.inspection_date) && !isValidIsoDate(values.inspection_date!)) {
    errors.push({ field: 'inspection_date', message: "Date d'inspection invalide." });
  }

  return errors;
}
