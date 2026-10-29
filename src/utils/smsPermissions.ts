import { PermissionsAndroid, Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SMS_PERMISSION_REQUESTED_KEY = '@finsarathi_sms_permission_requested';

/**
 * Requests READ_SMS and RECEIVE_SMS permissions on Android using PermissionsAndroid.
 * Displays a courteous explanation if permissions are denied.
 *
 * @param force If true, prompts even if already requested before.
 * @returns boolean indicating whether SMS permissions were granted.
 */
export async function requestSMSPermissions(force: boolean = false): Promise<boolean> {
  // SMS permissions are only relevant on Android
  if (Platform.OS !== 'android') {
    return true;
  }

  try {
    // Check if permissions are already granted
    const hasReadPermission = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.READ_SMS
    );
    const hasReceivePermission = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECEIVE_SMS
    );

    if (hasReadPermission && hasReceivePermission) {
      return true;
    }

    // Check if this is the first time prompting unless forced
    if (!force) {
      const alreadyPrompted = await AsyncStorage.getItem(SMS_PERMISSION_REQUESTED_KEY);
      if (alreadyPrompted === 'true') {
        // User already responded on previous launch
        return false;
      }
    }

    // Mark that we have prompted the user
    await AsyncStorage.setItem(SMS_PERMISSION_REQUESTED_KEY, 'true');

    // Request permissions at runtime
    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
    ]);

    const readGranted =
      results[PermissionsAndroid.PERMISSIONS.READ_SMS] ===
      PermissionsAndroid.RESULTS.GRANTED;
    const receiveGranted =
      results[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] ===
      PermissionsAndroid.RESULTS.GRANTED;

    if (readGranted && receiveGranted) {
      return true;
    }

    // Polite fallback alert if denied
    Alert.alert(
      'SMS Access Needed',
      'FinSarathi needs SMS access to automatically track your expenses securely on-device. All transaction parsing runs 100% locally with zero cloud upload.',
      [
        { text: 'Not Now', style: 'cancel' },
        {
          text: 'Grant Permission',
          onPress: () => {
            requestSMSPermissions(true);
          },
        },
      ]
    );

    return false;
  } catch (error) {
    console.warn('[smsPermissions] Error requesting SMS permissions:', error);
    return false;
  }
}

