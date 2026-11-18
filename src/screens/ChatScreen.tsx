/**
 * ============================================================================
 *  ChatScreen.tsx — FinSarathi.AI Multilingual Financial Copilot
 *  Author: FinSarathi AI & Mobile Systems Team
 *  Purpose:
 *    - Deep SQLite Ground Truth Querying (Specific Shops, Dates, Balances)
 *    - Accurate Intent Classifier (Strict separation between Question Queries vs Expense Logging)
 *    - Complete Multilingual UI Synchronization (English, Hindi, Marathi)
 *    - Live Bhashini ➔ Groq LLM Grand Pipeline with real-time status indicators
 *    - Multilingual Voice Recognition (mr-IN, hi-IN, en-IN)
 * ============================================================================
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChatBubble } from '../components/ChatBubble';
import { ChatInputBar } from '../components/ChatInputBar';
import { ChatMessage, SupportedLanguage, TransactionCategory } from '../types';
import { useTheme, Spacing, BorderRadius } from '../utils/theme';
import { getDB } from '../database/db';
import { predictCategory, mapModelLabelToCategory } from '../utils/mlService';
import { parseAndProcessSMS } from '../utils/smsParser';
import { askFinSarathi } from '../utils/chatService';
import { translateText } from '../utils/translationService';
import { useVoiceRecognition, VoiceLocale } from '../hooks/useVoiceRecognition';
import { useLanguage } from '../context/LanguageContext';
import { TRANSLATIONS } from '../utils/i18n';
import { Bot, Sparkles, Languages, ShieldCheck } from 'lucide-react-native';

const LOCALE_MAP: Record<
  SupportedLanguage,
  { locale: VoiceLocale; code: string; label: string; name: string }
> = {
  EN: { locale: 'en-IN', code: 'en', label: 'English', name: 'English' },
  HI: { locale: 'hi-IN', code: 'hi', label: 'हिन्दी', name: 'हिंदी' },
  MR: { locale: 'mr-IN', code: 'mr', label: 'मराठी', name: 'मराठी' },
};

/**
 * Robust Intent Classifier:
 * Accurately determines if the user is asking a financial query/question
 * versus issuing an explicit command to log a new expense into the ledger.
 */
function isQuestionOrQuery(text: string): boolean {
  const trimmed = text.trim().toLowerCase();

  // 1. Explicit question mark
  if (trimmed.includes('?')) return true;

  // 2. Interrogative and search keywords across English, Hindi, and Marathi
  const queryTokens = [
    // English
    'what', 'how', 'when', 'where', 'which', 'who', 'why', 'did i', 'do i',
    'show', 'list', 'check', 'tell', 'can you', 'is there', 'any', 'balance',
    'total', 'history', 'spend on', 'spent on', 'spend at', 'spent at',
    // Hindi & Hinglish
    'क्या', 'कितना', 'कितने', 'कितनी', 'कब', 'कहाँ', 'किधर', 'किस', 'कौन',
    'बताओ', 'दिखाओ', 'चेक', 'बैलेंस', 'था', 'थी', 'थे', 'हुआ', 'हुई',
    'kya', 'kitna', 'kitne', 'kab', 'kahan', 'batao', 'dikhao', 'hua', 'tha',
    // Marathi & Marathinglish
    'काय', 'किती', 'केव्हा', 'कुठे', 'कोणता', 'कोणती', 'कोणाचे', 'सांगा',
    'दाखवा', 'शिल्लक', 'होता', 'होती', 'झाला', 'झाली', 'आहे का', 'होता का',
    'kay', 'kiti', 'koni', 'kute', 'sanga', 'dakhva', 'jhala', 'ahe ka'
  ];

  return queryTokens.some((token) => trimmed.includes(token));
}

