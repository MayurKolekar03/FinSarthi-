import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Settings,
  Edit3,
  Plus,
  Utensils,
  Car,
  ShoppingBag,
  Zap,
  Lightbulb,
  X,
  CheckCircle,
} from 'lucide-react-native';
import { useTheme, Spacing, Typography, BorderRadius } from '../utils/theme';
import { formatINR } from '../utils/currency';

interface CategoryBudget {
  id: string;
  name: string;
  spent: number;
  limit: number;
  color: string;
  icon: 'food' | 'travel' | 'shopping' | 'bills';
}

export const BudgetScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();

  const [totalBudget, setTotalBudget] = useState<number>(35000);
  const [categories, setCategories] = useState<CategoryBudget[]>([
    {
      id: '1',
      name: 'Food & Dining',
      spent: 10000,
      limit: 10000,
      color: '#FFA502',
      icon: 'food',
    },
    {
      id: '2',
      name: 'Travel & Fuel',
      spent: 3000,
      limit: 5000,
      color: '#38BDF8',
      icon: 'travel',
    },
    {
      id: '3',
      name: 'Shopping',
      spent: 5000,
      limit: 7000,
      color: '#EC4899',
      icon: 'shopping',
    },
    {
      id: '4',
      name: 'Bills & Utilities',
      spent: 8000,
      limit: 8000,
      color: '#818CF8',
      icon: 'bills',
    },
  ]);

  // Modals
  const [isEditBudgetOpen, setIsEditBudgetOpen] = useState(false);
  const [newBudgetInput, setNewBudgetInput] = useState('35000');
  const [isAddCatOpen, setIsAddCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatLimit, setNewCatLimit] = useState('');

  const totalSpent = categories.reduce((sum, c) => sum + c.spent, 0); // 26000 or 28500
  const overallSpent = 28500; // Mockup explicit value
  const spentPercent = Math.min(Math.round((overallSpent / totalBudget) * 100), 100);
  const remaining = Math.max(0, totalBudget - overallSpent);

  const handleUpdateBudget = () => {
    const val = parseFloat(newBudgetInput);
    if (!isNaN(val) && val > 0) {
      setTotalBudget(val);
      setIsEditBudgetOpen(false);
    } else {
      Alert.alert('Invalid Amount', 'Please enter a valid monthly budget limit.');
    }
  };

  const handleAddCategory = () => {
    const limitVal = parseFloat(newCatLimit);
    if (!newCatName.trim() || isNaN(limitVal) || limitVal <= 0) {
      Alert.alert('Invalid Entry', 'Please enter a category name and positive limit.');
      return;
    }

    setCategories((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        name: newCatName.trim(),
        spent: 0,
        limit: limitVal,
        color: '#14B8A6',
        icon: 'bills',
      },
    ]);
    setNewCatName('');
    setNewCatLimit('');
    setIsAddCatOpen(false);
  };

  const renderCategoryIcon = (iconType: string, color: string) => {
    const size = 18;
    switch (iconType) {
      case 'food':
        return <Utensils size={size} color={color} />;
      case 'travel':
        return <Car size={size} color={color} />;
      case 'shopping':
        return <ShoppingBag size={size} color={color} />;
      case 'bills':
      default:
        return <Zap size={size} color={color} />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Budget Planner</Text>
          <Text style={[styles.headerSub, { color: theme.textSecondary }]}>September 2026 Target</Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.gearButton, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => Alert.alert('Budget Settings', 'Adjust rollover budgets and alert thresholds.')}
        >
          <Settings size={20} color={theme.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
      >
        {/* Monthly Budget Card */}
        <View
          style={[
            styles.budgetCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.budgetCardHeader}>
            <View>
              <Text style={[styles.budgetLabel, { color: theme.textSecondary }]}>Monthly Budget</Text>
              <Text style={[styles.budgetValue, { color: theme.text }]}>{formatINR(totalBudget)}</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.editButton, { backgroundColor: isDark ? theme.cardLight : '#F1F5F9' }]}
              onPress={() => setIsEditBudgetOpen(true)}
            >
              <Edit3 size={14} color={theme.primary} />
              <Text style={[styles.editText, { color: theme.primary }]}>Edit</Text>
            </TouchableOpacity>
          </View>

          {/* Large Progress Bar */}
          <View style={styles.progressBarWrapper}>
            <View style={[styles.progressTrack, { backgroundColor: isDark ? '#243B53' : '#E2E8F0' }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${spentPercent}%`,
                    backgroundColor: spentPercent >= 90 ? '#FF6B6B' : '#FFA502',
                  },
                ]}
              />
            </View>
          </View>

          {/* Progress Stats */}
          <View style={styles.budgetStatsRow}>
            <Text style={[styles.spentText, { color: '#FFA502' }]}>
              {formatINR(overallSpent)} spent ({spentPercent}%)
            </Text>
            <Text style={[styles.remainingText, { color: theme.textSecondary }]}>
              {formatINR(remaining)} remaining
            </Text>
          </View>
        </View>

        {/* Category Limits Header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Category Limits</Text>
          <Text style={[styles.sectionSub, { color: theme.textSecondary }]}>
            {categories.length} tracked categories
          </Text>
        </View>

        {/* Category Limit Rows */}
        <View style={styles.categoriesList}>
          {categories.map((cat) => {
            const percent = Math.min(Math.round((cat.spent / cat.limit) * 100), 100);
            const isCapped = cat.spent >= cat.limit;

            return (
              <View
                key={cat.id}
                style={[
                  styles.categoryCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  },
                ]}
              >
                <View style={styles.catTopRow}>
                  <View style={styles.catLeft}>
                    <View style={[styles.catIconWrap, { backgroundColor: `${cat.color}1F` }]}>
                      {renderCategoryIcon(cat.icon, cat.color)}
                    </View>
                    <View>
                      <Text style={[styles.catName, { color: theme.text }]}>{cat.name}</Text>
                      <Text style={[styles.catPercent, { color: isCapped ? '#FF6B6B' : theme.textSecondary }]}>
                        {isCapped ? '100% reached' : `${percent}% used`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.catAmounts}>
                    <Text style={[styles.catSpent, { color: isCapped ? '#FF6B6B' : theme.text }]}>
                      {formatINR(cat.spent)}
                    </Text>
                    <Text style={[styles.catLimit, { color: theme.textSecondary }]}>
                      / {formatINR(cat.limit)}
                    </Text>
                  </View>
                </View>

                {/* Progress bar */}
                <View style={[styles.catProgressTrack, { backgroundColor: isDark ? '#243B53' : '#E2E8F0' }]}>
                  <View
                    style={[
                      styles.catProgressFill,
                      {
                        width: `${percent}%`,
                        backgroundColor: isCapped ? '#FF6B6B' : cat.color,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>

        {/* Add Category Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.addCategoryBtn, { backgroundColor: theme.primary }]}
          onPress={() => setIsAddCatOpen(true)}
        >
          <Plus size={18} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={styles.addCategoryBtnText}>+ Add Category</Text>
        </TouchableOpacity>

        {/* Smart Tip Card */}
        <View
          style={[
            styles.smartTipCard,
            {
              backgroundColor: isDark ? '#143834' : '#E6F8F3',
              borderColor: 'rgba(0, 184, 148, 0.4)',
            },
          ]}
        >
          <View style={styles.tipHeader}>
            <View style={[styles.tipIconBadge, { backgroundColor: theme.primary }]}>
              <Lightbulb size={16} color="#FFFFFF" />
            </View>
            <Text style={[styles.tipTitle, { color: isDark ? '#FFFFFF' : '#0D1B2A' }]}>
              Smart Tip 💡
            </Text>
          </View>
          <Text style={[styles.tipContent, { color: isDark ? '#A7F3D0' : '#065F46' }]}>
            You're on track! Keep it up! 👍 You have ₹6,500 unallocated buffer for emergencies or savings this month.
          </Text>
        </View>
      </ScrollView>

      {/* Edit Monthly Budget Modal */}
      <Modal
        visible={isEditBudgetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsEditBudgetOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Monthly Budget</Text>
              <TouchableOpacity onPress={() => setIsEditBudgetOpen(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>Target Amount (₹)</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              keyboardType="numeric"
              value={newBudgetInput}
              onChangeText={setNewBudgetInput}
            />

            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.modalSaveBtn, { backgroundColor: theme.primary }]}
              onPress={handleUpdateBudget}
            >
              <Text style={styles.modalSaveBtnText}>Save Budget</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Category Modal */}
      <Modal
        visible={isAddCatOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddCatOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Add Budget Category</Text>
              <TouchableOpacity onPress={() => setIsAddCatOpen(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>Category Name</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. Healthcare, Fitness, Subscriptions"
              placeholderTextColor={theme.textMuted}
              value={newCatName}
              onChangeText={setNewCatName}
            />

            <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>Monthly Limit (₹)</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC', color: theme.text, borderColor: theme.border }]}
              placeholder="e.g. 4000"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={newCatLimit}
              onChangeText={setNewCatLimit}
            />

            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.modalSaveBtn, { backgroundColor: theme.primary }]}
              onPress={handleAddCategory}
            >
              <Text style={styles.modalSaveBtnText}>Add Category</Text>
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
  gearButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  budgetCard: {
    borderRadius: BorderRadius['2xl'],
    padding: Spacing.lg,
    borderWidth: 1,
  },
  budgetCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  budgetLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  budgetValue: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  editText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressBarWrapper: {
    marginBottom: Spacing.sm,
  },
  progressTrack: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  budgetStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  spentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  remainingText: {
    fontSize: 12,
  },
  sectionHeader: {
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  sectionSub: {
    fontSize: 12,
    marginTop: 1,
  },
  categoriesList: {
    gap: 10,
  },
  categoryCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    gap: 10,
  },
  catTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '700',
  },
  catPercent: {
    fontSize: 11,
    marginTop: 1,
  },
  catAmounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  catSpent: {
    fontSize: 14,
    fontWeight: '700',
  },
  catLimit: {
    fontSize: 12,
  },
  catProgressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  catProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  addCategoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: BorderRadius.xl,
    marginTop: 4,
  },
  addCategoryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  smartTipCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    marginTop: 4,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  tipIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  tipContent: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
    padding: Spacing.xl,
    borderWidth: 1,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalInput: {
    height: 46,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    fontSize: 14,
  },
  modalSaveBtn: {
    height: 48,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  modalSaveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});

