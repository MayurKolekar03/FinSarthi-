import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import {
  Wallet,
  Eye,
  EyeOff,
  TrendingUp,
  ArrowUpRight,
  ArrowDownLeft,
  PiggyBank,
  ChevronRight,
  Plus,
  Bot,
} from 'lucide-react-native';
import { useTheme, Spacing, Typography, BorderRadius } from '../utils/theme';
import { formatINR } from '../utils/currency';

interface NetWorthCardProps {
  totalBalance: number;
  mtdSpending: number;
  income?: number;
  savings?: number;
  onAddTransaction?: () => void;
  onQuickAction?: (action: string) => void;
  onViewDetails?: () => void;
  onAskAI?: () => void;
}

export const NetWorthCard: React.FC<NetWorthCardProps> = ({
  totalBalance,
  mtdSpending,
  income = 45000,
  savings,
  onAddTransaction,
  onQuickAction,
  onViewDetails,
  onAskAI,
}) => {
  const { theme, isDark } = useTheme();
  const [showBalance, setShowBalance] = useState<boolean>(true);

  // Compute calculated values
  const displayBalance = totalBalance > 0 ? totalBalance : 24750;
  const displayExpenses = mtdSpending > 0 ? mtdSpending : 32250;
  const displayIncome = income > 0 ? income : 45000;
  const displaySavings = savings !== undefined ? savings : Math.max(0, displayIncome - displayExpenses);

  return (
    <View style={styles.outerContainer}>
      {/* Main Balance Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            shadowColor: '#000',
          },
        ]}
      >
        {/* Top Row: Total Balance + Wallet Icon */}
        <View style={styles.headerRow}>
          <View style={styles.titleGroup}>
            <Text style={[styles.balanceLabel, { color: theme.textSecondary }]}>
              Total Balance
            </Text>
            <TouchableOpacity
              onPress={() => setShowBalance(!showBalance)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.eyeBtn}
            >
              {showBalance ? (
                <Eye size={16} color={theme.textSecondary} />
              ) : (
                <EyeOff size={16} color={theme.textMuted} />
              )}
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.walletBadge,
              { backgroundColor: isDark ? 'rgba(0, 184, 148, 0.15)' : 'rgba(0, 184, 148, 0.12)' },
            ]}
          >
            <Wallet size={20} color={theme.primary} />
          </View>
        </View>

        {/* Large Balance Display */}
        <View style={styles.amountRow}>
          <Text style={[styles.amountText, { color: theme.text }]}>
            {showBalance ? formatINR(displayBalance) : '₹ • • • • • •'}
          </Text>
          <View style={[styles.trendBadge, { backgroundColor: isDark ? 'rgba(0, 184, 148, 0.15)' : '#E6F8F3' }]}>
            <TrendingUp size={13} color={theme.primary} />
            <Text style={[styles.trendText, { color: theme.primary }]}>+8% vs last month</Text>
          </View>
        </View>

        {/* View Details Link */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onViewDetails || (() => onQuickAction?.('details'))}
          style={styles.detailsRow}
        >
          <Text style={[styles.detailsText, { color: theme.primary }]}>View Details</Text>
          <ChevronRight size={14} color={theme.primary} />
        </TouchableOpacity>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        {/* Stat Chips Row: Income | Expenses | Savings */}
        <View style={styles.statChipsRow}>
          {/* Income Chip */}
          <View style={[styles.statChip, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC' }]}>
            <View style={styles.statIconBadgeGreen}>
              <ArrowDownLeft size={12} color="#00B894" />
            </View>
            <View style={styles.statContent}>
              <Text style={[styles.statTitle, { color: theme.textSecondary }]}>Income</Text>
              <Text style={[styles.statAmount, { color: '#00B894' }]}>
                {showBalance ? formatINR(displayIncome) : '••••'}
              </Text>
            </View>
          </View>

          {/* Expenses Chip */}
          <View style={[styles.statChip, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC' }]}>
            <View style={styles.statIconBadgeRed}>
              <ArrowUpRight size={12} color="#FF6B6B" />
            </View>
            <View style={styles.statContent}>
              <Text style={[styles.statTitle, { color: theme.textSecondary }]}>Expenses</Text>
              <Text style={[styles.statAmount, { color: '#FF6B6B' }]}>
                {showBalance ? formatINR(displayExpenses) : '••••'}
              </Text>
            </View>
          </View>

          {/* Savings Chip */}
          <View style={[styles.statChip, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC' }]}>
            <View style={styles.statIconBadgeBlue}>
              <PiggyBank size={12} color="#38BDF8" />
            </View>
            <View style={styles.statContent}>
              <Text style={[styles.statTitle, { color: theme.textSecondary }]}>Savings</Text>
              <Text style={[styles.statAmount, { color: '#38BDF8' }]}>
                {showBalance ? formatINR(displaySavings) : '••••'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Monthly Overview Section with sleek line chart */}
      <View
        style={[
          styles.overviewCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.overviewHeader}>
          <View>
            <Text style={[styles.overviewTitle, { color: theme.text }]}>Monthly Overview</Text>
            <Text style={[styles.overviewSub, { color: theme.textSecondary }]}>Cashflow Trend (Last 6 Months)</Text>
          </View>
          <View style={[styles.periodBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}>
            <Text style={[styles.periodText, { color: theme.textSecondary }]}>Sep 2026</Text>
          </View>
        </View>

        {/* SVG Mini Wave Line Chart */}
        <View style={styles.chartContainer}>
          <Svg height={90} width="100%" viewBox="0 0 320 90">
            <Defs>
              <LinearGradient id="overviewGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.primary} stopOpacity="0.3" />
                <Stop offset="1" stopColor={theme.primary} stopOpacity="0.0" />
              </LinearGradient>
            </Defs>
            {/* Fill under line */}
            <Path
              d="M 10 70 Q 50 35, 100 55 T 180 30 T 250 45 T 310 15 L 310 85 L 10 85 Z"
              fill="url(#overviewGrad)"
            />
            {/* Smooth trend curve */}
            <Path
              d="M 10 70 Q 50 35, 100 55 T 180 30 T 250 45 T 310 15"
              fill="none"
              stroke={theme.primary}
              strokeWidth={3}
              strokeLinecap="round"
            />
            {/* Peak indicator dot */}
            <Circle cx={310} cy={15} r={4.5} fill={theme.primary} stroke="#FFFFFF" strokeWidth={2} />
          </Svg>

          <View style={styles.chartLabelsRow}>
            {['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'].map((month, idx) => (
              <Text
                key={month}
                style={[
                  styles.chartMonthText,
                  { color: idx === 5 ? theme.primary : theme.textMuted, fontWeight: idx === 5 ? '700' : '400' },
                ]}
              >
                {month}
              </Text>
            ))}
          </View>
        </View>
      </View>

      {/* Ask FinSarathi AI Teal Banner */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onAskAI}
        style={[
          styles.aiCard,
          {
            backgroundColor: isDark ? '#143834' : '#E6F8F3',
            borderColor: 'rgba(0, 184, 148, 0.4)',
          },
        ]}
      >
        <View style={styles.aiLeft}>
          <View style={[styles.aiRobotBadge, { backgroundColor: theme.primary }]}>
            <Bot size={22} color="#FFFFFF" />
          </View>
          <View style={styles.aiTextContainer}>
            <Text style={[styles.aiTitle, { color: isDark ? '#FFFFFF' : '#0D1B2A' }]}>
              Ask FinSarathi AI
            </Text>
            <Text style={[styles.aiSubtitle, { color: isDark ? '#A7F3D0' : '#047857' }]}>
              "How much can I safely save this month?"
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color={theme.primary} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    borderRadius: BorderRadius['2xl'],
    padding: Spacing.lg,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  eyeBtn: {
    padding: 2,
  },
  walletBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    marginBottom: 6,
  },
  amountText: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '700',
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: Spacing.md,
  },
  detailsText: {
    fontSize: 13,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    marginBottom: Spacing.md,
  },
  statChipsRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  statChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statIconBadgeGreen: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 184, 148, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconBadgeRed: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 107, 107, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconBadgeBlue: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statContent: {
    flex: 1,
  },
  statTitle: {
    fontSize: 10,
    fontWeight: '500',
    marginBottom: 1,
  },
  statAmount: {
    fontSize: 12,
    fontWeight: '700',
  },
  overviewCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
  },
  overviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  overviewTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  overviewSub: {
    fontSize: 11,
    marginTop: 1,
  },
  periodBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  periodText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chartContainer: {
    marginTop: 4,
  },
  chartLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginTop: 6,
  },
  chartMonthText: {
    fontSize: 11,
  },
  aiCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  aiRobotBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTextContainer: {
    flex: 1,
  },
  aiTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  aiSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
});
