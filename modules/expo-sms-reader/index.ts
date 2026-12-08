import { requireNativeModule } from 'expo-modules-core';

export interface RawSmsItem {
  _id: string;
  address: string;
  body: string;
  date: number;
}

let nativeModule: any = null;
try {
  nativeModule = requireNativeModule('ExpoSmsReader');
} catch (e) {
  // Gracefully handle web or development environments where native module is unavailable
  nativeModule = null;
}

/**
 * Retrieves SMS messages from the Android inbox received after minDate.
 *
 * @param minDate Timestamp in milliseconds (epoch ms). Messages received after this are returned.
 * @param maxCount Maximum number of messages to return (default 100).
 * @returns Array of RawSmsItem objects.
 */
export async function getSmsList(minDate: number = 0, maxCount: number = 100): Promise<RawSmsItem[]> {
  if (!nativeModule || typeof nativeModule.getSmsList !== 'function') {
    return [];
  }
  try {
    const list = await nativeModule.getSmsList(minDate, maxCount);
    return Array.isArray(list) ? list : [];
  } catch (err) {
    console.warn('[ExpoSmsReader] getSmsList failed:', err);
    return [];
  }
}
