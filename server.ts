import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '15mb' }));

// Initialize shared Gemini client server-side only
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ExtractRequestSchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(80),
  base64Data: z.string().min(10).max(12_000_000),
});

const LineItemSchema = z.object({
  description: z.string().nullable().default(null),
  hsnSac: z.string().nullable().default(null),
  quantity: z.number().nullable().default(null),
  rate: z.number().nullable().default(null),
  taxRate: z.number().nullable().default(null),
  amount: z.number().nullable().default(null),
});

const ExtractedInvoiceSchema = z.object({
  invoiceNumber: z.string().nullable().default(null),
  invoiceDate: z.string().nullable().default(null),
  supplierName: z.string().nullable().default(null),
  supplierGstin: z.string().nullable().default(null),
  supplierAddress: z.string().nullable().default(null),
  buyerName: z.string().nullable().default(null),
  buyerGstin: z.string().nullable().default(null),
  buyerAddress: z.string().nullable().default(null),
  placeOfSupply: z.string().nullable().default(null),
  taxableAmount: z.number().nullable().default(null),
  cgst: z.number().nullable().default(null),
  sgst: z.number().nullable().default(null),
  igst: z.number().nullable().default(null),
  totalAmount: z.number().nullable().default(null),
  hsnSac: z.string().nullable().default(null),
  lineItems: z.array(LineItemSchema).max(30).default([]),
  confidenceScore: z.number().min(0).max(100).nullable().default(null),
  fieldConfidence: z.record(z.string(), z.number().min(0).max(100)).default({}),
  warnings: z.array(z.string().max(240)).max(15).default([]),
});

const ContactRequestSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(200),
  firmName: z.string().max(150).optional().default(''),
  message: z.string().min(10).max(1500),
});

