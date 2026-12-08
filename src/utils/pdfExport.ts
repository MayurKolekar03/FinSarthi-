/**
 * ============================================================================
 *  pdfExport.ts — Monthly Statement PDF Generator
 *  FinSarathi.AI — Offline-First Personal Finance
 * ============================================================================
 *  Uses expo-print to render an HTML template → PDF, then expo-sharing
 *  to open the native share sheet (WhatsApp, Files, Gmail, etc.)
 * ============================================================================
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import { fetchAllFinanceData } from '../database/seeder';
import { formatINR } from './currency';

/** Maps transaction type to a display badge. */
function typeBadge(type: string): string {
  return type === 'credit'
    ? '<span style="color:#10b981;font-weight:700;">↑ CREDIT</span>'
    : '<span style="color:#f43f5e;font-weight:700;">↓ DEBIT</span>';
}

/** Maps category to a color swatch */
const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining':  '#f59e0b',
  'Shopping':       '#8b5cf6',
  'Fuel & Travel':  '#3b82f6',
  'Healthcare':     '#10b981',
  'Entertainment':  '#ec4899',
  'Utilities':      '#6b7280',
  'Rent':           '#ef4444',
  'Salary':         '#22c55e',
  'Investment':     '#14b8a6',
  'Other':          '#94a3b8',
};

function catDot(category: string): string {
  const color = CATEGORY_COLORS[category] ?? '#94a3b8';
  return `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${color};margin-right:5px;"></span>`;
}

