import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  History, 
  ChevronLeft, 
  Activity, 
  Calendar, 
  Pill, 
  Check 
} from 'lucide-react-native';
import { TranslatedText } from '@/components/TranslatedText';
import { useDoctorPrescriptionStats } from '@/hooks/queries/doctorQueries';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useAuth } from '@clerk/expo';
import { COLORS, FONTS } from '@/constants/theme';
import { HeaderTitle } from '@/components/HeaderOptions';

const STATUS_CONFIG: Record<string, { bg: string; border: string; color: string; label: string }> = {
  taken: { bg: COLORS.secondary, border: '#DBEAFE', color: COLORS.badgeText, label: 'Taken' },
  skipped: { bg: '#F3F4F6', border: '#E5E7EB', color: '#6B7280', label: 'Skipped' },
  missed: { bg: '#FEF2F2', border: '#FECACA', color: '#DC2626', label: 'Missed' },
  pending: { bg: '#F3F4F6', border: '#E5E7EB', color: '#6B7280', label: 'Upcoming' },
};

const DOSES_PER_GROUP = 30;

function formatDoseDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatLoggedAt(value: string | null) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function PrescriptionProgressScreen() {
  const router = useRouter();
  const { prescriptionId } = useLocalSearchParams<{ prescriptionId: string }>();
  const { getToken } = useAuth();

  const { data: stats, isLoading, refetch, isRefetching } = useDoctorPrescriptionStats(
    prescriptionId, 
    getToken as any, 
    { withDoses: true }
  );
  const [medFilter, setMedFilter] = useState<string>('all');
  const [showAllDoses, setShowAllDoses] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      void refetch();
    }, 15000);
    return () => clearInterval(interval);
  }, [refetch]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!stats || stats.total_doses === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <Stack.Screen options={{ 
          headerTitle: () => <HeaderTitle title="Adherence" subtitle="Dose Logs & Medication Progress" />,
          headerStyle: { backgroundColor: COLORS.primary },
          headerTintColor: COLORS.white,
          headerShadowVisible: false,
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.push('/prescriptions');
              }}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.35)',
                backgroundColor: 'rgba(255,255,255,0.15)',
                alignItems: 'center',
                justifyContent: 'center',
                marginVertical: 6,
              }}
              activeOpacity={0.7}
            >
              <ChevronLeft size={20} color={COLORS.white} />
            </TouchableOpacity>
          ),
          headerRight: () => <View style={{ width: 36, height: 36 }} />,
        }} />
        <View style={styles.center}>
          <View style={styles.emptyIconCircle}>
            <Pill size={36} color="#94A3B8" />
          </View>
          <Text style={styles.emptyTitle}><TranslatedText>No Adherence Data Yet</TranslatedText></Text>
          <Text style={styles.emptyText}><TranslatedText>Adherence tracking will appear once dose records are generated for this prescription.</TranslatedText></Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.75}>
            <Text style={styles.backText}><TranslatedText>Go Back</TranslatedText></Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const doseLog: any[] = Array.isArray(stats.dose_log) ? stats.dose_log : [];
  const visibleGroups = doseLog.filter((group) => medFilter === 'all' || group.medicine_name === medFilter);

  const getAdherenceBadge = (rate: number) => {
    if (rate >= 80) return { label: 'Optimal', bg: COLORS.secondary, border: '#DBEAFE', text: COLORS.badgeText, dot: COLORS.primary };
    return { label: 'Attention Needed', bg: '#FEF2F2', border: '#FECACA', text: '#DC2626', dot: '#EF4444' };
  };

  const adherenceBadge = getAdherenceBadge(stats.adherence_rate);

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ 
        headerTitle: () => <HeaderTitle title="Adherence" subtitle="Dose Logs & Medication Progress" />,
        headerStyle: {
          backgroundColor: COLORS.primary,
        },
        headerTintColor: COLORS.white,
        headerShadowVisible: false,
        headerLeft: () => (
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.push('/prescriptions');
            }}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.35)',
              backgroundColor: 'rgba(255,255,255,0.15)',
              alignItems: 'center',
              justifyContent: 'center',
              marginVertical: 6,
            }}
            activeOpacity={0.7}
          >
            <ChevronLeft size={20} color={COLORS.white} />
          </TouchableOpacity>
        ),
        headerRight: () => <View style={{ width: 36, height: 36 }} />,
      }} />

      <ScrollView 
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { void refetch(); }}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* 1. Hero Adherence Overview Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroTitleGroup}>
              <View style={[styles.iconBoxSmall, { backgroundColor: COLORS.secondary }]}>
                <Activity size={16} color={COLORS.badgeText} />
              </View>
              <Text style={styles.heroCardLabel}><TranslatedText>Overall Adherence</TranslatedText></Text>
            </View>

            <View style={[styles.statusBadgePill, { backgroundColor: adherenceBadge.bg, borderColor: adherenceBadge.border }]}>
              <Text style={[styles.statusBadgeText, { color: adherenceBadge.text }]}>
                {adherenceBadge.label}
              </Text>
            </View>
          </View>

          <View style={styles.heroScoreRow}>
            <Text style={styles.heroScoreText}>{stats.adherence_rate}%</Text>
            <Text style={styles.heroScoreSub}>
              {stats.taken} of {stats.total_doses} total scheduled doses completed
            </Text>
          </View>

          {/* Progress Bar Track */}
          <View style={styles.progressBarBg}>
            <View 
              style={[
                styles.progressBarFill, 
                { 
                  width: `${Math.min(stats.adherence_rate, 100)}%`,
                  backgroundColor: stats.adherence_rate >= 80 ? COLORS.primary : stats.adherence_rate >= 50 ? '#F59E0B' : '#EF4444'
                }
              ]} 
            />
          </View>
        </View>

        {/* 2. Key Metrics Grid (4 Clean Balanced Tiles) */}
        <View style={styles.metricsGrid}>
          {/* Total Doses */}
          <View style={styles.metricTile}>
            <View style={styles.metricHeaderRow}>
              <View style={[styles.tileIconBox, { backgroundColor: COLORS.secondary }]}>
                <Calendar size={15} color={COLORS.badgeText} />
              </View>
              <Text style={styles.metricNumber}>{stats.total_doses}</Text>
            </View>
            <Text style={styles.metricLabel}><TranslatedText>Total Doses</TranslatedText></Text>
          </View>

          {/* Doses Taken */}
          <View style={styles.metricTile}>
            <View style={styles.metricHeaderRow}>
              <View style={[styles.tileIconBox, { backgroundColor: COLORS.secondary }]}>
                <CheckCircle2 size={15} color={COLORS.badgeText} />
              </View>
              <Text style={[styles.metricNumber, { color: COLORS.badgeText }]}>{stats.taken}</Text>
            </View>
            <Text style={[styles.metricLabel, { color: COLORS.badgeText }]}><TranslatedText>Taken</TranslatedText></Text>
          </View>

          {/* Skipped / Missed */}
          <View style={styles.metricTile}>
            <View style={styles.metricHeaderRow}>
              <View style={[styles.tileIconBox, { backgroundColor: '#FEF2F2' }]}>
                <XCircle size={15} color="#DC2626" />
              </View>
              <Text style={[styles.metricNumber, { color: '#DC2626' }]}>{stats.skipped}</Text>
            </View>
            <Text style={[styles.metricLabel, { color: '#DC2626' }]}><TranslatedText>Skipped</TranslatedText></Text>
          </View>

          {/* Daily Rate */}
          <View style={styles.metricTile}>
            <View style={styles.metricHeaderRow}>
              <View style={[styles.tileIconBox, { backgroundColor: COLORS.secondary }]}>
                <Clock size={15} color={COLORS.badgeText} />
              </View>
              <Text style={[styles.metricNumber, { color: COLORS.badgeText }]}>{stats.daily_adherence_rate}%</Text>
            </View>
            <Text style={[styles.metricLabel, { color: COLORS.badgeText }]}><TranslatedText>Daily Rate</TranslatedText></Text>
          </View>
        </View>

        {/* 3. Medicine-wise Breakdown */}
        {stats.medicine_breakdown?.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}><TranslatedText>Medication Adherence</TranslatedText></Text>
            </View>

            <View style={styles.card}>
              {stats.medicine_breakdown.map((med: any, idx: number) => {
                const isOptimal = med.adherence_rate >= 80;
                const statusColor = isOptimal ? COLORS.badgeText : '#DC2626';
                const statusBg = isOptimal ? COLORS.secondary : '#FEF2F2';
                const statusBorder = isOptimal ? '#DBEAFE' : '#FECACA';

                return (
                  <View 
                    key={idx} 
                    style={[
                      styles.medItem, 
                      idx !== stats.medicine_breakdown.length - 1 && styles.medItemBorder
                    ]}
                  >
                    <View style={styles.medHeaderRow}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.medName}>{med.medicine_name}</Text>
                        <Text style={styles.medSub}>
                          {med.taken} of {med.elapsedTotal} doses taken
                        </Text>
                      </View>
                      <View style={[styles.medRateBadge, { backgroundColor: statusBg, borderColor: statusBorder }]}>
                        <Text style={[styles.medRateText, { color: statusColor }]}>
                          {med.adherence_rate}%
                        </Text>
                      </View>
                    </View>

                    <View style={styles.progressBarBgMed}>
                      <View 
                        style={[
                          styles.progressBarFill, 
                          { 
                            width: `${Math.min(med.adherence_rate, 100)}%`,
                            backgroundColor: isOptimal ? COLORS.primary : '#EF4444'
                          }
                        ]} 
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* 4. Dose Log */}
        {doseLog.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <History size={17} color="#030315" />
                <Text style={styles.sectionTitle}><TranslatedText>Dose Log</TranslatedText></Text>
              </View>
              <View style={[styles.badgePill, { backgroundColor: COLORS.secondary, borderColor: '#DBEAFE' }]}>
                <Text style={[styles.badgePillText, { color: COLORS.badgeText }]}>
                  {doseLog.length} {doseLog.length === 1 ? 'med' : 'meds'}
                </Text>
              </View>
            </View>

            {/* Medicine Filter Tabs */}
            {doseLog.length > 1 && (
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                contentContainerStyle={styles.filterRow} 
                style={styles.filterScrollView}
              >
                <TouchableOpacity
                  style={[styles.filterChip, medFilter === 'all' && styles.filterChipActive]}
                  onPress={() => setMedFilter('all')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, medFilter === 'all' && styles.filterChipTextActive]}>
                    <TranslatedText>All medicines</TranslatedText>
                  </Text>
                </TouchableOpacity>
                {doseLog.map((group) => {
                  const isActive = medFilter === group.medicine_name;
                  return (
                    <TouchableOpacity
                      key={group.medicine_name}
                      style={[styles.filterChip, isActive && styles.filterChipActive]}
                      onPress={() => setMedFilter(group.medicine_name)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]} numberOfLines={1}>
                        {group.medicine_name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Dose Cards for Each Medicine */}
            {visibleGroups.map((group) => {
              const dosesDesc = [...group.doses].sort((a: any, b: any) =>
                `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
              );
              const visible = showAllDoses ? dosesDesc : dosesDesc.slice(0, DOSES_PER_GROUP);
              let lastDate = '';

              const medInfo = stats?.prescription?.medicines?.find((m: any) => m.name === group.medicine_name) || {};
              const medStats = Array.isArray(stats?.medicine_breakdown) 
                ? stats.medicine_breakdown.find((m: any) => m.medicine_name === group.medicine_name) 
                : null;
              const takenCount = medStats?.taken || 0;
              const totalCount = medStats?.elapsedTotal || 0;

              return (
                <View key={group.medicine_name} style={styles.doseCard}>
                  {/* Dose Card Header */}
                  <View style={styles.doseCardHeader}>
                    <View style={styles.doseCardHeaderLeft}>
                      <View style={[styles.iconBoxSmall, { backgroundColor: COLORS.secondary, borderColor: '#DBEAFE', borderWidth: 1 }]}>
                        <Pill size={16} color={COLORS.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.doseMedTitle}>{group.medicine_name}</Text>
                        <Text style={styles.doseMedSub}>
                          {[medInfo.strength, medInfo.frequency, medInfo.duration].filter(Boolean).join(' • ') || 'Prescribed course'}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.badgePill, { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' }]}>
                      <Text style={[styles.badgePillText, { color: '#6B7280' }]}>
                        {takenCount}/{totalCount} Taken
                      </Text>
                    </View>
                  </View>

                  {medInfo.notes ? (
                    <View style={styles.doseNotesBox}>
                      <Text style={styles.doseNotesText}>{medInfo.notes}</Text>
                    </View>
                  ) : null}

                  {/* List of Doses */}
                  <View style={styles.doseListContainer}>
                    {visible.map((dose: any, index: number) => {
                      const showDateHeader = dose.date !== lastDate;
                      lastDate = dose.date;
                      const statusStyle = STATUS_CONFIG[dose.status] || STATUS_CONFIG.pending;

                      return (
                        <View key={dose.adherence_id || index}>
                          {showDateHeader && (
                            <View style={styles.dateHeaderRow}>
                              <Text style={styles.dateHeaderText}>
                                {formatDoseDate(dose.date).toUpperCase()}
                              </Text>
                              <View style={styles.dateHeaderLine} />
                            </View>
                          )}

                          <View style={[styles.doseItemRow, index === visible.length - 1 && { borderBottomWidth: 0 }]}>
                            <View style={styles.doseTimeGroup}>
                              <Clock size={13} color="#6B7280" />
                              <Text style={styles.doseTimeText}>{dose.time}</Text>
                            </View>

                            <View style={styles.doseStatusWrapper}>
                              <Text style={styles.doseMetaText} numberOfLines={1}>
                                {dose.status === 'taken' && dose.taken_at
                                  ? `${formatLoggedAt(dose.taken_at)}`
                                  : dose.status === 'skipped' && dose.skipped_at
                                    ? `${formatLoggedAt(dose.skipped_at)}`
                                    : dose.status === 'missed'
                                      ? 'Missed window'
                                      : 'Scheduled'}
                              </Text>
                              <View style={[styles.statusPill, { backgroundColor: statusStyle.bg, borderColor: statusStyle.border }]}>
                                {dose.status === 'taken' && <Check size={11} color={statusStyle.color} strokeWidth={2.5} style={{ marginRight: 3 }} />}
                                <Text style={[styles.statusPillText, { color: statusStyle.color }]}>
                                  {statusStyle.label}
                                </Text>
                              </View>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {!showAllDoses && dosesDesc.length > DOSES_PER_GROUP && (
                    <TouchableOpacity 
                      style={styles.showAllBtn} 
                      onPress={() => setShowAllDoses(true)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.showAllBtnText}>
                        <TranslatedText>View All History</TranslatedText>
                        {' ('}{dosesDesc.length}{')'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* 5. Recent Activity */}
        {stats.recent_activity?.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}><TranslatedText>Recent Activity</TranslatedText></Text>
            </View>

            <View style={styles.card}>
              {stats.recent_activity.map((activity: any, idx: number) => {
                const isTaken = activity.status === 'taken';
                const statusColor = isTaken ? COLORS.badgeText : '#DC2626';
                const statusBg = isTaken ? COLORS.secondary : '#FEF2F2';

                return (
                  <View 
                    key={idx} 
                    style={[
                      styles.activityRow,
                      idx !== stats.recent_activity.length - 1 && styles.activityBorder
                    ]}
                  >
                    <View style={[styles.activityIconBox, { backgroundColor: statusBg }]}>
                      {isTaken ? (
                        <CheckCircle2 size={16} color={statusColor} />
                      ) : (
                        <XCircle size={16} color={statusColor} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityMedName}>{activity.medicine_name}</Text>
                      <Text style={[styles.activityStatusTag, { color: statusColor }]}>
                        {activity.status.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.activityTimeText}>
                        {new Date(activity.taken_at || activity.skipped_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                      <Text style={styles.activityDateText}>
                        {new Date(activity.taken_at || activity.skipped_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 140,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 19,
  },
  backBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 3,
  },
  backText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontWeight: '700',
    fontSize: 14,
  },

  // Header styles
  headerRoundBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },

  // Hero Card
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E8EDF5',
    padding: 18,
    marginBottom: 14,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  heroTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBoxSmall: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCardLabel: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  heroScoreRow: {
    marginBottom: 12,
  },
  heroScoreText: {
    fontSize: 34,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
    lineHeight: 40,
  },
  heroScoreSub: {
    fontSize: 12.5,
    fontFamily: FONTS.medium,
    color: '#6B7280',
    marginTop: 2,
  },
  progressBarBg: {
    width: '100%',
    height: 7,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarBgMed: {
    width: '100%',
    height: 5,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },

  // Metrics Grid
  metricsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  metricTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8EDF5',
    padding: 10,
    justifyContent: 'space-between',
    minHeight: 76,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  metricHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  tileIconBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricNumber: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  metricLabel: {
    fontSize: 10.5,
    fontFamily: FONTS.bold,
    fontWeight: '600',
    color: '#6B7280',
  },

  // Sections
  sectionContainer: {
    marginBottom: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgePillText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },

  // White Card Surface
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E8EDF5',
    padding: 16,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },

  // Medication Breakdown Item
  medItem: {
    paddingVertical: 10,
  },
  medItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 6,
    paddingBottom: 14,
  },
  medHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  medName: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  medSub: {
    fontSize: 11.5,
    fontFamily: FONTS.medium,
    color: '#6B7280',
    marginTop: 2,
  },
  medRateBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
    borderWidth: 1,
  },
  medRateText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },

  // Dose Log Filters
  filterScrollView: {
    marginBottom: 12,
  },
  filterRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: '#E8EDF5',
  },
  filterChipActive: {
    backgroundColor: COLORS.secondary,
    borderColor: '#DCE7F7',
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterChipTextActive: {
    color: COLORS.badgeText,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },

  // Dose Card
  doseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E8EDF5',
    padding: 16,
    marginBottom: 14,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  doseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  doseCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  doseMedTitle: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  doseMedSub: {
    fontSize: 11.5,
    fontFamily: FONTS.medium,
    color: '#6B7280',
    marginTop: 1,
  },
  doseNotesBox: {
    backgroundColor: '#F7F9FC',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8EDF5',
  },
  doseNotesText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: '#6B7280',
    fontStyle: 'italic',
  },

  // Dose List
  doseListContainer: {
    marginTop: 2,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
    gap: 8,
  },
  dateHeaderText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.4,
  },
  dateHeaderLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#F3F4F6',
  },
  doseItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  doseTimeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  doseTimeText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  doseStatusWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  doseMetaText: {
    fontSize: 11.5,
    fontFamily: FONTS.medium,
    color: '#94A3B8',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 72,
    justifyContent: 'center',
  },
  statusPillText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  showAllBtn: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCE7F7',
  },
  showAllBtnText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: COLORS.primary,
  },

  // Recent Activity
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  activityIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  activityMedName: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  activityStatusTag: {
    fontSize: 10,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.3,
  },
  activityTimeText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  activityDateText: {
    fontSize: 10.5,
    fontFamily: FONTS.medium,
    color: '#6B7280',
    marginTop: 1,
  },
});
