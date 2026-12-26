/** Reads a file in the browser. The readers are downloaded only when first needed. */
export async function readDocument(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('That file is over 5 MB.');
  const name = file.name.toLowerCase();
  if (name.endsWith('.txt')) return file.text();
  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth');
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  }
  if (name.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 30) throw new Error('That PDF has more than 30 pages.');
      let out = '';
      for (let n = 1; n <= pdf.numPages; n++) {
        const { items } = await (await pdf.getPage(n)).getTextContent();
        const page = items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join('');
        // A page with no text is usually a scan; skipping it could lose a deadline.
        if (!page.trim()) throw new Error(`Page ${n} has no readable text (it may be scanned).`);
        out += page + '\n';
      }
      return out;
    } finally {
      await task.destroy();
    }
  }
  throw new Error('Choose a PDF, DOCX or TXT file.');
}
