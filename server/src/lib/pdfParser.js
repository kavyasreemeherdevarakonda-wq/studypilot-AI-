import { createRequire } from 'module';

const require = createRequire(import.meta.url);
// Import lib directly to avoid pdf-parse/index.js attempting to open a bundled test PDF in ESM environments
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export async function extractTextFromFile(file) {
  if (!file || !file.buffer) {
    const err = new Error('No file buffer received.');
    err.statusCode = 400;
    throw err;
  }

  const lowerName = (file.originalname || '').toLowerCase();
  const isPdf = file.mimetype === 'application/pdf' || lowerName.endsWith('.pdf');
  const isTxt = file.mimetype === 'text/plain' || lowerName.endsWith('.txt');

  if (!isPdf && !isTxt) {
    const err = new Error('Only PDF (.pdf) and plain text (.txt) files are supported.');
    err.statusCode = 400;
    throw err;
  }

  let rawText = '';
  let fileType = 'txt';

  if (isPdf) {
    fileType = 'pdf';
    try {
      const data = await pdfParse(file.buffer);
      rawText = data?.text || '';
    } catch {
      const err = new Error('Unable to parse this PDF file. Please ensure it is not password-protected or corrupted.');
      err.statusCode = 422;
      throw err;
    }
  } else {
    fileType = 'txt';
    rawText = file.buffer.toString('utf-8');
  }

  // Normalize excessive whitespace while preserving paragraph breaks
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length < 10) {
    const err = new Error(
      'Not enough readable text could be extracted from this file. For scanned PDFs, please upload a text-based PDF or TXT file.'
    );
    err.statusCode = 422;
    throw err;
  }

  return { text: cleaned, fileType };
}
