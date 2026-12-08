import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Header } from '../components/Header';
import { NetWorthCard } from '../components/NetWorthCard';
import { SpendingChart } from '../components/SpendingChart';
import { TransactionItem } from '../components/TransactionItem';
import { useTheme, Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { fetchAllFinanceData } from '../database/seeder';
import { getDB } from '../database/db';
import { Account, Transaction, SupportedLanguage, TransactionCategory } from '../types';
import { predictCategory, mapModelLabelToCategory } from '../utils/mlService';
import { parseAndProcessSMS } from '../utils/smsParser';
import { syncBankSMSInbox, resetSMSSyncTimestamp } from '../utils/smsInboxSync';
import { requestSMSPermissions } from '../utils/smsPermissions';
import { useLanguage } from '../context/LanguageContext';
import { Plus, X, ArrowUpDown, ChevronRight, Check, Sparkles, Inbox } from 'lucide-react-native';

export const DashboardScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { theme, isDark } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [totalBalance, setTotalBalance] = useState<number>(0);
  const [mtdSpending, setMtdSpending] = useState<number>(0);
  const [categoryExpenses, setCategoryExpenses] = useState<Record<string, number>>({});

  // SMS Inbox Sync State
  const [smsSyncing, setSmsSyncing] = useState<boolean>(false);
  const [lastSyncResult, setLastSyncResult] = useState<{ saved: number; ts: Date } | null>(null);

  // Quick Log Modal State
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [merchantInput, setMerchantInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<TransactionCategory>('Food & Dining');
  const [selectedAccountId, setSelectedAccountId] = useState('acc_hdfc');
  const [typeInput, setTypeInput] = useState<'debit' | 'credit'>('debit');

  // SMS Simulation State
  const [isSmsModalVisible, setIsSmsModalVisible] = useState(false);
  const [customSmsSender, setCustomSmsSender] = useState('AD-HDFCBK-T');
  const [customSmsBody, setCustomSmsBody] = useState('Your HDFC Bank a/c XX1234 is debited for INR 450.00 at Sharma Tea Stall on 12-Oct-26.');

  const loadData = useCallback(async () => {
    try {
      const data = await fetchAllFinanceData();
      setAccounts(data.accounts);
      setTransactions(data.transactions);
      setTotalBalance(data.totalBalance);
      setMtdSpending(data.mtdSpending);
      setCategoryExpenses(data.categoryExpenses);
    } catch (e) {
      console.error('Error fetching finance data:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  /**
   * App-Open SMS Batch Sync — reads bank SMS inbox since last sync,
   * runs each message through TRAI validator → ONNX → SQLite pipeline.
   * No RECEIVE_SMS permission needed; uses READ_SMS only.
   */
  const runSMSInboxSync = useCallback(
    async (isManual: boolean = false) => {
      if (smsSyncing) return;
      setSmsSyncing(true);
      try {
        let result = await syncBankSMSInbox(selectedAccountId);

        // If permission wasn't granted yet and user triggered it manually, prompt now
        if (result.error === 'PERMISSION_NOT_GRANTED') {
          const granted = await requestSMSPermissions(true);
          if (granted) {
            result = await syncBankSMSInbox(selectedAccountId);
          } else {
            if (isManual) {
              Alert.alert(
                'Permission Required',
                'SMS read access is needed to scan your banking transactions. Please enable SMS permissions in your device settings.'
              );
            }
            return;
          }
        }

        if (result.saved > 0) {
          setLastSyncResult({ saved: result.saved, ts: new Date() });
          await loadData();
          Alert.alert(
            '📩 Transactions Auto-Detected!',
            `${result.saved} new bank transaction${result.saved > 1 ? 's' : ''} found in your SMS inbox and saved to your offline ledger:\n\n` +
              result.savedMerchants.map((m) => `• ${m}`).join('\n'),
            [{ text: 'View All', style: 'default' }]
          );
        } else if (result.error) {
          console.warn('[Dashboard] SMS sync error:', result.error);
          if (isManual) {
            Alert.alert('Sync Status', `Could not complete SMS sync: ${result.error}`);
          }
        } else {
          console.log(
            `[Dashboard] SMS sync: ${result.found} messages scanned, ${result.skipped} skipped, 0 new transactions.`
          );
          if (isManual) {
            Alert.alert(
              'Inbox Up to Date',
              `Scanned your recent SMS inbox. No new bank transactions found since last sync.`
            );
          }
        }
      } catch (err) {
        console.warn('[Dashboard] SMS sync failed:', err);
        if (isManual) {
          Alert.alert('Sync Error', 'An unexpected error occurred while reading the SMS inbox.');
        }
      } finally {
        setSmsSyncing(false);
      }
    },
    [smsSyncing, selectedAccountId, loadData]
  );

  useEffect(() => {
    // On mount: load SQLite data first, then run silent SMS inbox sync
    loadData().then(() => {
      runSMSInboxSync();
    });
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const onRefresh = () => {
    setRefreshing(true);
    // Pull-to-refresh triggers both data reload AND fresh SMS sync
    loadData();
    runSMSInboxSync();
  };

  const handleCreateTransaction = async () => {
    const numAmount = parseFloat(amountInput);
    if (!merchantInput.trim() || isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Invalid Entry', 'Please enter a valid merchant name and positive amount.');
      return;
    }

    try {
      const predictedLabel = await predictCategory(merchantInput.trim());
      const resolvedCategory = mapModelLabelToCategory(predictedLabel);

      const db = getDB();
      await db.addTransaction({
        account_id: selectedAccountId,
        amount: numAmount,
        merchant: merchantInput.trim(),
        category: resolvedCategory,
        type: typeInput,
        date: new Date().toISOString(),
        notes: `Manual Log • Edge ONNX (${predictedLabel})`,
      });

      setIsModalVisible(false);
      setMerchantInput('');
      setAmountInput('');
      loadData();
    } catch (err) {
      console.error('Failed to add transaction:', err);
      Alert.alert('Error', 'Could not record transaction to offline ledger.');
    }
  };

  const handleSimulateSms = async () => {
    if (!customSmsBody.trim()) {
      Alert.alert('Invalid Body', 'Please enter an SMS text to simulate.');
      return;
    }

    try {
      const res = await parseAndProcessSMS(customSmsSender, customSmsBody.trim(), selectedAccountId);
      if (res.success && res.extracted) {
        setIsSmsModalVisible(false);
        loadData();
        Alert.alert(
          '⚡ SMS Parsed & Categorized!',
          `TRAI Header: ${customSmsSender}\nMerchant: ${res.extracted.merchant}\nAmount: ₹${res.extracted.amount}\nCategory: ${res.extracted.uiCategory} (Edge ONNX)\nType: ${res.extracted.type.toUpperCase()}\n\nPersisted to local SQLite ledger.`
        );
      } else {
        Alert.alert('SMS Validation Gate', res.error || 'SMS failed validation or no amount found.');
      }
    } catch (err) {
      console.error('Error logging simulated SMS:', err);
      Alert.alert('Error', 'Failed to process SMS.');
    }
  };

  const availableCategories: TransactionCategory[] = [
    'Food & Dining',
    'Groceries',
    'Fuel & Travel',
    'Utilities & Bills',
    'Shopping',
    'Salary & Income',
    'Health & Wellness',
    'Entertainment',
    'Other',
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Header with Multilingual Chip */}
        <Header
          userName="Mayur"
          activeLanguage={language}
          onLanguageChange={setLanguage}
          onNotificationPress={() => Alert.alert('Notifications', 'No new alerts. Your ledger is fully synchronized.')}
        />

        {/* Net Worth Card */}
        <NetWorthCard
          totalBalance={totalBalance}
          mtdSpending={mtdSpending}
          onAddTransaction={() => setIsModalVisible(true)}
          onViewDetails={() => navigation.navigate('Transactions')}
          onAskAI={() => navigation.navigate('Chat')}
          onQuickAction={(action) => {
            if (action === 'budget') {
              navigation.navigate('Budget');
            } else if (action === 'details') {
              navigation.navigate('Transactions');
            }
          }}
        />

        {/* Category Spending Donut Chart */}
        <SpendingChart categoryExpenses={categoryExpenses} />

        {/* SMS Inbox Sync Banner — shows when new transactions were auto-detected */}
        {lastSyncResult && lastSyncResult.saved > 0 && (
          <View style={[styles.syncBanner, { backgroundColor: isDark ? 'rgba(0, 184, 148, 0.12)' : '#E6F8F3', borderColor: 'rgba(0, 184, 148, 0.4)' }]}>
            <View style={styles.syncBannerDot} />
            <Text style={[styles.syncBannerText, { color: theme.primary }]}>
              📩 {lastSyncResult.saved} new transaction{lastSyncResult.saved > 1 ? 's' : ''} auto-detected from SMS inbox
            </Text>
          </View>
        )}

        {/* Recent Transactions List Header */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('recentTransactions')}</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
              {t('privacyGuard')} • {transactions.length}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[
                styles.filterChip,
                {
                  backgroundColor: isDark ? 'rgba(0, 184, 148, 0.15)' : '#E6F8F3',
                  borderColor: 'rgba(0, 184, 148, 0.4)',
                },
              ]}
              onPress={() => setIsSmsModalVisible(true)}
            >
              <Sparkles size={12} color={theme.primary} />
              <Text style={[styles.filterChipText, { color: theme.primary, fontWeight: '700' }]}>{t('testSmsAi')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterChip,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => {
                onRefresh();
                runSMSInboxSync(true);
              }}
            >
              <ArrowUpDown size={12} color={smsSyncing ? theme.primary : theme.primary} />
              <Text style={[styles.filterChipText, { color: theme.textSecondary }]}>
                {smsSyncing ? 'Syncing…' : 'Sync SMS'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transactions List */}
        {transactions.slice(0, 8).map((tx) => (
          <TransactionItem
            key={tx.id}
            transaction={tx}
            onPress={() => {
              Alert.alert(
                tx.merchant,
                `Amount: ₹${tx.amount}\nCategory: ${tx.category}\nAccount: ${tx.account_name || tx.account_id}\nNotes: ${tx.notes || 'None'}`
              );
            }}
          />
        ))}
      </ScrollView>

      {/* Quick Add Transaction Modal */}
      <Modal
        visible={isModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Quick Expense / Income Log</Text>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Type selector (Debit vs Credit) */}
            <View style={styles.typeSelectorRow}>
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  { backgroundColor: isDark ? theme.cardLight : '#F1F5F9' },
                  typeInput === 'debit' && styles.typeButtonDebitActive,
                ]}
                onPress={() => setTypeInput('debit')}
              >
                <Text
                  style={[
                    styles.typeText,
                    { color: typeInput === 'debit' ? '#FFFFFF' : theme.textSecondary },
                    typeInput === 'debit' && styles.typeTextActive,
                  ]}
                >
                  Debit (Spend)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  { backgroundColor: isDark ? theme.cardLight : '#F1F5F9' },
                  typeInput === 'credit' && styles.typeButtonCreditActive,
                ]}
                onPress={() => setTypeInput('credit')}
              >
                <Text
                  style={[
                    styles.typeText,
                    { color: typeInput === 'credit' ? '#FFFFFF' : theme.textSecondary },
                    typeInput === 'credit' && styles.typeTextActive,
                  ]}
                >
                  Credit (Income)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Merchant Input */}
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Merchant / Title</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. Swiggy, DMart, Petrol"
              placeholderTextColor={theme.textMuted}
              value={merchantInput}
              onChangeText={setMerchantInput}
            />

            {/* Amount Input */}
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Amount (₹ INR)</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. 450"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={amountInput}
              onChangeText={setAmountInput}
            />

            {/* Account Selector */}
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Select Account</Text>
            <View style={styles.accountChoiceRow}>
              {accounts.map((acc) => {
                const isSelected = selectedAccountId === acc.id;
                return (
                  <TouchableOpacity
                    key={acc.id}
                    style={[
                      styles.accountChoiceChip,
                      { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', borderColor: theme.border },
                      isSelected && { borderColor: theme.primary, backgroundColor: isDark ? 'rgba(0, 184, 148, 0.15)' : '#E6F8F3' },
                    ]}
                    onPress={() => setSelectedAccountId(acc.id)}
                  >
                    <Text
                      style={[
                        styles.accountChoiceText,
                        { color: isSelected ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      {acc.bank_name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Category Selector */}
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScroll}
            >
              {availableCategories.map((cat) => {
                const isSelected = categoryInput === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryChip,
                      { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', borderColor: theme.border },
                      isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                    ]}
                    onPress={() => setCategoryInput(cat)}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        { color: isSelected ? '#FFFFFF' : theme.textSecondary, fontWeight: isSelected ? '700' : '500' },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
              onPress={handleCreateTransaction}
            >
              <Check size={18} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>Add To Local Ledger</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* SMS Simulation Modal */}
      <Modal
        visible={isSmsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsSmsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Sparkles size={18} color={theme.primary} />
                <Text style={[styles.modalTitle, { color: theme.text }]}>Simulate Bank SMS</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsSmsModalVisible(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>SMS Sender Header</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. AD-HDFCBK-T"
              placeholderTextColor={theme.textMuted}
              value={customSmsSender}
              onChangeText={setCustomSmsSender}
            />

            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>SMS Text Body</Text>
            <TextInput
              style={[
                styles.modalInput,
                { height: 80, textAlignVertical: 'top', backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border },
              ]}
              multiline
              placeholder="Paste raw bank alert SMS..."
              placeholderTextColor={theme.textMuted}
              value={customSmsBody}
              onChangeText={setCustomSmsBody}
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
              onPress={handleSimulateSms}
            >
              <Sparkles size={18} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>Parse & Categorize (Edge AI)</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.lg,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: Typography.xs,
    fontWeight: '500',
    marginTop: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: Typography.xs,
    fontWeight: '600',
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    marginBottom: 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: 8,
  },
  syncBannerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#00B894',
  },
  syncBannerText: {
    fontSize: Typography.xs,
    fontWeight: '600',
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
    padding: Spacing.xl,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    fontSize: Typography.lg,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: Spacing.md,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  typeButtonDebitActive: {
    backgroundColor: '#FF6B6B',
  },
  typeButtonCreditActive: {
    backgroundColor: '#00B894',
  },
  typeText: {
    fontSize: Typography.sm,
    fontWeight: '600',
  },
  typeTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: Typography.xs,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 6,
  },
  modalInput: {
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: Typography.md,
    borderWidth: 1,
    marginBottom: Spacing.xs,
  },
  accountChoiceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.xs,
  },
  accountChoiceChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  accountChoiceText: {
    fontSize: 11,
    fontWeight: '600',
  },
  categoryScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: Typography.xs,
    fontWeight: '600',
  },
  submitBtn: {
    borderRadius: BorderRadius.xl,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xl,
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: Typography.md,
    fontWeight: '700',
  },
});
