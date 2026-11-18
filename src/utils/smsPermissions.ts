import { PermissionsAndroid, Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SMS_PERMISSION_REQUESTED_KEY = '@finsarathi_sms_permission_requested';

/**
 * Requests only READ_SMS permission on Android.
 * RECEIVE_SMS is intentionally NOT requested — it causes Google Play Protect
 * to silently quarantine incoming bank/OTP shortcode messages on sideloaded APKs.
 * Instead, FinSarathi uses an App-Open Batch Sync model (reads inbox on launch).
 *
 * @param force If true, re-prompts even if already requested before.
 * @returns boolean indicating whether READ_SMS permission was granted.
 */
export async function requestSMSPermissions(force: boolean = false): Promise<boolean> {
  // SMS permissions are only relevant on Android
  if (Platform.OS !== 'android') {
    return true;
  }

  try {
    // Check if READ_SMS is already granted
    const hasReadPermission = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.READ_SMS
    );

    if (hasReadPermission) {
      return true;
    }

    // Check if this is the first time prompting (unless forced)
    if (!force) {
      const alreadyPrompted = await AsyncStorage.getItem(SMS_PERMISSION_REQUESTED_KEY);
      if (alreadyPrompted === 'true') {
        return false;
      }
    }

    // Mark that we have prompted the user
    await AsyncStorage.setItem(SMS_PERMISSION_REQUESTED_KEY, 'true');

    // Request only READ_SMS at runtime
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      {
        title: 'FinSarathi Needs SMS Access',
        message:
          'FinSarathi reads your bank SMS messages to automatically log transactions ' +
          '— 100% on-device, zero data ever leaves your phone.',
        buttonNeutral: 'Ask Later',
        buttonNegative: 'Not Now',
        buttonPositive: 'Allow',
      }
    );

    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      return true;
    }

    // Polite fallback if denied
    Alert.alert(
      'SMS Access Needed',
      'FinSarathi needs SMS read access to automatically detect and log your bank transactions. ' +
        'All parsing happens 100% locally — no data leaves your device.',
      [
        { text: 'Not Now', style: 'cancel' },
        {
          text: 'Grant Access',
          onPress: () => requestSMSPermissions(true),
        },
      ]
    );

    return false;
  } catch (error) {
    console.warn('[smsPermissions] Error requesting READ_SMS permission:', error);
    return false;
  }
}
