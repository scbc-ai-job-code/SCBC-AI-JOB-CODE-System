import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function formatLkr(value) {
  const num = Number(value) || 0;
  return `LKR ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function safeVal(value) {
  if (value === undefined || value === null || value === '') return '—';
  return String(value);
}

function addSectionTable(doc, startY, title, rows) {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;

  if (y > pageHeight - 90) {
    doc.addPage();
    y = 42;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text(title, 40, y);

  autoTable(doc, {
    startY: y + 6,
    margin: { left: 40, right: 40, bottom: 48 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      lineColor: [200, 205, 212],
      lineWidth: 0.6,
      cellPadding: 5,
    },
    columnStyles: {
      0: { cellWidth: 185, fontStyle: 'bold', fillColor: [248, 250, 252] },
      1: { cellWidth: 'auto' },
    },
    body: rows,
  });

  return (doc.lastAutoTable?.finalY || y + 30) + 16;
}

export function generateLPRReport(client = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const generatedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const clientId = client.clientId || client.id || 'LPR-DRAFT';
  const fullName = client.fullName || client.clientName || 'Unnamed Client';
  const statusLabel = String(client.status || 'draft').toUpperCase();

  // Header: Logo + Title + Client ID + Date (clean black on white)
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Vector Logo Mark
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.5);
  doc.roundedRect(margin, 32, 38, 38, 6, 6, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text('LPR', margin + 19, 55, { align: 'center' });

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(0, 0, 0);
  doc.text('LOAN PURPOSE REPORT', margin + 50, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.text(`Status: ${statusLabel}`, margin + 50, 64);

  // Right Meta (Client ID + Date)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(`Client ID: ${clientId}`, pageWidth - margin, 46, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Date: ${generatedDate}`, pageWidth - margin, 62, { align: 'right' });

  // Divider line
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1);
  doc.line(margin, 82, pageWidth - margin, 82);

  let y = 100;

  // Section 1: Personal Details
  y = addSectionTable(doc, y, 'Section 1: Personal Details', [
    ['Client ID', safeVal(clientId)],
    ['Full Name', safeVal(fullName)],
    ['NIC Number', safeVal(client.nic)],
    ['Date of Birth', safeVal(client.dob)],
    ['Age', client.age !== undefined && client.age !== '' ? `${client.age} years` : '—'],
    ['Contact Number', safeVal(client.contact)],
    ['Address', safeVal(client.address)],
    ['Occupation Type', safeVal(client.occupationType)],
  ]);

  // Section 2: Address Details
  y = addSectionTable(doc, y, 'Section 2: Address', [
    ['Province', safeVal(client.province)],
    ['District', safeVal(client.district)],
    ['DS Division', safeVal(client.dsDivision)],
    ['GN Division', safeVal(client.gnDivision)],
  ]);

  // Section 3: Occupation Details
  y = addSectionTable(doc, y, 'Section 3: Occupation', [
    ['Employer / Business Name', safeVal(client.employer)],
    ['Designation', safeVal(client.designation)],
    ['Monthly Net Income', client.netIncome ? formatLkr(client.netIncome) : '—'],
    [
      'Years of Employment',
      client.yearsEmployment !== undefined && client.yearsEmployment !== ''
        ? `${client.yearsEmployment} years`
        : '—',
    ],
  ]);

  // Section 4: Business Details (if applicable)
  const isBusiness =
    client.occupationType === 'Business' ||
    client.occupationType === 'Self-employed' ||
    Boolean(client.businessName || client.businessRegNo);

  if (isBusiness) {
    y = addSectionTable(doc, y, 'Section 4: Business Details', [
      ['Business Name', safeVal(client.businessName)],
      ['Business Registration Number', safeVal(client.businessRegNo)],
      ['Business Type', safeVal(client.businessType)],
      ['Business Address', safeVal(client.businessAddress)],
      [
        'Annual Business Income',
        client.annualBusinessIncome ? formatLkr(client.annualBusinessIncome) : '—',
      ],
    ]);
  }

  // Section 5: Loan Information
  const loanRows = [
    ['Loan Type', safeVal(client.loanType)],
    ['Loan Amount Required', formatLkr(client.loanAmount ?? client.requestedAmount)],
    ['Loan Purpose Category', safeVal(client.purposeCategory)],
    ['Loan Purpose Description', safeVal(client.purposeDescription)],
    [
      'Preferred Repayment Period',
      client.repaymentPeriod ? `${client.repaymentPeriod} months` : '—',
    ],
    ['Existing Loan', client.existingLoan ? 'Yes' : 'No'],
  ];
  if (client.existingLoan) {
    loanRows.push(
      ['Existing Lending Institution', safeVal(client.existingLoanInstitution)],
      ['Outstanding Balance', formatLkr(client.existingLoanBalance)],
      ['Monthly Installment', formatLkr(client.existingLoanInstallment)]
    );
  }
  y = addSectionTable(doc, y, 'Section 5: Loan Information', loanRows);

  // Section 6: Expenses (table with all rows)
  if (y > pageHeight - 110) {
    doc.addPage();
    y = 42;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text('Section 6: Loan Purpose & Expenses', margin, y);

  const expenses = Array.isArray(client.expenses) ? client.expenses : [];
  const expenseBody =
    expenses.length > 0
      ? expenses.map((exp, index) => [
          String(index + 1),
          safeVal(exp.itemName),
          safeVal(exp.description),
          safeVal(exp.quantity),
          formatLkr(exp.unitPrice),
          formatLkr(exp.totalCost ?? (Number(exp.quantity) || 0) * (Number(exp.unitPrice) || 0)),
          safeVal(exp.supplierName),
          safeVal(exp.quotationNo),
        ])
      : [['—', 'No expense items recorded', '—', '—', '—', '—', '—', '—']];

  autoTable(doc, {
    startY: y + 6,
    margin: { left: margin, right: margin, bottom: 48 },
    theme: 'grid',
    head: [['#', 'Item', 'Description', 'Qty', 'Unit Price', 'Total Cost', 'Supplier', 'Quotation']],
    body: expenseBody,
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      lineColor: [200, 205, 212],
      lineWidth: 0.6,
      cellPadding: 4,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 22, halign: 'center' },
      3: { cellWidth: 32, halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });
  y = (doc.lastAutoTable?.finalY || y + 40) + 16;

  // Section 7: Funding Summary
  const totalProjectCost =
    Number(client.totalProjectCost) ||
    expenses.reduce(
      (sum, exp) =>
        sum + (Number(exp.totalCost) || (Number(exp.quantity) || 0) * (Number(exp.unitPrice) || 0)),
      0
    );
  const loanRequested = Number(client.loanRequested ?? client.loanAmount ?? client.requestedAmount) || 0;
  const ownContribution = Number(client.ownContribution) || 0;
  const fundingGap =
    client.fundingGap !== undefined && client.fundingGap !== ''
      ? Number(client.fundingGap)
      : totalProjectCost - (loanRequested + ownContribution);

  y = addSectionTable(doc, y, 'Section 7: Loan Funding Summary', [
    ['Total Project Cost', formatLkr(totalProjectCost)],
    ['Loan Amount Requested', formatLkr(loanRequested)],
    ["Client's Own Contribution", formatLkr(ownContribution)],
    ['Funding Gap', formatLkr(fundingGap)],
  ]);

  // Section 8: Supporting Documents Checklist
  const docChecklist = [
    ['NIC Copy', client.nicCopy ? 'Provided' : 'Pending / Not Uploaded'],
    ['Address Proof', client.addressProof ? 'Provided' : 'Pending / Not Uploaded'],
    ['Bank Statement', client.bankStatement ? 'Provided' : 'Pending / Not Uploaded'],
    ['Quotation', client.quotation ? 'Provided' : 'Not Provided'],
    ['Other Documents', client.otherDocs ? 'Provided' : 'Not Provided'],
  ];
  y = addSectionTable(doc, y, 'Section 8: Supporting Documents Checklist', docChecklist);

  // Section 9: Client Declaration (with signature image if available)
  if (y > pageHeight - 135) {
    doc.addPage();
    y = 42;
  }
  y = addSectionTable(doc, y, 'Section 9: Client Declaration', [
    ['Declaration Date', safeVal(client.declarationDate)],
    [
      'Client Signature',
      client.signature ? 'Captured below' : 'No signature recorded',
    ],
  ]);

  if (client.signature && String(client.signature).startsWith('data:image/')) {
    if (y > pageHeight - 110) {
      doc.addPage();
      y = 42;
    }
    try {
      doc.setDrawColor(180, 185, 195);
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(margin, y - 6, 180, 58, 4, 4, 'FD');
      doc.addImage(client.signature, 'PNG', margin + 6, y - 2, 168, 50);
      y += 66;
    } catch {
      // Skip invalid image data safely
    }
  }

  // Section 10: Employee Details
  y = addSectionTable(doc, y, 'Section 10: Employee Details', [
    ['Employee ID', safeVal(client.employeeId)],
    ['Branch / Office', safeVal(client.branch)],
    ['Employee Remarks', safeVal(client.remarks)],
  ]);

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(200, 205, 212);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(75, 85, 99);
    doc.text(`Generated on ${generatedDate} | LPR System`, margin, pageHeight - 22);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 22, {
      align: 'right',
    });
  }

  const safeFileName = fullName.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
  doc.save(`LPR_${safeFileName}_${clientId}.pdf`);
}