export const ChatScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const scrollViewRef = useRef<ScrollView>(null);

  // Global Language Synchronization (EN, HI, MR)
  const { language, setLanguage, t } = useLanguage();
  const [inputText, setInputText] = useState<string>('');

  // Grand pipeline status indicator state
  const [pipelineStatus, setPipelineStatus] = useState<string | null>(null);

  // Multilingual Voice Recognition Hook
  const {
    isListening,
    startListening,
    stopListening,
  } = useVoiceRecognition({
    initialLanguage: LOCALE_MAP[language].locale,
    onTranscriptReceived: (transcribedText) => {
      setInputText(transcribedText);
    },
  });

  // Initial greeting
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_welcome',
      sender: 'assistant',
      text: 'Hello Mayur! 👋 How can I help you today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      verifiedBadge: true,
    },
  ]);

  useEffect(() => {
    // Auto-scroll to bottom on new message or status change
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages, pipelineStatus]);

  const handleVoiceToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening(LOCALE_MAP[language].locale);
    }
  };

  const handleSendMessage = async (userText: string) => {
    if (!userText.trim() || pipelineStatus !== null) return;

    if (isListening) {
      stopListening();
    }

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: userText.trim(),
      timestamp: timeNow,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    const sourceCode = LOCALE_MAP[language].code;
    const isQuestion = isQuestionOrQuery(userText);

    // Auto-detect regional language from text script if Devanagari is present
    const hasDevanagari = /[\u0900-\u097F]/.test(userText);
    let targetLangCode = sourceCode;

    if (hasDevanagari) {
      const hindiIndicators = /(?:^|\s)(?:की|का|के|है|हूँ|था|थी|थीं|कितना|कितने|खर्च किया|खर्च किए|पैसे|इस|महीने|हुआ)(?:\s|[?!.,]|$)/i;
      const marathiIndicators = /(?:^|\s)(?:आहे|आहेत|नाही|झाला|झाले|किती|शिल्लक|महिन्यातील|खाते|रुपये|खर्च केले|या|माझा|माझे)(?:\s|[?!.,]|$)/i;

      if (hindiIndicators.test(userText) && !marathiIndicators.test(userText)) {
        targetLangCode = 'hi';
      } else if (marathiIndicators.test(userText) && !hindiIndicators.test(userText)) {
        targetLangCode = 'mr';
      } else {
        targetLangCode = (sourceCode === 'mr' || sourceCode === 'hi') ? sourceCode : 'mr';
      }
    }

    let loggedMerchant: string | undefined;
    let loggedAmount: number | undefined;
    let loggedCategory: TransactionCategory | undefined;

    if (!isQuestion) {
      // 1. Check for incoming bank SMS format (e.g. "AD-HDFCBK: ...")
      const smsSenderMatch = userText.match(
        /^([A-Za-z]{2}-[A-Za-z0-9]{6}(?:-[TSPG])?)\s*[:\-]\s*(.*)$/i
      );

      if (smsSenderMatch) {
        const sender = smsSenderMatch[1];
        const body = smsSenderMatch[2];
        const parsed = await parseAndProcessSMS(sender, body);
        if (parsed.success && parsed.extracted) {
          loggedMerchant = parsed.extracted.merchant;
          loggedCategory = parsed.extracted.uiCategory;
          loggedAmount = parsed.extracted.amount;
        }
      } else {
        const lower = userText.toLowerCase();
        const numMatch = userText.match(/(?:rs\.?|inr|₹)\s*(\d+(?:,\d+)*(?:\.\d+)?)/i);
        const hasSpendKeyword = /(spent|paid|kharcha|kharch|dile|pay|spend|debit|खर्च)/i.test(lower);

        if (numMatch && hasSpendKeyword) {
          loggedAmount = parseFloat(numMatch[1].replace(/,/g, ''));
          const cleanedTokens = userText
            .replace(/(?:rs\.?|inr|₹)?\s*\d+(?:,\d+)*(?:\.\d+)?/gi, '')
            .replace(/(spent|paid|for|at|on|kharcha|kharch|dile|pay|spend|rupees|rs|रु|रुपये|ला|वर)/gi, '')
            .trim();

          loggedMerchant = cleanedTokens.length > 1 ? cleanedTokens.slice(0, 30) : 'General Expense';
          const modelLabel = await predictCategory(loggedMerchant);
          loggedCategory = mapModelLabelToCategory(modelLabel);

          try {
            const db = getDB();
            await db.addTransaction({
              account_id: lower.includes('cash') || lower.includes('नगद') ? 'acc_cash' : 'acc_hdfc',
              amount: loggedAmount,
              merchant: loggedMerchant,
              category: loggedCategory,
              type: lower.includes('credited') || lower.includes('received') ? 'credit' : 'debit',
              date: new Date().toISOString(),
              notes: `Manual Log • Edge ONNX (${modelLabel})`,
            });
          } catch (err) {
            console.warn('[ChatScreen] SQLite persist error:', err);
          }
        }
      }
    }

    try {
      setPipelineStatus(t('translatingToEnglish'));
      const englishInput = await translateText(userText.trim(), targetLangCode, 'en');

      setPipelineStatus(t('analyzingFinances'));
      const englishResponse = await askFinSarathi(englishInput);

      setPipelineStatus(t('translatingBack'));
      let finalReply = await translateText(englishResponse, 'en', targetLangCode);

      if (loggedMerchant && loggedAmount) {
        const confirmText = t('loggedConfirmation')
          .replace('{amount}', String(loggedAmount))
          .replace('{merchant}', loggedMerchant)
          .replace('{category}', String(loggedCategory));
        finalReply = `${confirmText}\n\n${finalReply}`;
      }

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        sender: 'assistant',
        text: finalReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        verifiedBadge: true,
        metadata: loggedMerchant
          ? {
              action: 'logged_transaction',
              merchant: loggedMerchant,
              category: loggedCategory,
              amount: loggedAmount,
            }
          : undefined,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      console.error('[ChatScreen] Error in 3-step pipeline:', err);
      const fallbackMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        sender: 'assistant',
        text:
          language === 'MR'
            ? 'माफ करा, विनंती पूर्ण करताना समस्या आली. कृपया पुन्हा प्रयत्न करा.'
            : language === 'HI'
            ? 'क्षमा करें, आपके अनुरोध को पूरा करने में समस्या आई। कृपया पुनः प्रयास करें।'
            : 'Sorry, I encountered an issue processing your query. Please try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        verifiedBadge: false,
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setPipelineStatus(null);
    }
  };

  const currentPrompts = useMemo(() => {
    return TRANSLATIONS[language]?.quickPrompts || TRANSLATIONS.EN.quickPrompts;
  }, [language]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}
    >
      {/* Mockup AI Assistant Header */}
      <View
        style={[
          styles.chatHeader,
          {
            backgroundColor: theme.card,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={styles.headerLeft}>
          {/* Teal Robot Avatar */}
          <View style={[styles.assistantAvatar, { backgroundColor: theme.primary }]}>
            <Bot size={22} color="#FFFFFF" />
          </View>

          <View style={styles.headerTitleWrap}>
            <View style={styles.nameRow}>
              <Text style={[styles.headerTitle, { color: theme.text }]}>FinSarathi AI</Text>
              <View style={styles.onlineBadge}>
                <View style={styles.onlineDot} />
                <Text style={styles.onlineText}>Online</Text>
              </View>
            </View>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              Multilingual Financial Copilot
            </Text>
          </View>
        </View>

        {/* Language selector chips */}
        <View
          style={[
            styles.langSelectorRow,
            {
              backgroundColor: isDark ? theme.cardLight : '#F1F5F9',
              borderColor: theme.border,
            },
          ]}
        >
          {(['EN', 'HI', 'MR'] as SupportedLanguage[]).map((lang) => {
            const isSelected = language === lang;
            return (
              <TouchableOpacity
                key={lang}
                style={[
                  styles.langChip,
                  isSelected && { backgroundColor: theme.primary },
                ]}
                onPress={() => setLanguage(lang)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.langChipText,
                    {
                      color: isSelected ? '#FFFFFF' : theme.textSecondary,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {LOCALE_MAP[lang].name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Messages Scroll Area */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesList}
        contentContainerStyle={[
          styles.messagesContainer,
          { paddingBottom: Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Multilingual Mode Banner */}
        <View
          style={[
            styles.securityBanner,
            {
              backgroundColor: isDark ? 'rgba(0, 184, 148, 0.1)' : '#E6F8F3',
              borderColor: 'rgba(0, 184, 148, 0.25)',
            },
          ]}
        >
          <Languages size={14} color={theme.primary} />
          <Text style={[styles.securityBannerText, { color: theme.textSecondary }]}>
            {t('groundTruthActive')}
          </Text>
        </View>

        {messages.map((msg) => (
          <ChatBubble key={msg.id} message={msg} />
        ))}

        {/* Real-time Step Pipeline Loading State Card */}
        {pipelineStatus && (
          <View
            style={[
              styles.pipelineLoadingCard,
              {
                backgroundColor: theme.card,
                borderColor: 'rgba(0, 184, 148, 0.3)',
              },
            ]}
          >
            <ActivityIndicator size="small" color={theme.primary} />
            <View style={styles.pipelineTextWrap}>
              <Text style={[styles.pipelineStatusTitle, { color: theme.primary }]}>{pipelineStatus}</Text>
              <Text style={[styles.pipelineStatusSub, { color: theme.textSecondary }]}>
                {t('privacyGuard')}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Bottom Language Selector Strip for quick switching */}
      <View style={[styles.bottomLangBar, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
        <Text style={[styles.bottomLangLabel, { color: theme.textSecondary }]}>Language:</Text>
        <View style={styles.bottomChips}>
          {(['EN', 'HI', 'MR'] as SupportedLanguage[]).map((lang) => {
            const isSelected = language === lang;
            return (
              <TouchableOpacity
                key={`bot-${lang}`}
                onPress={() => setLanguage(lang)}
                style={[
                  styles.bottomLangChip,
                  isSelected && { backgroundColor: theme.primary },
                ]}
              >
                <Text
                  style={[
                    styles.bottomLangChipText,
                    {
                      color: isSelected ? '#FFFFFF' : theme.textSecondary,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {LOCALE_MAP[lang].name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Input Bar with Localized Suggestions & Voice Transcription */}
      <ChatInputBar
        value={inputText}
        onChangeText={setInputText}
        onSendMessage={handleSendMessage}
        onVoiceLogTrigger={handleVoiceToggle}
        isListening={isListening}
        languageLabel={LOCALE_MAP[language].label}
        placeholder={t('inputPlaceholder')}
        suggestions={currentPrompts}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  assistantAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 184, 148, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00B894',
  },
  onlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#00B894',
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  langSelectorRow: {
    flexDirection: 'row',
    borderRadius: BorderRadius.full,
    padding: 3,
    borderWidth: 1,
    gap: 2,
  },
  langChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  langChipText: {
    fontSize: 11,
  },
  messagesList: {
    flex: 1,
  },
  messagesContainer: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  securityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    gap: 8,
  },
  securityBannerText: {
    fontSize: 12,
    flex: 1,
  },
  pipelineLoadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginTop: Spacing.xs,
    gap: 12,
  },
  pipelineTextWrap: {
    flexDirection: 'column',
  },
  pipelineStatusTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  pipelineStatusSub: {
    fontSize: 10,
    marginTop: 1,
  },
  bottomLangBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
    borderTopWidth: 1,
    gap: 8,
  },
  bottomLangLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  bottomChips: {
    flexDirection: 'row',
    gap: 6,
  },
  bottomLangChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  bottomLangChipText: {
    fontSize: 12,
  },
});
