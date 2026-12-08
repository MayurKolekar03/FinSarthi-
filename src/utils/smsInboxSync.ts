/**
 * ============================================================================
 *  smsInboxSync.ts — FinSarathi.AI App-Open SMS Batch Sync
 *  Author: FinSarathi Edge AI & Mobile Systems Team
 *
 *  Purpose:
 *    Implements the "App-Open Sync" pattern for safe, permission-compliant
 *    automatic bank transaction detection.
 *
 *  How It Works:
 *    1. On app launch / pull-to-refresh / Sync button tap, queries Android SMS
 *       inbox (content://sms/inbox) via native module (expo-sms-reader).
 *    2. Only processes messages received AFTER the last sync timestamp
 *       (stored in AsyncStorage as @finsarathi_last_sms_sync).
 *    3. Each message passes through the 3-gate TRAI DLT validator.
 *    4. Valid bank SMS flows through the regex extraction & SetFit ONNX pipeline.
 *    5. Results are persisted to local SQLite — zero cloud upload.
 * ============================================================================
 */

import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseAndProcessSMS } from './smsParser';
import { getSmsList, RawSmsItem } from '../../modules/expo-sms-reader';

// ─────────────────────────────────────────────────────────────────────────────
// STORAGE KEY — last sync timestamp (ms since epoch)
// ─────────────────────────────────────────────────────────────────────────────
const LAST_SMS_SYNC_KEY = '@finsarathi_last_sms_sync';

// ─────────────────────────────────────────────────────────────────────────────
// SYNC RESULT TYPE
// ─────────────────────────────────────────────────────────────────────────────
export interface SMSSyncResult {
  /** Number of new bank SMS messages found in the inbox */
  found: number;
  /** Number of transactions successfully parsed and saved to SQLite */
  saved: number;
  /** Number of messages that failed TRAI validation (filtered out) */
  skipped: number;
  /** Array of saved merchant names for user notification */
  savedMerchants: string[];
  /** Error message if the sync failed entirely */
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// GET / SET last sync timestamp
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the timestamp of the last successful SMS sync.
 * Defaults to 14 days ago on first run to catch recent transactions.
 */
export async function getLastSyncTimestamp(): Promise<number> {
  try {
    const stored = await AsyncStorage.getItem(LAST_SMS_SYNC_KEY);
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }
    // Default: scan last 14 days on first launch
    return Date.now() - 14 * 24 * 60 * 60 * 1000;
  } catch {
    return Date.now() - 14 * 24 * 60 * 60 * 1000;
  }
}

/**
 * Persists the current time as the last sync timestamp.
 */
export async function setLastSyncTimestamp(ts: number = Date.now()): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_SMS_SYNC_KEY, ts.toString());
  } catch (err) {
    console.warn('[smsInboxSync] Failed to save sync timestamp:', err);
  }
}

/**
 * Resets the sync timestamp so the next sync will re-scan the past N days.
 * @param daysBack Number of days to look back (default: 30)
 */
export async function resetSMSSyncTimestamp(daysBack: number = 30): Promise<void> {
  try {
    const ts = Date.now() - daysBack * 24 * 60 * 60 * 1000;
    await AsyncStorage.setItem(LAST_SMS_SYNC_KEY, ts.toString());
    console.log(`[smsInboxSync] Reset sync timestamp to ${daysBack} days ago.`);
  } catch (err) {
    console.warn('[smsInboxSync] Failed to reset sync timestamp:', err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PRIMARY EXPORT — syncBankSMSInbox
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Main entry point for App-Open SMS Batch Sync.
 *
 * Call this:
 *  - On DashboardScreen mount (useEffect)
 *  - On pull-to-refresh
 *  - When user taps "Sync SMS"
 *
 * Pipeline:
 *   Native Inbox Query (date > lastSync)
 *     → TRAI DLT Validator (Gate 1, 2, 3)
 *     → Entity Regex Extractor (Amount, Merchant, Type)
 *     → SetFit ONNX Edge Categorizer
 *     → Local SQLite Transaction (INSERT)
 *     → Update lastSyncTimestamp
 *
 * @param defaultAccountId - SQLite account_id to associate transactions with
 * @returns SMSSyncResult object with counts and merchant names
 */
export async function syncBankSMSInbox(
  defaultAccountId: string = 'acc_hdfc'
): Promise<SMSSyncResult> {
  const result: SMSSyncResult = {
    found: 0,
    saved: 0,
    skipped: 0,
    savedMerchants: [],
  };

  if (Platform.OS !== 'android') {
    return result;
  }

  try {
    // 1. Verify READ_SMS permission
    const hasPermission = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.READ_SMS
    );

    if (!hasPermission) {
      console.log('[smsInboxSync] READ_SMS permission not yet granted. Skipping sync.');
      return { ...result, error: 'PERMISSION_NOT_GRANTED' };
    }

    // 2. Determine time range
    const lastSync = await getLastSyncTimestamp();
    console.log(
      `[smsInboxSync] Querying native inbox since: ${new Date(lastSync).toLocaleString('en-IN')}`
    );

    // 3. Query native Android inbox via ExpoSmsReader
    const rawMessages: RawSmsItem[] = await getSmsList(lastSync, 100);
    result.found = rawMessages.length;

    if (rawMessages.length === 0) {
      console.log('[smsInboxSync] No messages found since last sync.');
      await setLastSyncTimestamp();
      return result;
    }

    console.log(`[smsInboxSync] Retrieved ${rawMessages.length} candidate messages from native inbox.`);

    // 4. Process each message through the TRAI DLT → SetFit ONNX → SQLite pipeline
    for (const sms of rawMessages) {
      const sender = (sms.address || '').trim();
      const body = (sms.body || '').trim();

      if (!sender || !body) {
        result.skipped++;
        continue;
      }

      try {
        const parseResult = await parseAndProcessSMS(sender, body, defaultAccountId);

        if (parseResult.success && parseResult.extracted) {
          result.saved++;
          result.savedMerchants.push(parseResult.extracted.merchant);
          console.log(
            `[smsInboxSync] ✅ Saved transaction: ${parseResult.extracted.merchant} ` +
            `₹${parseResult.extracted.amount} (${parseResult.extracted.uiCategory})`
          );
        } else {
          result.skipped++;
          console.log(
            `[smsInboxSync] ⏭ Skipped message from "${sender}": ${parseResult.error || 'Non-financial or invalid format'}`
          );
        }
      } catch (msgErr) {
        result.skipped++;
        console.warn(`[smsInboxSync] Failed processing message from ${sender}:`, msgErr);
      }
    }

    // 5. Update sync timestamp to now
    await setLastSyncTimestamp();

    console.log(
      `[smsInboxSync] Sync completed: ${result.saved} saved to SQLite, ${result.skipped} filtered out.`
    );
    return result;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn('[smsInboxSync] Sync failed with error:', errorMsg);
    return { ...result, error: errorMsg };
  }
}
