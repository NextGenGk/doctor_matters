import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator, RefreshControl, Modal, StatusBar } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@clerk/expo';
import { Banknote, Clock, AlertCircle, CreditCard, Landmark, Smartphone, ChevronLeft, ArrowDownLeft, ArrowUpRight, Wallet, X, Search, RotateCcw, Filter, Pencil, ChevronRight, Receipt } from 'lucide-react-native';
import { TranslatedText } from '@/components/TranslatedText';
import { useDoctorIdentity, useDoctorFinance, useDoctorWallet } from '@/hooks/queries/doctorQueries';
import { useSaveBankDetails, useRequestPayout } from '@/hooks/mutations/doctorMutations';
import { globalShowToast as showToast } from '@/lib/NotificationContext';
import { useRouter, useFocusEffect } from 'expo-router';
import { HeaderTitle } from '@/components/HeaderOptions';
import { COLORS, FONTS } from '@/constants/theme';

const Toast = { show: (opts: any) => { showToast && showToast(opts.text1, opts.text2, opts.type || 'info'); } };

const CATEGORY_LABELS: Record<string, string> = {
  consultation: 'Consultation',
  refund: 'Refund',
  payout: 'Payout',
  payout_fee: 'Payout fee',
  adjustment: 'Adjustment',
};

const DATE_OPTIONS = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
];

