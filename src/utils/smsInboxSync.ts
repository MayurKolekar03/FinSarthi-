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
 *    1. On every app launch / pull-to-refresh, read SMS inbox via
 *       Android ContentProvider (content://sms/inbox) using NativeModules.
 *    2. Only process messages received AFTER the last sync timestamp
 *       (stored in AsyncStorage as @finsarathi_last_sms_sync).
 *    3. Each message passes through the 3-gate TRAI DLT validator.
 *    4. Valid bank SMS flows through the existing parsing & ONNX pipeline.
 *    5. Results are persisted to local SQLite — zero cloud upload.
 *
 *  Why NOT RECEIVE_SMS:
 *    RECEIVE_SMS triggers Google Play Protect's Enhanced Fraud Protection
 *    on sideloaded APKs, silently quarantining bank SMS shortcodes.
 *    READ_SMS + App-Open Sync avoids this completely.
 * ============================================================================
 */

import {
  NativeModules,
  NativeEventEmitter,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseAndProcessSMS } from './smsParser';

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
// RAW SMS MESSAGE TYPE (from Android ContentProvider)
// ─────────────────────────────────────────────────────────────────────────────
interface RawSmsMessage {
  _id: string;
  address: string;   // Sender ID (e.g. "AD-HDFCBK-T")
  body: string;      // SMS body text
  date: string;      // Timestamp in milliseconds (as string)
  date_sent: string;
  read: string;      // "0" = unread, "1" = read
  type: string;      // "1" = inbox
}

// ─────────────────────────────────────────────────────────────────────────────
// ANDROID SMS READER — wraps the native ContentResolver
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads SMS messages from Android's inbox ContentProvider.
 * Uses React Native's NativeModules bridge to call Java's ContentResolver.
 * Falls back gracefully if native module is unavailable.
 *
 * @param minDate - Only return SMS received after this timestamp (ms)
 * @returns Array of raw SMS message objects
 */
async function readSMSInbox(minDate: number): Promise<RawSmsMessage[]> {
  if (Platform.OS !== 'android') {
    return [];
  }

  // Check READ_SMS permission before attempting inbox access
  const hasPermission = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.READ_SMS
  );

  if (!hasPermission) {
    console.log('[smsInboxSync] READ_SMS permission not granted. Skipping sync.');
    return [];
  }

  return new Promise((resolve) => {
    try {
      // react-native-get-sms-android exposes SmsAndroid module
      const SmsAndroid = NativeModules.SmsAndroid;

      if (!SmsAndroid || typeof SmsAndroid.list !== 'function') {
        console.warn(
          '[smsInboxSync] SmsAndroid native module not available. ' +
          'Ensure react-native-get-sms-android is linked and the APK is rebuilt.'
        );
        resolve([]);
        return;
      }

      const filter = JSON.stringify({
        box: 'inbox',
        minDate: minDate,
        maxDate: Date.now(),
        indexFrom: 0,
        maxCount: 100,
      });

      SmsAndroid.list(
        filter,
        (error: string) => {
          console.warn('[smsInboxSync] Failed to read SMS inbox:', error);
          resolve([]);
        },
        (_count: number, smsList: string) => {
          try {
            const messages: RawSmsMessage[] = JSON.parse(smsList);
            resolve(Array.isArray(messages) ? messages : []);
          } catch (parseErr) {
            console.warn('[smsInboxSync] Failed to parse SMS list JSON:', parseErr);
            resolve([]);
          }
        }
      );
    } catch (err) {
      console.warn('[smsInboxSync] Unexpected error reading inbox:', err);
      resolve([]);
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// GET / SET last sync timestamp
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the timestamp of the last successful SMS sync.
 * Defaults to 7 days ago on first run to catch recent transactions.
 */
async function getLastSyncTimestamp(): Promise<number> {
  try {
    const stored = await AsyncStorage.getItem(LAST_SMS_SYNC_KEY);
    if (stored) {
      return parseInt(stored, 10);
    }
    // Default: scan last 7 days on first launch
    return Date.now() - 7 * 24 * 60 * 60 * 1000;
  } catch {
    return Date.now() - 7 * 24 * 60 * 60 * 1000;
  }
}

/**
 * Persists the current time as the last sync timestamp.
 */
async function setLastSyncTimestamp(): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_SMS_SYNC_KEY, Date.now().toString());
  } catch (err) {
    console.warn('[smsInboxSync] Failed to save sync timestamp:', err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// RESET sync timestamp (useful for testing / "re-scan all" feature)
// ─────────────────────────────────────────────────────────────────────────────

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
 *  - After READ_SMS permission is granted
 *
 * Flow:
 *   READ Inbox (since last sync)
 *     → TRAI DLT Validator (Gate 1, 2, 3)
 *     → Regex Amount/Merchant Extractor
 *     → SetFit ONNX Edge Categorizer
 *     → SQLite Parameterized INSERT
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
    const lastSync = await getLastSyncTimestamp();
    console.log(
      `[smsInboxSync] Scanning inbox since ${new Date(lastSync).toLocaleString('en-IN')}`
    );

    const messages = await readSMSInbox(lastSync);
    result.found = messages.length;

    if (messages.length === 0) {
      console.log('[smsInboxSync] No new messages found since last sync.');
      await setLastSyncTimestamp();
      return result;
    }

    console.log(`[smsInboxSync] Found ${messages.length} new messages. Processing...`);

    // Process each message through the TRAI → ONNX → SQLite pipeline
    for (const sms of messages) {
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
            `[smsInboxSync] ✅ Saved: ${parseResult.extracted.merchant} ` +
            `₹${parseResult.extracted.amount} → [${parseResult.extracted.uiCategory}]`
          );
        } else {
          result.skipped++;
          console.log(
            `[smsInboxSync] ⏭ Skipped (${sender}): ${parseResult.error || 'Not a bank transaction'}`
          );
        }
      } catch (msgErr) {
        result.skipped++;
        console.warn(`[smsInboxSync] Error processing message from ${sender}:`, msgErr);
      }
    }

    // Update the sync timestamp AFTER processing all messages
    await setLastSyncTimestamp();

    console.log(
      `[smsInboxSync] Sync complete: ${result.saved} saved, ${result.skipped} skipped.`
    );
    return result;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn('[smsInboxSync] Sync failed with error:', errorMsg);
    return { ...result, error: errorMsg };
  }
}
