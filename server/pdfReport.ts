import PDFDocument from 'pdfkit';
import { Response } from 'express';
import { EventRecord, Expense, Guest, Task, Vendor } from '../src/types.ts';
import { formatCurrency, sumMoney } from '../src/lib/money.ts';

interface ReportPdfInput {
  studioName: string;
  currency: string;
  filterLabel: string;
  events: EventRecord[];
  guests: Guest[];
  vendors: Vendor[];
  expenses: Expense[];
  tasks: Task[];
}

export function streamEventSpherePdf(res: Response, input: ReportPdfInput): void {
  const doc = new PDFDocument({ margin: 48, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="eventsphere-analytics-report.pdf"');

  doc.pipe(res);

  const primary = '#572B35';
  const accent = '#A94D58';
  const ink = '#252322';
  const muted = '#6B625D';
  const rule = '#E4D8C7';

  // Editorial header band
  doc.rect(0, 0, doc.page.width, 96).fill(primary);
  doc.fillColor('#F4EBDD').fontSize(22).font('Helvetica-Bold').text('EventSphere', 48, 28);
  doc.fontSize(10).font('Helvetica').fillColor('#E7D5C4').text(
    `${input.studioName}  ·  Analytics & Financial Summary  ·  ${input.filterLabel}`,
    48,
    58
  );

  doc.y = 118;
  doc.fillColor(muted).fontSize(9).font('Helvetica').text(
    `Generated locally on ${new Date().toISOString().slice(0, 10)} from JSON workspace records.`,
    48
  );
  doc.moveDown(1.2);

  // Executive KPI Summary