/** Generates the full HTML statement for the current calendar month. */
function buildStatementHTML(data: any): string {
  const now = new Date();
  const monthName = now.toLocaleString('en-IN', { month: 'long' });
  const year = now.getFullYear();
  const generatedAt = now.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  // Filter to current month
  const monthTxns = (data.transactions || []).filter((tx: any) => {
    const d = new Date(tx.date || '');
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const totalDebits = monthTxns
    .filter((t: any) => t.type === 'debit')
    .reduce((s: number, t: any) => s + (t.amount || 0), 0);

  const totalCredits = monthTxns
    .filter((t: any) => t.type === 'credit')
    .reduce((s: number, t: any) => s + (t.amount || 0), 0);

  const txRows = monthTxns.length === 0
    ? '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:24px;">No transactions recorded this month.</td></tr>'
    : monthTxns.map((tx: any, idx: number) => {
        const dateStr = tx.date ? tx.date.split('T')[0] : '—';
        const rowBg = idx % 2 === 0 ? '#0f172a' : '#111827';
        return `
          <tr style="background:${rowBg};">
            <td style="padding:9px 12px;color:#94a3b8;font-size:12px;">${dateStr}</td>
            <td style="padding:9px 12px;color:#e2e8f0;font-size:13px;font-weight:600;">${tx.merchant || '—'}</td>
            <td style="padding:9px 12px;font-size:12px;">${catDot(tx.category || '')}${tx.category || '—'}</td>
            <td style="padding:9px 12px;text-align:right;font-size:13px;font-weight:700;${tx.type === 'credit' ? 'color:#10b981' : 'color:#f43f5e'};">
              ${tx.type === 'debit' ? '−' : '+'}${formatINR(tx.amount || 0)}
            </td>
            <td style="padding:9px 12px;text-align:center;">${typeBadge(tx.type || 'debit')}</td>
          </tr>`;
      }).join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FinSarathi Monthly Statement — ${monthName} ${year}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #0a0f1e;
      color: #e2e8f0;
      padding: 32px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 20px;
      border-bottom: 2px solid rgba(16,185,129,0.4);
      margin-bottom: 28px;
    }
    .brand-name {
      font-size: 26px; font-weight: 800; color: #10b981; letter-spacing: -0.5px;
    }
    .brand-tagline { font-size: 11px; color: #64748b; letter-spacing: 0.8px; margin-top: 4px; }
    .statement-title { font-size: 18px; font-weight: 700; color: #f1f5f9; text-align: right; }
    .statement-period { font-size: 12px; color: #64748b; margin-top: 4px; text-align: right; }
    .generated-badge {
      margin-top: 6px; font-size: 10px; color: #475569;
      background: #1e293b; border: 1px solid #334155;
      border-radius: 20px; padding: 2px 10px; display: inline-block;
    }
    .summary-row {
      display: flex; gap: 14px; margin-bottom: 28px;
    }
    .summary-card {
      flex: 1; background: #1e293b; border-radius: 12px; padding: 16px 20px;
      border: 1px solid #334155;
    }
    .summary-label { font-size: 11px; color: #64748b; font-weight: 600; letter-spacing: 0.5px; text-transform: uppercase; }
    .summary-value { font-size: 20px; font-weight: 800; margin-top: 6px; }
    .val-white { color: #f1f5f9; }
    .val-red   { color: #f43f5e; }
    .val-green { color: #10b981; }
    .account-row { display: flex; gap: 10px; margin-bottom: 24px; flex-wrap: wrap; }
    .account-badge {
      background: #1e293b; border: 1px solid #334155;
      border-radius: 8px; padding: 8px 14px;
      font-size: 12px; color: #94a3b8;
    }
    .account-badge strong { color: #e2e8f0; display: block; font-size: 13px; }
    .table-heading {
      font-size: 13px; font-weight: 700; color: #10b981; letter-spacing: 0.5px;
      text-transform: uppercase; margin-bottom: 10px;
    }
    table { width: 100%; border-collapse: collapse; border: 1px solid #1e293b; }
    thead tr { background: #0d9488; }
    thead th {
      padding: 11px 12px; text-align: left;
      font-size: 11px; font-weight: 700;
      color: #f0fdf4; letter-spacing: 0.6px; text-transform: uppercase;
    }
    thead th:nth-child(4) { text-align: right; }
    thead th:nth-child(5) { text-align: center; }
    tbody tr { border-bottom: 1px solid #1e293b; }
    tbody tr:last-child { border-bottom: none; }
    .footer {
      margin-top: 32px; padding-top: 16px;
      border-top: 1px solid #1e293b;
      display: flex; justify-content: space-between; align-items: center;
    }
    .footer-left { font-size: 11px; color: #475569; }
    .privacy-badge {
      font-size: 10px; color: #10b981;
      background: rgba(16,185,129,0.1);
      border: 1px solid rgba(16,185,129,0.3);
      border-radius: 20px; padding: 3px 12px;
    }
  </style>
</head>
<body>

  <div class="header">
    <div>
      <div class="brand-name">FinSarathi.AI</div>
      <div class="brand-tagline">ZERO-CLOUD · OFFLINE ENCRYPTED · INDIA-FIRST</div>
    </div>
    <div>
      <div class="statement-title">Monthly Statement</div>
      <div class="statement-period">${monthName} ${year}</div>
      <div class="generated-badge">Generated ${generatedAt}</div>
    </div>
  </div>

  <div class="summary-row">
    <div class="summary-card">
      <div class="summary-label">Net Worth Balance</div>
      <div class="summary-value val-white">${formatINR(data.totalBalance || 0)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Spent (${monthName})</div>
      <div class="summary-value val-red">${formatINR(totalDebits)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Received (${monthName})</div>
      <div class="summary-value val-green">${formatINR(totalCredits)}</div>
    </div>
  </div>

  <div class="account-row">
    ${(data.accounts || []).map((acc: any) => `
      <div class="account-badge">
        <strong>${acc.bank_name || 'Account'}</strong>
        ${formatINR(acc.balance || 0)} · ${acc.account_number || ''}
      </div>
    `).join('')}
  </div>

  <div class="table-heading">📋 ${monthName} ${year} Transactions (${monthTxns.length})</div>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Merchant</th>
        <th>Category</th>
        <th style="text-align:right;">Amount</th>
        <th style="text-align:center;">Type</th>
      </tr>
    </thead>
    <tbody>${txRows}</tbody>
  </table>

  <div class="footer">
    <div class="footer-left">
      FinSarathi.AI • v1.0.0 • Data stays 100% on your device<br/>
      This statement is for personal reference only.
    </div>
    <div class="privacy-badge">🔒 Bank-Level Encrypted · Offline</div>
  </div>

</body>
</html>`;
}

/**
 * Main export function.
 * Fetches current month data → renders HTML → prints to PDF → shares natively.
 */
export async function exportMonthlyStatementAsPDF(): Promise<void> {
  try {
    const data = await fetchAllFinanceData();
    const html = buildStatementHTML(data);

    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return;
    }

    const { uri } = await Print.printToFileAsync({ html, base64: false });

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      Alert.alert('PDF Saved', `Your monthly statement has been saved to:\n${uri}`);
      return;
    }

    const now = new Date();
    const month = now.toLocaleString('en-IN', { month: 'long' });
    const year = now.getFullYear();

    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `FinSarathi — ${month} ${year} Statement`,
      UTI: 'com.adobe.pdf',
    });
  } catch (err: any) {
    console.error('[pdfExport] Error:', err);
    Alert.alert('Export Failed', err?.message || 'Could not generate the PDF. Please try again.');
  }
}
