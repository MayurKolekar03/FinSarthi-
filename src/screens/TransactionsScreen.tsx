import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Utensils,
  Zap,
  Car,
  ShoppingCart,
  ShoppingBag,
  HeartPulse,
  Film,
  Building2,
  Wallet,
  X,
  Search,
} from 'lucide-react-native';
import { useTheme, Spacing, Typography, BorderRadius } from '../utils/theme';
import { formatINR, formatFriendlyDate } from '../utils/currency';
import { fetchAllFinanceData } from '../database/seeder';
import { getDB } from '../database/db';
import { Transaction, TransactionCategory, TransactionType } from '../types';
import { predictCategory, mapModelLabelToCategory } from '../utils/mlService';

type FilterType = 'all' | 'credit' | 'debit';

export const TransactionsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Add Transaction Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('debit');
  const [category, setCategory] = useState<TransactionCategory>('Food & Dining');

  const loadTransactions = useCallback(async () => {
    try {
      const data = await fetchAllFinanceData();
      setTransactions(data.transactions);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTransactions();
  };

  const handleAddTransaction = async () => {
    const numAmount = parseFloat(amount);
    if (!merchant.trim() || isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Invalid Input', 'Please enter a valid title and positive amount.');
      return;
    }

    try {
      const predicted = await predictCategory(merchant.trim());
      const resolvedCategory = mapModelLabelToCategory(predicted);

      const db = getDB();
      await db.addTransaction({
        account_id: 'acc_hdfc',
        merchant: merchant.trim(),
        amount: numAmount,
        type: type,
        category: type === 'credit' ? 'Salary & Income' : resolvedCategory,
        date: new Date().toISOString(),
        notes: `Quick Log • FinSarathi (${predicted})`,
      });

      setMerchant('');
      setAmount('');
      setIsModalOpen(false);
      loadTransactions();
    } catch (e) {
      Alert.alert('Error', 'Could not save transaction to database.');
    }
  };

  const filteredTransactions = transactions.filter((tx) => {
    if (filter === 'credit' && tx.type !== 'credit') return false;
    if (filter === 'debit' && tx.type !== 'debit') return false;
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      return (
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getCategoryIcon = (cat: string, txType: TransactionType) => {
    const iconSize = 18;
    if (txType === 'credit') {
      return <Building2 size={iconSize} color="#00B894" />;
    }
    switch (cat) {
      case 'Food & Dining':
        return <Utensils size={iconSize} color="#FFA502" />;
      case 'Utilities & Bills':
        return <Zap size={iconSize} color="#818CF8" />;
      case 'Fuel & Travel':
        return <Car size={iconSize} color="#38BDF8" />;
      case 'Groceries':
        return <ShoppingCart size={iconSize} color="#00B894" />;
      case 'Shopping':
        return <ShoppingBag size={iconSize} color="#EC4899" />;
      case 'Health & Wellness':
        return <HeartPulse size={iconSize} color="#14B8A6" />;
      case 'Entertainment':
        return <Film size={iconSize} color="#A855F7" />;
      default:
        return <Wallet size={iconSize} color="#627D98" />;
    }
  };

  const getCategoryBg = (cat: string, txType: TransactionType) => {
    if (txType === 'credit') return 'rgba(0, 184, 148, 0.15)';
    switch (cat) {
      case 'Food & Dining':
        return 'rgba(255, 165, 2, 0.15)';
      case 'Utilities & Bills':
        return 'rgba(129, 140, 248, 0.15)';
      case 'Fuel & Travel':
        return 'rgba(56, 189, 248, 0.15)';
      case 'Groceries':
        return 'rgba(0, 184, 148, 0.15)';
      case 'Shopping':
        return 'rgba(236, 72, 153, 0.15)';
      case 'Health & Wellness':
        return 'rgba(20, 184, 166, 0.15)';
      case 'Entertainment':
        return 'rgba(168, 85, 247, 0.15)';
      default:
        return 'rgba(138, 155, 176, 0.15)';
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Transactions</Text>
          <Text style={[styles.headerSub, { color: theme.textSecondary }]}>
            {filteredTransactions.length} records found
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => setIsModalOpen(true)}
        >
          <Plus size={18} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs Row */}
      <View style={styles.filtersRow}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setFilter('all')}
          style={[
            styles.filterPill,
            filter === 'all'
              ? { backgroundColor: theme.primary }
              : { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 },
          ]}
        >
          <Text
            style={[
              styles.filterText,
              { color: filter === 'all' ? '#FFFFFF' : theme.textSecondary, fontWeight: filter === 'all' ? '700' : '500' },
            ]}
          >
            All
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setFilter('credit')}
          style={[
            styles.filterPill,
            filter === 'credit'
              ? { backgroundColor: theme.primary }
              : { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 },
          ]}
        >
          <Text
            style={[
              styles.filterText,
              { color: filter === 'credit' ? '#FFFFFF' : theme.textSecondary, fontWeight: filter === 'credit' ? '700' : '500' },
            ]}
          >
            Income
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setFilter('debit')}
          style={[
            styles.filterPill,
            filter === 'debit'
              ? { backgroundColor: theme.primary }
              : { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 },
          ]}
        >
          <Text
            style={[
              styles.filterText,
              { color: filter === 'debit' ? '#FFFFFF' : theme.textSecondary, fontWeight: filter === 'debit' ? '700' : '500' },
            ]}
          >
            Expenses
          </Text>
        </TouchableOpacity>
      </View>

      {/* Transaction List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {filteredTransactions.map((tx) => {
          const isCredit = tx.type === 'credit';
          const iconBg = getCategoryBg(tx.category, tx.type);
          const icon = getCategoryIcon(tx.category, tx.type);

          return (
            <TouchableOpacity
              key={tx.id}
              activeOpacity={0.7}
              onPress={() => {
                Alert.alert(
                  tx.merchant,
                  `Amount: ₹${tx.amount}\nCategory: ${tx.category}\nDate: ${formatFriendlyDate(tx.date)}\nType: ${tx.type.toUpperCase()}\n${tx.notes || ''}`
                );
              }}
              style={[
                styles.txCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.txLeft}>
                <View style={[styles.txIconCircle, { backgroundColor: iconBg }]}>
                  {icon}
                </View>

                <View style={styles.txInfo}>
                  <Text style={[styles.merchantName, { color: theme.text }]} numberOfLines={1}>
                    {tx.merchant}
                  </Text>
                  <Text style={[styles.categorySubtitle, { color: theme.textSecondary }]}>
                    {tx.category} • {formatFriendlyDate(tx.date)}
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.amountText,
                  { color: isCredit ? '#00B894' : '#FF6B6B' },
                ]}
              >
                {isCredit ? `+${formatINR(tx.amount)}` : `-${formatINR(tx.amount)}`}
              </Text>
            </TouchableOpacity>
          );
        })}

        {filteredTransactions.length === 0 && (
          <View style={styles.emptyContainer}>
            <Wallet size={40} color={theme.textMuted} />
            <Text style={[styles.emptyTitle, { color: theme.textSecondary }]}>No transactions found</Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom Floating Action Area */}
      <View style={[styles.fabContainer, { bottom: insets.bottom + 20 }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.fabButton, { backgroundColor: theme.primary }]}
          onPress={() => setIsModalOpen(true)}
        >
          <Plus size={20} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={styles.fabText}>Add Transaction</Text>
        </TouchableOpacity>
      </View>

      {/* Add Transaction Modal */}
      <Modal
        visible={isModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Add Transaction</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Debit / Credit Switch */}
            <View style={[styles.typeSwitchRow, { backgroundColor: isDark ? theme.cardLight : '#F1F5F9' }]}>
              <TouchableOpacity
                onPress={() => setType('debit')}
                style={[
                  styles.typeTab,
                  type === 'debit' && { backgroundColor: '#FF6B6B' },
                ]}
              >
                <Text
                  style={[
                    styles.typeTabText,
                    { color: type === 'debit' ? '#FFFFFF' : theme.textSecondary, fontWeight: type === 'debit' ? '700' : '500' },
                  ]}
                >
                  Expense (Debit)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setType('credit')}
                style={[
                  styles.typeTab,
                  type === 'credit' && { backgroundColor: theme.primary },
                ]}
              >
                <Text
                  style={[
                    styles.typeTabText,
                    { color: type === 'credit' ? '#FFFFFF' : theme.textSecondary, fontWeight: type === 'credit' ? '700' : '500' },
                  ]}
                >
                  Income (Credit)
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputHeading, { color: theme.textSecondary }]}>Merchant / Title</Text>
            <TextInput
              style={[styles.input, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. Starbucks, Swiggy, Salary"
              placeholderTextColor={theme.textMuted}
              value={merchant}
              onChangeText={setMerchant}
            />

            <Text style={[styles.inputHeading, { color: theme.textSecondary }]}>Amount (₹)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. 500"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.submitButton, { backgroundColor: theme.primary }]}
              onPress={handleAddTransaction}
            >
              <Text style={styles.submitButtonText}>Save Transaction</Text>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  filtersRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    gap: 10,
    marginBottom: Spacing.md,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
  },
  filterText: {
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    gap: 10,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: Spacing.sm,
  },
  txIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txInfo: {
    flex: 1,
  },
  merchantName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  categorySubtitle: {
    fontSize: 12,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 14,
  },
  fabContainer: {
    position: 'absolute',
    alignSelf: 'center',
  },
  fabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: BorderRadius.full,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
    padding: Spacing.xl,
    borderWidth: 1,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  typeSwitchRow: {
    flexDirection: 'row',
    borderRadius: BorderRadius.full,
    padding: 3,
  },
  typeTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
  },
  typeTabText: {
    fontSize: 13,
  },
  inputHeading: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    height: 46,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    fontSize: 14,
  },
  submitButton: {
    height: 48,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});