const INVOICE_SYSTEM_INSTRUCTION = `You are a precision Indian GST invoice extraction engine for chartered accountants and bookkeepers.

CRITICAL RULES:
1. Extract ONLY values that are explicitly visible and legible in the provided document.
2. NEVER invent, guess, calculate missing fields, or hallucinate GSTINs, invoice numbers, dates, HSN/SAC codes, or totals.
3. If any field is absent, obscured, or unreadable, return JSON null for that field.
4. Normalize dates to YYYY-MM-DD when clearly unambiguous; otherwise keep exact visible string or null.
5. For numeric fields (taxableAmount, cgst, sgst, igst, totalAmount, quantity, rate, taxRate, amount), return plain numbers without currency symbols or commas (e.g., 45000.50), or null if absent.
6. Provide realistic per-field confidence (0-100) only for extracted fields in fieldConfidence. Set warnings for missing key GST fields (GSTIN, invoice number, invoice date, taxable/total mismatch, or illegible text).
7. Return strictly valid JSON with exactly these top-level keys:
{
  "invoiceNumber": string | null,
  "invoiceDate": string | null,
  "supplierName": string | null,
  "supplierGstin": string | null,
  "supplierAddress": string | null,
  "buyerName": string | null,
  "buyerGstin": string | null,
  "buyerAddress": string | null,
  "placeOfSupply": string | null,
  "taxableAmount": number | null,
  "cgst": number | null,
  "sgst": number | null,
  "igst": number | null,
  "totalAmount": number | null,
  "hsnSac": string | null,
  "lineItems": [{ "description": string | null, "hsnSac": string | null, "quantity": number | null, "rate": number | null, "taxRate": number | null, "amount": number | null }],
  "confidenceScore": number | null,
  "fieldConfidence": { [fieldName]: number },
  "warnings": string[]
}`;

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/invoices/extract', async (req, res) => {
  const parsed = ExtractRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid upload payload. Please upload a valid PDF, JPG, or PNG file.',
    });
    return;
  }

  const { fileName, mimeType, base64Data } = parsed.data;
  const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();

  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    res.status(400).json({
      error: 'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are accepted.',
    });
    return;
  }

  // Approximate decoded byte size guard (max 8MB)
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes > 8 * 1024 * 1024) {
    res.status(413).json({
      error: 'File exceeds the 8 MB limit. Please upload a smaller scan or PDF.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'AI extraction is not configured on the server. Please verify the Gemini API key in Settings > Secrets, or try the clearly labeled Demo Sample.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const contentType = normalizedMime === 'application/pdf' ? 'document' : 'image';
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: INVOICE_SYSTEM_INSTRUCTION,
      input: [
        {
          type: contentType,
          mime_type: normalizedMime,
          data: base64Data,
        } as unknown as { type: 'image'; mime_type: string; data: string },
        {
          type: 'text',
          text: `Extract structured Indian GST invoice fields from "${fileName}". Use null for any missing or unclear value.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: 'The extraction model returned an empty response. Please try again with a clearer image or PDF.',
      });
      return;
    }

    let jsonObj: unknown;
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      jsonObj = JSON.parse(cleaned);
    } catch {
      res.status(502).json({
        error: 'Could not parse structured invoice fields from the AI response. Please review manually.',
      });
      return;
    }

    const validated = ExtractedInvoiceSchema.safeParse(jsonObj);
    if (!validated.success) {
      res.status(502).json({
        error: 'Extracted response did not match the expected invoice structure.',
      });
      return;
    }

    const data = validated.data;
    const computedWarnings = [...data.warnings];

    if (!data.invoiceNumber && !computedWarnings.some((w) => w.toLowerCase().includes('invoice number'))) {
      computedWarnings.push('Missing invoice number — please enter manually before approving.');
    }
    if (!data.supplierGstin && !computedWarnings.some((w) => w.toLowerCase().includes('gstin'))) {
      computedWarnings.push('Supplier GSTIN not found on document.');
    }
    if (
      data.taxableAmount !== null &&
      data.totalAmount !== null
    ) {
      const sumTax = (data.cgst ?? 0) + (data.sgst ?? 0) + (data.igst ?? 0);
      const expected = Number((data.taxableAmount + sumTax).toFixed(2));
      if (Math.abs(expected - data.totalAmount) > 2) {
        computedWarnings.push(
          `Tax arithmetic mismatch: Taxable + GST = ₹${expected.toLocaleString('en-IN')}, document total = ₹${data.totalAmount.toLocaleString('en-IN')}.`,
        );
      }
    }

    res.json({
      extractionSource: 'gemini',
      extracted: {
        ...data,
        warnings: computedWarnings.slice(0, 15),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected extraction error.';
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'AI extraction quota reached. Please check your API key tier in Settings > Secrets.',
      });
      return;
    }
    if (message.includes('API_KEY_INVALID') || message.includes('403') || message.includes('PERMISSION_DENIED')) {
      res.status(403).json({
        error: 'The server Gemini API key could not be verified. Please check Settings > Secrets.',
      });
      return;
    }
    console.error('Invoice extraction error:', message);
    res.status(502).json({
      error: 'Failed to process invoice document with AI. Please retry or enter fields manually.',
    });
  }
});

// Explicit, clearly labeled demo sample extraction endpoint
app.post('/api/invoices/demo-extract', (_req, res) => {
  res.json({
    extractionSource: 'demo',
    disclaimer: 'Simulated demo extraction data. Not extracted from a live document.',
    extracted: {
      invoiceNumber: 'INV/2026-27/0418',
      invoiceDate: '2026-12-18',
      supplierName: 'Kaveri Cloud Infrastructure Pvt Ltd',
      supplierGstin: '29AABCK4192E1Z7',
      supplierAddress: '44 Residency Road, Ashok Nagar, Bengaluru, Karnataka 560025',
      buyerName: 'Mehta & Associates Chartered Accountants',
      buyerGstin: '27AADFM8821B1Z2',
      buyerAddress: '702 Maker Chambers V, Nariman Point, Mumbai, Maharashtra 400021',
      placeOfSupply: 'Maharashtra (27)',
      taxableAmount: 42000,
      cgst: null,
      sgst: null,
      igst: 7560,
      totalAmount: 49560,
      hsnSac: '998314',
      lineItems: [
        {
          description: 'Managed Tally & Document Backup Hosting (Dec 2026)',
          hsnSac: '998314',
          quantity: 1,
          rate: 32000,
          taxRate: 18,
          amount: 32000,
        },
        {
          description: 'Dedicated Compliance Archive Storage (2 TB)',
          hsnSac: '998315',
          quantity: 2,
          rate: 5000,
          taxRate: 18,
          amount: 10000,
        },
      ],
      confidenceScore: 94,
      fieldConfidence: {
        invoiceNumber: 98,
        invoiceDate: 96,
        supplierName: 97,
        supplierGstin: 95,
        buyerGstin: 92,
        taxableAmount: 94,
        igst: 95,
        totalAmount: 98,
        hsnSac: 88,
      },
      warnings: [
        'Demo data: simulated extraction for preview only.',
        'Inter-state supply detected (Karnataka 29 -> Maharashtra 27); CGST/SGST left null as IGST applies.',
      ],
    },
  });
});

app.post('/api/contact', (req, res) => {
  const parsed = ContactRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete your name, valid email, and a short message (10+ characters).' });
    return;
  }

  // Note: No external email gateway is wired in preview.
  res.json({
    ok: true,
    notice: 'Thank you. Your inquiry has been validated and recorded in this session preview. Connect an email provider (e.g., Resend or Postmark) before production launch.',
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BillFlow AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
