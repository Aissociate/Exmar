/**
 * Déclarations minimales pour pdfjs-dist chargé dynamiquement depuis le CDN.
 * Seules les API réellement utilisées par l'application sont typées.
 */
declare module 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.min.mjs' {
  interface PdfJsTextItem {
    str: string;
  }

  interface PdfJsTextContent {
    items: PdfJsTextItem[];
  }

  interface PdfJsPage {
    getTextContent(): Promise<PdfJsTextContent>;
  }

  interface PdfJsDocument {
    numPages: number;
    getPage(pageNumber: number): Promise<PdfJsPage>;
  }

  interface PdfJsLoadingTask {
    promise: Promise<PdfJsDocument>;
  }

  export const GlobalWorkerOptions: {
    workerSrc: string;
  };

  export function getDocument(params: { data: Uint8Array }): PdfJsLoadingTask;
}