function formatINR(value: number): string {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTransactionDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function rangeToDates(range: string): { from: string; to: string } {
  if (!range || range === 'all') return { from: '', to: '' };
  const now = new Date();
  const from = new Date(now);
  if (range === '7d') from.setDate(now.getDate() - 7);
  else if (range === '30d') from.setDate(now.getDate() - 30);
  else if (range === '90d') from.setDate(now.getDate() - 90);
  else if (range === 'year') from.setMonth(0, 1);
  const iso = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  return { from: iso(from), to: iso(now) };
}

function statusColor(status: string) {
  if (status === 'completed') return { bg: COLORS.successBg, text: COLORS.successText };
  if (status === 'pending') return { bg: COLORS.notes, text: COLORS.notesText };
  return { bg: '#dbeafe', text: '#3B66C4' };
}

export default function FinanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [savingBank, setSavingBank] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<'bank' | 'upi'>('bank');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [showPayoutForm, setShowPayoutForm] = useState(false);
  const [bankForm, setBankForm] = useState({
    accountHolderName: '', accountNumber: '', ifscCode: '',
    bankName: '', accountType: 'savings', branchName: '', payoutUpiId: '',
  });

  const [walletDirection, setWalletDirection] = useState('');
  const [walletCategory, setWalletCategory] = useState('');
  const [walletStatus, setWalletStatus] = useState('');
  const [walletFrom, setWalletFrom] = useState('');
  const [walletTo, setWalletTo] = useState('');
  const [walletSearch, setWalletSearch] = useState('');
  const [walletRange, setWalletRange] = useState('all');
  const [walletPage, setWalletPage] = useState(1);

  const [filterOpen, setFilterOpen] = useState(false);
  const [draftDirection, setDraftDirection] = useState('');
  const [draftCategory, setDraftCategory] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [draftRange, setDraftRange] = useState('all');

  const { getToken, userId } = useAuth();
  const { data: identity } = useDoctorIdentity(getToken);
  const uid = identity?.uid || userId;
  const { data: finance, isLoading, isError, error, refetch: refetchFinance } = useDoctorFinance(uid, getToken);
  const {
    data: walletData,
    isLoading: walletLoading,
    isFetching: walletFetching,
    error: walletError,
    refetch: refetchWallet,
  } = useDoctorWallet(getToken, {
    direction: walletDirection || undefined,
    category: walletCategory || undefined,
    status: walletStatus || undefined,
    search: walletSearch || undefined,
    from: walletFrom || undefined,
    to: walletTo || undefined,
    page: walletPage,
    limit: 20,
  });
  const saveBankMutation = useSaveBankDetails();
  const requestPayoutMutation = useRequestPayout();

  useFocusEffect(
    useCallback(() => {
      if (refetchWallet) void refetchWallet();
      if (refetchFinance) void refetchFinance();
    }, [refetchWallet, refetchFinance]),
  );

  if (isLoading) return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} animated />
      {insets.top > 0 && <View style={{ height: insets.top, backgroundColor: COLORS.primary }} />}
      <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
    </SafeAreaView>
  );

  if (isError || !finance) return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} animated />
      {insets.top > 0 && <View style={{ height: insets.top, backgroundColor: COLORS.primary }} />}
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Could not load wallet</Text>
        <Text style={styles.centerText}>{isError && error ? (error as Error).message : 'Please try again.'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => router.back()}>
          <Text style={styles.retryText}>Go back</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );

  const { isProfileComplete, isVerified, bankDetailsAdded } = finance;

  if (!isProfileComplete) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} animated />
        {insets.top > 0 && <View style={{ height: insets.top, backgroundColor: COLORS.primary }} />}
        <View style={styles.navHeader}>
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.push('/');
            }}
            style={styles.headerBack}
          >
            <ChevronLeft size={20} color={COLORS.white} />
          </TouchableOpacity>
          <View style={styles.navHeaderCenter}>
            <HeaderTitle title="Wallet" subtitle="Earnings, payouts & history" />
          </View>
          <View style={styles.headerPlaceholder} />
        </View>
        <View style={styles.centerContainer}>
          <View style={styles.centerCard}>
            <View style={styles.alertIconBg}>
              <AlertCircle size={44} color={COLORS.primary} />
            </View>
            <Text style={styles.title}><TranslatedText>Complete Your Profile First</TranslatedText></Text>
            <Text style={styles.desc}>
              <TranslatedText>Your doctor profile must be 100% complete before you can set up payouts and view earnings.</TranslatedText>
            </Text>
            <TouchableOpacity style={styles.completeProfileBtn} onPress={() => router.push('/profile')} activeOpacity={0.8}>
              <Text style={styles.primaryBtnText}><TranslatedText>Complete Profile</TranslatedText></Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const wallet = walletData?.wallet;
  const walletTransactions = walletData?.transactions || [];
  const payoutRequests = walletData?.payouts || [];
  const walletPagination = walletData?.pagination;
  const payoutFee = walletData?.config?.payoutFee ?? 9;
  const minPayoutAmount = walletData?.config?.minPayoutAmount ?? 100;
  const payoutReady = walletData?.payoutProfile?.ready ?? false;
  const savedPayoutMethod = walletData?.payoutProfile?.method || finance.payoutMethod || 'bank';
  const hasOpenPayout = payoutRequests.some(
    (payout: any) => payout.status === 'pending' || payout.status === 'processing',
  );

  const savedBank = finance.bankForm;
  const maskedAccount = savedBank.accountNumber ? `•••• ${savedBank.accountNumber.slice(-4)}` : null;
  const advancedFilterCount = [walletStatus, walletSearch, walletRange !== 'all' ? walletRange : '']
    .filter(Boolean).length;
  const hasAnyFilter = Boolean(walletDirection || walletCategory || advancedFilterCount);

  const changeWalletDirection = (value: '' | 'credit' | 'debit') => {
    setWalletPage(1);
    setWalletStatus('');
    setWalletDirection(value);
  };

  const changeWalletCategory = (value: '' | 'consultation' | 'refund' | 'payout') => {
    setWalletPage(1);
    setWalletStatus('');
    setWalletCategory(value);
  };

  const openFilters = () => {
    setDraftDirection(walletDirection);
    setDraftCategory(walletCategory);
    setDraftStatus(walletStatus);
    setDraftSearch(walletSearch);
    setDraftRange(walletRange);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    const dates = rangeToDates(draftRange);
    setWalletDirection(draftDirection);
    setWalletCategory(draftCategory);
    setWalletStatus(draftStatus);
    setWalletSearch(draftSearch.trim());
    setWalletRange(draftRange);
    setWalletFrom(dates.from);
    setWalletTo(dates.to);
    setWalletPage(1);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setDraftDirection('');
    setDraftCategory('');
    setDraftStatus('');
    setDraftSearch('');
    setDraftRange('all');
    setWalletDirection('');
    setWalletCategory('');
    setWalletStatus('');
    setWalletSearch('');
    setWalletRange('all');
    setWalletFrom('');
    setWalletTo('');
    setWalletPage(1);
  };

  const handleBankSubmit = async () => {
    setSavingBank(true);
    try {
      const token = await getToken();
      await saveBankMutation.mutateAsync({ uid, payoutMethod, bankDetails: bankForm, token });
      Toast.show({ type: 'success', text1: 'Payout details saved' });
      await refetchWallet();
    } catch (error: any) {
      Toast.show({ type: 'error', text1: error.message || 'Failed to save bank details' });
    } finally {
      setSavingBank(false);
    }
  };

  const handlePayoutRequest = async () => {
    const amount = Number(payoutAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Toast.show({ type: 'error', text1: 'Enter a valid payout amount' });
      return;
    }
    try {
      const result = await requestPayoutMutation.mutateAsync({ token: getToken, amount });
      Toast.show({ type: 'success', text1: result.message || 'Payout request submitted' });
      setPayoutAmount('');
      setShowPayoutForm(false);
      await refetchWallet();
    } catch (error: any) {
      Toast.show({ type: 'error', text1: error.message || 'Failed to request payout' });
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} animated />
      {insets.top > 0 && <View style={{ height: insets.top, backgroundColor: COLORS.primary }} />}
      <View style={styles.navHeader}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.push('/');
          }}
          style={styles.headerBack}
        >
          <ChevronLeft size={20} color={COLORS.white} />
        </TouchableOpacity>
        <View style={styles.navHeaderCenter}>
          <HeaderTitle title="Wallet" subtitle="Earnings, payouts & history" />
        </View>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                if (refetchFinance) await refetchFinance();
                if (refetchWallet) await refetchWallet();
              } finally {
                setRefreshing(false);
              }
            }}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }>
        {walletError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText} numberOfLines={2}>Could not load wallet: {(walletError as Error).message}</Text>
            <TouchableOpacity onPress={() => refetchWallet()} style={styles.retrySmall}>
              <Text style={styles.retrySmallText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryIcon}>
              <Wallet size={20} color={COLORS.primary} />
            </View>
            <Text style={styles.summaryLabel}>Wallet balance</Text>
          </View>
          <Text style={styles.summaryAmount}>{formatINR(wallet?.availableBalance ?? 0)}</Text>
          <Text style={styles.summaryHint}>
            Available to withdraw now · {formatINR(wallet?.heldAmount ?? 0)} pending clearance
          </Text>

          <View style={styles.summaryRow}>
            <View style={styles.summaryMetric}>
              <Text style={styles.metricLabel}>Credited</Text>
              <Text style={[styles.metricValue, styles.metricPositive]}>
                +{formatINR(wallet?.lifetimeCredited ?? 0)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryMetric}>
              <Text style={styles.metricLabel}>Withdrawn</Text>
              <Text style={styles.metricValue}>{formatINR(wallet?.lifetimeWithdrawn ?? 0)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: '#EEF3FB' }]}>
              <CreditCard size={18} color="#3B66C4" />
            </View>
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.cardTitle}>Payout Account</Text>
              <Text style={styles.cardDesc}>
                {bankDetailsAdded ? 'Saved destination for your withdrawals' : 'Add account to receive earnings'}
              </Text>
            </View>
            {bankDetailsAdded && (
              <TouchableOpacity style={styles.editBtn} onPress={() => router.push('/profile?step=finance')} activeOpacity={0.75}>
                <Pencil size={13} color="#3B66C4" />
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>

          {!bankDetailsAdded ? (
            <>
              <View style={styles.toggleRow}>
                <TouchableOpacity onPress={() => setPayoutMethod('bank')} style={[styles.toggleBtn, payoutMethod === 'bank' && styles.toggleBtnActive]}>
                  <Landmark size={16} color={payoutMethod === 'bank' ? COLORS.text : COLORS.gray} />
                  <Text style={[styles.toggleText, payoutMethod === 'bank' && styles.toggleTextActive]}>Bank Account</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPayoutMethod('upi')} style={[styles.toggleBtn, payoutMethod === 'upi' && styles.toggleBtnActive]}>
                  <Smartphone size={16} color={payoutMethod === 'upi' ? COLORS.text : COLORS.gray} />
                  <Text style={[styles.toggleText, payoutMethod === 'upi' && styles.toggleTextActive]}>UPI</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Account Holder Name</Text>
                <TextInput style={styles.input} value={bankForm.accountHolderName} onChangeText={t => setBankForm({ ...bankForm, accountHolderName: t })} placeholderTextColor={COLORS.gray} />
              </View>

              {payoutMethod === 'bank' ? (
                <>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Account Number</Text>
                    <TextInput style={styles.input} value={bankForm.accountNumber} onChangeText={t => setBankForm({ ...bankForm, accountNumber: t })} placeholderTextColor={COLORS.gray} />
                  </View>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>IFSC Code</Text>
                    <TextInput style={styles.input} value={bankForm.ifscCode} onChangeText={t => setBankForm({ ...bankForm, ifscCode: t })} placeholderTextColor={COLORS.gray} />
                  </View>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Bank Name</Text>
                    <TextInput style={styles.input} value={bankForm.bankName} onChangeText={t => setBankForm({ ...bankForm, bankName: t })} placeholderTextColor={COLORS.gray} />
                  </View>
                </>
              ) : (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>UPI ID</Text>
                  <TextInput style={styles.input} value={bankForm.payoutUpiId} onChangeText={t => setBankForm({ ...bankForm, payoutUpiId: t })} placeholder="name@upi" placeholderTextColor={COLORS.gray} />
                </View>
              )}

              <TouchableOpacity style={styles.primaryBtn} onPress={handleBankSubmit} disabled={savingBank}>
                {savingBank ? <ActivityIndicator color={COLORS.text} /> : <Text style={styles.primaryBtnText}><TranslatedText>Save Payout Details</TranslatedText></Text>}
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.accountCard}>
              <View style={styles.accountCardHeader}>
                <View style={[styles.accountMethodBadge, { backgroundColor: '#EEF3FB', borderColor: '#DBEAFE' }]}>
                  {savedPayoutMethod === 'upi' ? <Smartphone size={13} color="#3B66C4" /> : <Landmark size={13} color="#3B66C4" />}
                  <Text style={[styles.accountMethodText, { color: '#3B66C4' }]}>
                    {savedPayoutMethod === 'upi' ? 'UPI' : 'Bank Account'}
                  </Text>
                </View>
              </View>

              <Text style={styles.accountName}>{savedBank.accountHolderName || 'Account Holder'}</Text>
              {savedPayoutMethod === 'upi' ? (
                <Text style={styles.accountMeta}>{savedBank.payoutUpiId || 'UPI ID missing'}</Text>
              ) : (
                <>
                  <Text style={styles.accountMeta}>{savedBank.bankName || 'Bank'}{maskedAccount ? ` · ${maskedAccount}` : ''}</Text>
                  <Text style={styles.accountMetaSmall}>{savedBank.ifscCode || 'IFSC missing'}{savedBank.branchName ? ` · ${savedBank.branchName}` : ''}</Text>
                </>
              )}

              {!isVerified && (
                <View style={styles.inlineWarningBox}>
                  <AlertCircle size={14} color="#DC2626" style={{ marginTop: 2 }} />
                  <Text style={styles.inlineWarningText}>
                    Your profile is under review. Payouts unlock once approved by an admin.
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: '#EEF3FB' }]}>
              <Banknote size={18} color="#3B66C4" />
            </View>
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.cardTitle}>Withdraw Earnings</Text>
              <Text style={styles.cardDesc}>
                {formatINR(wallet?.availableBalance ?? 0)} available · Fee {formatINR(payoutFee)} · Min {formatINR(minPayoutAmount)}
              </Text>
            </View>
          </View>

          {/* Business rule: Without admin verification, payout is not allowed */}
          {!isVerified ? (
            <View style={styles.verificationLockedBox}>
              <View style={styles.verificationLockedHeader}>
                <AlertCircle size={15} color="#DC2626" />
                <Text style={styles.verificationLockedTitle}>Admin Verification Required</Text>
              </View>
              <Text style={styles.verificationLockedDesc}>
                Payouts are strictly locked until your doctor credentials and profile are approved by an administrator.
              </Text>
            </View>
          ) : !payoutReady ? (
            <View style={[styles.inlineWarningBox, { backgroundColor: '#EEF3FB', borderColor: '#DBEAFE' }]}>
              <AlertCircle size={14} color="#3B66C4" style={{ marginTop: 2 }} />
              <Text style={[styles.inlineWarningText, { color: '#3B66C4' }]}>
                Add your bank account or UPI payout details above to withdraw earnings.
              </Text>
            </View>
          ) : hasOpenPayout ? (
            <View style={styles.inProgressBox}>
              <Clock size={15} color="#3B66C4" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inProgressTitle}>Payout Request In Progress</Text>
                <Text style={styles.inProgressDesc}>
                  A withdrawal request is currently being processed by administration. You can submit another once completed.
                </Text>
              </View>
            </View>
          ) : null}

          {!showPayoutForm ? (
            <TouchableOpacity
              style={[
                styles.primaryBtn,
                (!isVerified || !payoutReady || hasOpenPayout || (wallet?.availableBalance ?? 0) < minPayoutAmount) && styles.disabledBtn
              ]}
              onPress={() => setShowPayoutForm(true)}
              disabled={!isVerified || !payoutReady || hasOpenPayout || (wallet?.availableBalance ?? 0) < minPayoutAmount}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryBtnText}>
                {!isVerified 
                  ? 'Admin Verification Required' 
                  : !payoutReady 
                    ? 'Add Payout Destination First' 
                    : hasOpenPayout 
                      ? 'Payout In Progress' 
                      : (wallet?.availableBalance ?? 0) < minPayoutAmount 
                        ? `Minimum ${formatINR(minPayoutAmount)} Required` 
                        : 'Request Payout'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={{ marginTop: 4 }}>
              <Text style={styles.label}>Withdrawal Amount (INR)</Text>
              <TextInput
                style={styles.input}
                value={payoutAmount}
                onChangeText={setPayoutAmount}
                keyboardType="decimal-pad"
                placeholder={`Min ${formatINR(minPayoutAmount)}`}
                placeholderTextColor={COLORS.gray}
              />
              {Number(payoutAmount) > payoutFee && (
                <Text style={styles.netAmountText}>
                  Net credit: {formatINR(Number(payoutAmount) - payoutFee)} (after {formatINR(payoutFee)} processing fee)
                </Text>
              )}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, marginTop: 0, backgroundColor: '#3B66C4' }]}
                  onPress={handlePayoutRequest}
                  disabled={requestPayoutMutation.isPending}
                >
                  {requestPayoutMutation.isPending
                    ? <ActivityIndicator color={COLORS.white} />
                    : <Text style={styles.primaryBtnText}>Submit Request</Text>}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, marginTop: 0, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' }]}
                  onPress={() => { setShowPayoutForm(false); setPayoutAmount(''); }}
                >
                  <Text style={[styles.primaryBtnText, { color: '#6B7280' }]}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>Transactions</Text>
            {walletFetching && <ActivityIndicator size="small" color={COLORS.primary} />}
          </View>
          <TouchableOpacity style={styles.filterBtn} onPress={openFilters}>
            <Filter size={14} color={COLORS.primary} />
            <Text style={styles.filterBtnText}>
              Filters{advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Type</Text>
          <View style={styles.chipRow}>
            {[
              { value: '', label: 'All' },
              { value: 'credit', label: 'Credits' },
              { value: 'debit', label: 'Debits' },
            ].map((item) => (
              <TouchableOpacity
                key={`direction-${item.value || 'all'}`}
                style={[styles.chip, walletDirection === item.value && styles.chipActive]}
                onPress={() => changeWalletDirection(item.value as '' | 'credit' | 'debit')}
              >
                <Text style={[styles.chipText, walletDirection === item.value && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.filterLabel, styles.filterLabelSpaced]}>Category</Text>
          <View style={styles.chipRow}>
            {[
              { value: '', label: 'All' },
              { value: 'consultation', label: 'Consultations' },
              { value: 'refund', label: 'Refunds' },
              { value: 'payout', label: 'Payouts' },
            ].map((item) => (
              <TouchableOpacity
                key={`category-${item.value || 'all'}`}
                style={[styles.chip, walletCategory === item.value && styles.chipActive]}
                onPress={() => changeWalletCategory(item.value as '' | 'consultation' | 'refund' | 'payout')}
              >
                <Text style={[styles.chipText, walletCategory === item.value && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {advancedFilterCount > 0 && (
            <View style={styles.activeFiltersRow}>
              <Text style={styles.activeFiltersText}>{advancedFilterCount} extra filter(s) active</Text>
              <TouchableOpacity style={styles.clearFiltersBtn} onPress={resetFilters}>
                <RotateCcw size={12} color={COLORS.primary} />
                <Text style={styles.clearText}>Clear all</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {walletLoading && !walletData ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.primary} />
          </View>
        ) : walletTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Receipt size={30} color={COLORS.primary} />
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptySubtitle}>Your earnings, refunds and payouts will appear here.</Text>
            {hasAnyFilter && (
              <TouchableOpacity onPress={resetFilters} style={styles.emptyAction}>
                <Text style={styles.clearText}>Clear filters</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.transactionList}>
            {walletTransactions.map((txn: any) => {
              const isCredit = txn.direction === 'credit';
              const colors = statusColor(txn.status);
              return (
                <View key={txn.id} style={styles.transactionCard}>
                  <View
                    style={[
                      styles.transactionIcon,
                      { backgroundColor: isCredit ? COLORS.successBg : COLORS.primaryLight },
                    ]}
                  >
                    {isCredit ? (
                      <ArrowDownLeft size={18} color={COLORS.successText} />
                    ) : (
                      <ArrowUpRight size={18} color={COLORS.primary} />
                    )}
                  </View>

                  <View style={styles.transactionBody}>
                    <View style={styles.transactionTop}>
                      <Text style={styles.transactionTitle} numberOfLines={1}>
                        {txn.description || CATEGORY_LABELS[txn.category] || txn.category}
                      </Text>
                      <Text
                        style={[
                          styles.transactionAmount,
                          { color: isCredit ? COLORS.successText : COLORS.text },
                        ]}
                      >
                        {isCredit ? '+' : '-'}
                        {formatINR(txn.amount)}
                      </Text>
                    </View>
                    <View style={styles.transactionMeta}>
                      <Text style={styles.transactionMetaText}>
                        {CATEGORY_LABELS[txn.category] || txn.category}
                      </Text>
                      {txn.patientName ? (
                        <Text style={styles.transactionMetaText}>{txn.patientName}</Text>
                      ) : null}
                      <Text style={styles.transactionMetaText}>
                        {formatTransactionDate(txn.createdAt)}
                      </Text>
                      {txn.status !== 'completed' ? (
                        <Text style={[styles.transactionStatus, { color: colors.text }]}>
                          {txn.status}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {(walletPagination?.totalPages ?? 1) > 1 && (
          <View style={styles.paginationRow}>
            <Text style={styles.pageInfo}>
              Page {walletPagination?.page} of {walletPagination?.totalPages} · {walletPagination?.total} transactions
            </Text>
            <View style={styles.paginationActions}>
              <TouchableOpacity
                style={[styles.pageBtn, walletPage <= 1 && { opacity: 0.4 }]}
                onPress={() => setWalletPage(p => Math.max(1, p - 1))}
                disabled={walletPage <= 1}
              >
                <ChevronLeft size={16} color={COLORS.primary} />
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pageBtn, !walletPagination?.hasMore && { opacity: 0.4 }]}
                onPress={() => setWalletPage(p => p + 1)}
                disabled={!walletPagination?.hasMore}
              >
                <Text style={styles.pageBtnText}>Next</Text>
                <ChevronRight size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {payoutRequests.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 22 }]}>
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionTitle}>Payout Requests</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: '#EEF3FB', borderWidth: 1, borderColor: '#DBEAFE', marginTop: 0 }]}>
                <Text style={[styles.historyStatus, { color: '#3B66C4' }]}>
                  {payoutRequests.length}
                </Text>
              </View>
            </View>

            <View style={styles.transactionList}>
              {payoutRequests.map((payout: any) => {
                const colors = payout.status === 'processed' ? { bg: COLORS.successBg, text: COLORS.successText }
                  : payout.status === 'pending' || payout.status === 'processing' ? { bg: COLORS.notes, text: COLORS.notesText }
                    : { bg: '#fee2e2', text: '#dc2626' };
                return (
                  <View key={payout.id} style={styles.transactionCard}>
                    <View style={[styles.txnIcon, { backgroundColor: '#EEF3FB' }]}>
                      <ArrowUpRight size={16} color={COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <Text style={styles.historyName}>{formatINR(payout.amount)}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: colors.bg, marginTop: 0 }]}>
                          <Text style={[styles.historyStatus, { color: colors.text }]}>{payout.status.toUpperCase()}</Text>
                        </View>
                      </View>
                      <Text style={[styles.historyDate, { marginTop: 4 }]}>
                        Fee {formatINR(payout.payoutFeeAmount)} · Net {formatINR(payout.netAmount)} · {new Date(payout.requestedAt).toLocaleDateString()}
                      </Text>
                      {payout.failureReason ? (
                        <Text style={[styles.historyDate, { color: '#dc2626', marginTop: 3 }]}>{payout.failureReason}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity 
            style={StyleSheet.absoluteFill} 
            activeOpacity={1} 
            onPress={() => setFilterOpen(false)} 
          />
          <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter transactions</Text>
              <TouchableOpacity onPress={() => setFilterOpen(false)} style={styles.modalClose}>
                <X size={18} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Search</Text>
              <View style={styles.searchBox}>
                <Search size={16} color={COLORS.gray} />
                <TextInput
                  style={styles.searchInput}
                  value={draftSearch}
                  onChangeText={setDraftSearch}
                  placeholder="Patient, note or reference"
                  placeholderTextColor={COLORS.gray}
                  autoCapitalize="none"
                />
              </View>

              <Text style={styles.label}>Type</Text>
              <View style={styles.chipRow}>
                {[
                  { value: '', label: 'All' },
                  { value: 'credit', label: 'Credits' },
                  { value: 'debit', label: 'Debits' },
                ].map(item => (
                  <TouchableOpacity key={`dir-${item.value || 'all'}`} style={[styles.chip, draftDirection === item.value && styles.chipActive]} onPress={() => setDraftDirection(item.value)}>
                    <Text style={[styles.chipText, draftDirection === item.value && styles.chipTextActive]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Category</Text>
              <View style={styles.chipRow}>
                {[
                  { value: '', label: 'All' },
                  { value: 'consultation', label: 'Consultation' },
                  { value: 'refund', label: 'Refund' },
                  { value: 'payout', label: 'Payout' },
                  { value: 'payout_fee', label: 'Payout fee' },
                  { value: 'adjustment', label: 'Adjustment' },
                ].map(item => (
                  <TouchableOpacity key={`cat-${item.value || 'all'}`} style={[styles.chip, draftCategory === item.value && styles.chipActive]} onPress={() => setDraftCategory(item.value)}>
                    <Text style={[styles.chipText, draftCategory === item.value && styles.chipTextActive]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Status</Text>
              <View style={styles.chipRow}>
                {[
                  { value: '', label: 'Any' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'failed', label: 'Failed' },
                  { value: 'reversed', label: 'Reversed' },
                ].map(item => (
                  <TouchableOpacity key={`status-${item.value || 'any'}`} style={[styles.chip, draftStatus === item.value && styles.chipActive]} onPress={() => setDraftStatus(item.value)}>
                    <Text style={[styles.chipText, draftStatus === item.value && styles.chipTextActive]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Date range</Text>
              <View style={styles.chipRow}>
                {DATE_OPTIONS.map(item => (
                  <TouchableOpacity key={`range-${item.value}`} style={[styles.chip, draftRange === item.value && styles.chipActive]} onPress={() => setDraftRange(item.value)}>
                    <Text style={[styles.chipText, draftRange === item.value && styles.chipTextActive]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1' }]}
                onPress={resetFilters}
              >
                <RotateCcw size={16} color={COLORS.text} />
                <Text style={[styles.modalBtnText, { color: COLORS.text }]}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.primary }]} onPress={applyFilters}>
                <Text style={[styles.modalBtnText, { color: COLORS.white }]}>Apply filters</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 140 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 8 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 130 },
  centerCard: { width: '100%', maxWidth: 340, alignItems: 'center', justifyContent: 'center', marginTop: -20 },
  alertIconBg: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#EEF3FB', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  completeProfileBtn: { backgroundColor: COLORS.primary, paddingVertical: 14, paddingHorizontal: 32, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 20, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 3 },
  centerTitle: { fontSize: 17, fontFamily: FONTS.serif, color: COLORS.text, textAlign: 'center' },
  centerText: { fontSize: 13, fontFamily: FONTS.regular, fontWeight: '400', color: COLORS.gray, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  retryBtn: { marginTop: 20, backgroundColor: COLORS.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  retryText: { color: COLORS.white, fontFamily: FONTS.bold, fontWeight: '700', fontSize: 13 },
  
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerBack: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navHeaderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navHeaderTitle: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  navHeaderSubtitle: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: '#6B7280',
    marginTop: 1,
  },
  headerPlaceholder: {
    width: 38,
  },

  title: { fontSize: 21, fontFamily: FONTS.bold, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  desc: { fontSize: 14.5, fontFamily: FONTS.medium, fontWeight: '500', color: COLORS.gray, textAlign: 'center', marginTop: 10, lineHeight: 21, paddingHorizontal: 8 },

  errorBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: '#fee2e2', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16 },
  errorText: { flex: 1, fontSize: 13, fontFamily: FONTS.medium, fontWeight: '500', color: '#b91c1c', lineHeight: 18 },
  retrySmall: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#fecaca' },
  retrySmallText: { fontSize: 12, fontFamily: FONTS.bold, fontWeight: '700', color: '#b91c1c' },

  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    marginBottom: 14,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.gray,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  summaryAmount: {
    marginTop: 10,
    fontSize: 30,
    fontFamily: FONTS.bold,
    color: COLORS.text,
  },
  summaryHint: {
    marginTop: 4,
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    lineHeight: 18,
  },
  summaryRow: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryMetric: {
    flex: 1,
  },
  summaryDivider: {
    width: 1,
    height: 34,
    backgroundColor: COLORS.lightGray,
    marginHorizontal: 10,
  },
  metricLabel: {
    fontSize: 10,
    fontFamily: FONTS.semiBold,
    color: COLORS.gray,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metricValue: {
    marginTop: 4,
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.text,
  },
  metricPositive: {
    color: COLORS.successText,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.text,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 16,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  cardTitle: { fontSize: 16.5, fontFamily: FONTS.bold, fontWeight: '700', color: '#030315' },
  cardDesc: { fontSize: 12.5, fontFamily: FONTS.medium, fontWeight: '500', color: '#6B7280', marginTop: 2 },
  iconBox: { width: 36, height: 36, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#EEF3FB',
  },
  editBtnText: { fontSize: 12, fontFamily: FONTS.bold, fontWeight: '700', color: '#3B66C4' },

  toggleRow: { flexDirection: 'row', backgroundColor: '#F3F4F6', padding: 4, borderRadius: 12, marginBottom: 16 },
  toggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 9, gap: 6 },
  toggleBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#1E293B', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, elevation: 1 },
  toggleText: { fontSize: 13, fontFamily: FONTS.medium, fontWeight: '500', color: '#6B7280' },
  toggleTextActive: { color: '#030315', fontFamily: FONTS.bold, fontWeight: '700' },

  formGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontFamily: FONTS.bold, fontWeight: '700', color: '#6B7280', marginBottom: 6 },
  input: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 46,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    color: '#030315',
    fontFamily: FONTS.medium,
    fontWeight: '500',
    fontSize: 14.5,
  },
  primaryBtn: {
    backgroundColor: '#5C85D9',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 48,
  },
  primaryBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontWeight: '700', fontSize: 15 },
  disabledBtn: { backgroundColor: '#94A3B8', opacity: 0.65 },

  accountCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  accountCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  accountMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  accountMethodText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  accountStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  accountStatusText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  accountName: { fontSize: 15, fontFamily: FONTS.bold, fontWeight: '700', color: '#030315' },
  accountMeta: { fontSize: 12.5, fontFamily: FONTS.medium, fontWeight: '500', color: '#6B7280', marginTop: 3 },
  accountMetaSmall: { fontSize: 11.5, fontFamily: FONTS.medium, fontWeight: '500', color: '#6B7280', marginTop: 2 },
  
  inlineWarningBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 11,
    marginTop: 10,
    alignItems: 'center',
  },
  inlineWarningText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: '#DC2626',
    flex: 1,
    lineHeight: 17,
  },

  verificationLockedBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
  },
  verificationLockedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  verificationLockedTitle: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#DC2626',
  },
  verificationLockedDesc: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: '#991B1B',
    lineHeight: 17,
  },

  inProgressBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    alignItems: 'center',
  },
  inProgressTitle: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#3B66C4',
  },
  inProgressDesc: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: '#3B66C4',
    lineHeight: 17,
    marginTop: 2,
  },
  netAmountText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: '#3B66C4',
    marginTop: 6,
  },

  warnText: { fontSize: 12, fontFamily: FONTS.medium, fontWeight: '500', color: '#b45309', backgroundColor: '#fffbeb', borderRadius: 10, padding: 10, marginTop: 8 },

  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.white,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  filterBtnText: { fontSize: 11, fontFamily: FONTS.bold, fontWeight: '700', color: COLORS.primary },
  filterGroup: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    marginBottom: 14,
  },
  filterLabel: {
    fontSize: 11,
    fontFamily: FONTS.semiBold,
    color: COLORS.gray,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  filterLabelSpaced: {
    marginTop: 12,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 0 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontFamily: FONTS.medium, fontWeight: '500', color: COLORS.text },
  chipTextActive: { color: COLORS.white, fontFamily: FONTS.semiBold, fontWeight: '600' },
  activeFiltersRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  activeFiltersText: { fontSize: 11, fontFamily: FONTS.medium, fontWeight: '500', color: COLORS.gray },
  clearFiltersBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearText: { fontSize: 11, fontFamily: FONTS.bold, fontWeight: '700', color: COLORS.primary },

  loadingBox: { paddingVertical: 40, alignItems: 'center' },
  emptyState: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 15,
    fontFamily: FONTS.semiBold,
    color: COLORS.text,
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyAction: {
    marginTop: 12,
  },

  transactionList: {
    gap: 10,
  },
  transactionCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    padding: 14,
  },
  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactionBody: {
    flex: 1,
    minWidth: 0,
  },
  transactionTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  transactionTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
    color: COLORS.text,
  },
  transactionAmount: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  transactionMeta: {
    marginTop: 5,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  transactionMetaText: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
  transactionStatus: {
    fontSize: 10,
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
    textTransform: 'uppercase',
  },

  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  txnIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  historyName: { fontSize: 13.5, fontFamily: FONTS.bold, fontWeight: '700', color: '#030315' },
  historyDate: { fontSize: 11, fontFamily: FONTS.medium, fontWeight: '500', color: '#6B7280', marginTop: 2 },
  historyAmount: { fontSize: 14, fontFamily: FONTS.bold, fontWeight: '700', marginLeft: 8 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 8, marginTop: 4 },
  historyStatus: { fontSize: 9.5, fontFamily: FONTS.bold, fontWeight: '700', letterSpacing: 0.3 },
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 8, backgroundColor: '#F3F4F6' },
  categoryBadgeText: { fontSize: 9.5, fontFamily: FONTS.bold, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase' },

  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  paginationActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
  },
  pageBtnText: { fontSize: 11, fontFamily: FONTS.bold, fontWeight: '700', color: COLORS.primary },
  pageInfo: { flex: 1, fontSize: 11, fontFamily: FONTS.regular, color: COLORS.gray },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 16, maxHeight: '86%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  modalTitle: { fontSize: 18, fontFamily: FONTS.serif, color: COLORS.text },
  modalClose: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  searchInput: { flex: 1, fontFamily: FONTS.medium, fontWeight: '500', fontSize: 14, color: COLORS.text, paddingVertical: 2 },
  modalActions: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: COLORS.surface },
  modalBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  modalBtnText: { fontSize: 14, fontFamily: FONTS.bold, fontWeight: '700' },
});
