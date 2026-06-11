import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNotification } from '../contexts/NotificationContext';
import { sectionsToDbColumns } from '../lib/reportSections';
import type { EstimationData, ReportSections } from '../lib/types';

const AUTO_SAVE_DELAY_MS = 2000;

/**
 * Sauvegarde automatique (debounce 2 s) des sections et des données
 * d'estimation du rapport. Retourne l'indicateur d'enregistrement en cours.
 */
export function useReportAutoSave(
  reportDbId: string | undefined,
  sections: ReportSections,
  estimationData: EstimationData
): boolean {
  const { showToast } = useNotification();
  const [autoSaving, setAutoSaving] = useState(false);

  useEffect(() => {
    if (!reportDbId) return;

    setAutoSaving(true);
    const timeoutId = setTimeout(() => {
      supabase
        .from('expertise_reports')
        .update({
          ...sectionsToDbColumns(sections),
          updated_at: new Date().toISOString(),
        })
        .eq('id', reportDbId)
        .then(({ error }) => {
          if (error) {
            showToast('Erreur lors de la sauvegarde automatique', 'error');
          }
          setAutoSaving(false);
        });
    }, AUTO_SAVE_DELAY_MS);

    return () => {
      clearTimeout(timeoutId);
      setAutoSaving(false);
    };
  }, [sections, reportDbId, showToast]);

  useEffect(() => {
    if (!reportDbId) return;

    const timeoutId = setTimeout(() => {
      supabase
        .from('expertise_reports')
        .update({
          estimation_data: estimationData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', reportDbId)
        .then(({ error }) => {
          if (error) {
            showToast("Erreur lors de la sauvegarde automatique de l'estimation", 'error');
          }
        });
    }, AUTO_SAVE_DELAY_MS);

    return () => clearTimeout(timeoutId);
  }, [estimationData, reportDbId, showToast]);

  return autoSaving;
}
