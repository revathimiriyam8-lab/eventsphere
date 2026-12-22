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
  const totalBudget = sumMoney(input.events.map((e) => e.estimatedBudget));
  const totalSpent = sumMoney(input.expenses.map((e) => e.amount));
  const totalPaid = sumMoney(input.expenses.map((e) => e.paidAmount));
  const outstanding = Math.max(0, sumMoney([totalSpent, -totalPaid]));
  const accepted = input.guests.filter((g) => g.rsvpStatus === 'Accepted').length;
  const checkedIn = input.guests.filter((g) => g.attendanceStatus === 'Checked in').length;
  const completedTasks = input.tasks.filter((t) => t.status === 'Completed').length;

  doc.fillColor(primary).fontSize(13).font('Helvetica-Bold').text('1. Executive Summary', 48);
  doc.moveTo(48, doc.y + 4).lineTo(547, doc.y + 4).strokeColor(rule).lineWidth(1).stroke();
  doc.moveDown(0.8);

  const summaryRows: Array<[string, string]> = [
    ['Total events in report', String(input.events.length)],
    ['Registered guests', `${input.guests.length} (${accepted} accepted, ${checkedIn} checked in)`],
    ['Estimated portfolio budget', formatCurrency(totalBudget, input.currency)],
    ['Recorded expenses', formatCurrency(totalSpent, input.currency)],
    ['Payments settled', formatCurrency(totalPaid, input.currency)],
    ['Outstanding balance', formatCurrency(outstanding, input.currency)],
    ['Task completion', `${completedTasks} of ${input.tasks.length} tasks completed`],
  ];

  for (const [label, value] of summaryRows) {
    const rowY = doc.y;
    doc.fillColor(muted).fontSize(10).font('Helvetica').text(label, 52, rowY, { width: 250 });
    doc.fillColor(ink).fontSize(10).font('Helvetica-Bold').text(value, 310, rowY, { width: 235, align: 'right' });
    doc.y = rowY + 18;
  }

  doc.moveDown(1);

  // Events overview table
  doc.fillColor(primary).fontSize(13).font('Helvetica-Bold').text('2. Event Portfolio', 48);
  doc.moveTo(48, doc.y + 4).lineTo(547, doc.y + 4).strokeColor(rule).lineWidth(1).stroke();
  doc.moveDown(0.7);

  for (const evt of input.events.slice(0, 12)) {
    if (doc.y > 720) doc.addPage();
    const rowY = doc.y;
    const evtGuests = input.guests.filter((g) => g.eventId === evt.id).length;
    const evtSpend = sumMoney(input.expenses.filter((x) => x.eventId === evt.id).map((x) => x.amount));
    doc.fillColor(ink).fontSize(10).font('Helvetica-Bold').text(evt.name, 52, rowY, { width: 210 });
    doc.fillColor(muted).fontSize(9).font('Helvetica').text(
      `${evt.date}  ·  ${evt.category}  ·  ${evt.status}  ·  ${evtGuests} guests`,
      52,
      rowY + 13,
      { width: 320 }
    );
    doc.fillColor(accent).fontSize(9.5).font('Helvetica-Bold').text(
      `${formatCurrency(evtSpend, input.currency)} / ${formatCurrency(evt.estimatedBudget, input.currency)}`,
      350,
      rowY + 2,
      { width: 195, align: 'right' }
    );
    doc.y = rowY + 32;
    doc.moveTo(52, doc.y - 4).lineTo(545, doc.y - 4).strokeColor('#F0E7DB').lineWidth(0.5).stroke();
  }

  doc.moveDown(1);

  // Vendor balances
  if (doc.y > 680) doc.addPage();
  doc.fillColor(primary).fontSize(13).font('Helvetica-Bold').text('3. Vendor Contract Balances', 48);
  doc.moveTo(48, doc.y + 4).lineTo(547, doc.y + 4).strokeColor(rule).lineWidth(1).stroke();
  doc.moveDown(0.7);

  for (const v of input.vendors.slice(0, 12)) {
    if (doc.y > 740) doc.addPage();
    const paid = sumMoney(v.payments.map((p) => p.amount));
    const balance = Math.max(0, sumMoney([v.contractAmount, -paid]));
    const rowY = doc.y;
    doc.fillColor(ink).fontSize(9.5).font('Helvetica-Bold').text(v.name, 52, rowY, { width: 220 });
    doc.fillColor(muted).fontSize(9).font('Helvetica').text(v.category, 275, rowY, { width: 90 });
    doc.fillColor(ink).fontSize(9).font('Helvetica').text(
      `Paid ${formatCurrency(paid, input.currency)} · Due ${formatCurrency(balance, input.currency)}`,
      365,
      rowY,
      { width: 180, align: 'right' }
    );
    doc.y = rowY + 19;
  }

  doc.moveDown(1.5);
  doc.fillColor(muted).fontSize(8.5).font('Helvetica').text(
    'EventSphere local demonstration report. All calculations originate directly from stored JSON data.',
    48,
    doc.y,
    { align: 'center', width: 499 }
  );

  doc.end();
}
