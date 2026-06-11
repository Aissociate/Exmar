import { useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useNotification } from '../../contexts/NotificationContext';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { exportToDocx } from '../../lib/docxExporter';
import { REPORT_SECTION_TITLES } from '../../lib/reportSections';
import type { ReportSectionName, ReportSections } from '../../lib/types';

interface ReportPreviewProps {
  reportId: string;
  sections: ReportSections;
}

/** Aperçu final du rapport avec export DOCX. */
export function ReportPreview({ reportId, sections }: ReportPreviewProps) {
  const { showToast } = useNotification();
  const [exporting, setExporting] = useState(false);

  const handleExportDocx = async () => {
    setExporting(true);
    try {
      const reportSections = (Object.entries(sections) as [ReportSectionName, string][])
        .filter(([, content]) => content)
        .map(([key, content]) => ({
          title: REPORT_SECTION_TITLES[key],
          content,
        }));

      await exportToDocx(
        {
          title: "RAPPORT D'EXPERTISE MARITIME",
          sections: reportSections,
        },
        `rapport_expertise_${reportId}.docx`
      );

      const { error: updateError } = await supabase
        .from('expertise_reports')
        .update({
          status: 'completed',
          updated_at: new Date().toISOString(),
        })
        .eq('id', reportId);

      if (updateError) {
        showToast('Erreur lors de la mise à jour du statut du rapport', 'error');
      }
    } catch (error: unknown) {
      showToast(
        error instanceof Error ? error.message : "Erreur lors de l'export du document",
        'error'
      );
    } finally {
      setExporting(false);
    }
  };

  const hasContent = Object.values(sections).some(Boolean);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-1 sm:mb-2">Aperçu du rapport</h2>
          <p className="text-sm sm:text-base text-slate-600">Visualisation finale du rapport d'expertise</p>
        </div>
        <button
          onClick={handleExportDocx}
          disabled={exporting}
          className="px-4 py-2 bg-blue-600 text-white text-sm sm:text-base rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center space-x-2 shadow-sm flex-shrink-0"
        >
          {exporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              <span>Export en cours...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4 flex-shrink-0" />
              <span>Exporter en DOCX</span>
            </>
          )}
        </button>
      </div>

      <div id="report-content" className="bg-white rounded-lg shadow-sm print:shadow-none">
        <div className="max-w-4xl mx-auto">
          {(Object.entries(sections) as [ReportSectionName, string][]).map(([key, content]) => {
            if (!content) return null;
            return (
              <div key={key} className="mb-8 sm:mb-10 break-inside-avoid">
                <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 mb-4 sm:mb-6 pb-2 sm:pb-3 border-b-2 border-blue-600">
                  {REPORT_SECTION_TITLES[key]}
                </h2>
                <MarkdownRenderer content={content} />
              </div>
            );
          })}

          {!hasContent && (
            <div className="text-center text-slate-400 py-12 sm:py-20 print:hidden">
              <FileText className="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 sm:mb-4 opacity-50" />
              <p className="text-base sm:text-lg">Aucune section générée</p>
              <p className="text-xs sm:text-sm mt-2 px-4">
                Revenez aux étapes précédentes pour générer les sections du rapport
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
