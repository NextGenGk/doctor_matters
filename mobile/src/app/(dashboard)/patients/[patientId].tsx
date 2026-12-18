import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Image, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { 
  User, 
  Phone, 
  Mail, 
  Calendar, 
  Activity, 
  FileText, 
  Pill, 
  MapPin, 
  ChevronLeft, 
  Plus, 
  Video, 
  AlertCircle 
} from 'lucide-react-native';
import { TranslatedText } from '@/components/TranslatedText';
import { NameText } from '@/components/NameText';
import { useDoctorPatientDetails } from '@/hooks/queries/doctorQueries';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useAuth } from '@clerk/expo';
import { COLORS, FONTS } from '@/constants/theme';
import { HeaderTitle } from '@/components/HeaderOptions';

export default function PatientDetailScreen() {
  const router = useRouter();
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const { getToken } = useAuth();

  const { data, isLoading, isError, error } = useDoctorPatientDetails(patientId, getToken as any);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.center}>
          <Text style={styles.errorTitle}><TranslatedText>Could not load patient</TranslatedText></Text>
          <Text style={styles.errorText}>{isError && error ? (error as Error).message : 'Please try again.'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => router.back()} activeOpacity={0.75}>
            <Text style={styles.retryText}><TranslatedText>Go back</TranslatedText></Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const { patient, appointments = [], prescriptions = [] } = data;

  if (!patient) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.center}>
          <View style={styles.emptyIconCircle}>
            <User size={36} color="#94A3B8" />
          </View>
          <Text style={styles.emptyText}><TranslatedText>Patient not found</TranslatedText></Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => router.back()} activeOpacity={0.75}>
            <Text style={styles.retryText}><TranslatedText>Back to Patients</TranslatedText></Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const imageUrl = patient.user?.profileImageUrl || patient.user?.profile_image_url;

  const calculateAge = (dob?: string | null) => {
    if (!dob) return null;
    const birthDate = new Date(dob);
    if (isNaN(birthDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age > 0 ? `${age} yrs` : 'Infant';
  };

  const getStatusConfig = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'CONFIRMED':
        return { label: 'Confirmed', bg: '#EFF6FF', text: '#3B66C4', dot: '#3B82F6', border: '#DBEAFE' };
      case 'IN_PROGRESS':
        return { label: 'In Progress', bg: '#EEF3FB', text: '#3B66C4', dot: '#5C85D9', border: '#DBEAFE' };
      case 'PENDING':
        return { label: 'Pending', bg: '#FFFBEB', text: '#D97706', dot: '#F59E0B', border: '#FDE68A' };
      case 'COMPLETED':
        return { label: 'Completed', bg: '#F3F4F6', text: '#6B7280', dot: '#94A3B8', border: '#E5E7EB' };
      case 'CANCELLED':
        return { label: 'Cancelled', bg: '#FEF2F2', text: '#DC2626', dot: '#EF4444', border: '#FECACA' };
      default:
        return { label: status || 'Scheduled', bg: '#F3F4F6', text: '#6B7280', dot: '#94A3B8', border: '#E5E7EB' };
    }
  };

  const handleCall = () => {
    if (patient.user?.phone) {
      Linking.openURL(`tel:${patient.user.phone}`);
    } else {
      Alert.alert('No Phone Number', 'This patient does not have a registered phone number.');
    }
  };

  const handleEmail = () => {
    if (patient.user?.email) {
      Linking.openURL(`mailto:${patient.user.email}`);
    } else {
      Alert.alert('No Email', 'This patient does not have a registered email address.');
    }
  };

  const ageStr = calculateAge(patient.date_of_birth);

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      {/* Navigation Header */}
      <Stack.Screen 
        options={{ 
          headerTitle: () => <HeaderTitle title="Patient Profile" subtitle="Patient details & medical history" />,
          headerStyle: {
            backgroundColor: COLORS.primary,
          },
          headerTintColor: COLORS.white,
          headerShadowVisible: false,
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.push('/patients');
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
          headerRight: () => (
            <TouchableOpacity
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
              onPress={() => router.push(`/prescriptions/new?pid=${patient.pid}`)}
              activeOpacity={0.75}
            >
              <Plus size={20} color={COLORS.white} />
            </TouchableOpacity>
          )
        }} 
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        
        {/* Main Patient Card */}
        <View style={styles.patientCard}>
          <View style={styles.patientCardTop}>
            <View style={styles.avatarWrapper}>
              {imageUrl ? (
                <Image source={{ uri: imageUrl }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <User size={30} color="#5C85D9" />
                </View>
              )}
            </View>
            <View style={styles.patientMetaCol}>
              <Text style={styles.patientName}>
                <NameText name={patient.user?.name || 'Unnamed Patient'} />
              </Text>
              <View style={styles.metaChipsRow}>
                {ageStr ? (
                  <View style={styles.metaChip}>
                    <Text style={styles.metaChipText}>{ageStr}</Text>
                  </View>
                ) : null}
                {patient.gender ? (
                  <View style={styles.metaChip}>
                    <Text style={styles.metaChipText}>{patient.gender}</Text>
                  </View>
                ) : null}
                {patient.blood_group ? (
                  <View style={styles.metaChip}>
                    <Text style={styles.metaChipText}>🩸 {patient.blood_group}</Text>
                  </View>
                ) : null}
                <View style={styles.metaChip}>
                  <Text style={styles.metaChipText}>ID: #{patient.pid?.slice(0, 6)?.toUpperCase()}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Contact details */}
          {(patient.user?.phone || patient.user?.email) && (
            <View style={styles.contactDetailsBox}>
              {patient.user?.phone ? (
                <TouchableOpacity 
                  style={styles.contactLine} 
                  onPress={handleCall}
                  activeOpacity={0.7}
                >
                  <View style={styles.contactIconContainer}>
                    <Phone size={13} color="#5C85D9" />
                  </View>
                  <Text style={styles.contactValue}>{patient.user.phone}</Text>
                </TouchableOpacity>
              ) : null}
              {patient.user?.email ? (
                <TouchableOpacity 
                  style={[styles.contactLine, patient.user?.phone ? { borderTopWidth: 1, borderTopColor: '#F3F4F6' } : {}]} 
                  onPress={handleEmail}
                  activeOpacity={0.7}
                >
                  <View style={styles.contactIconContainer}>
                    <Mail size={13} color="#5C85D9" />
                  </View>
                  <Text style={styles.contactValue} numberOfLines={1}>{patient.user.email}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          {/* Quick Action Buttons */}
          <View style={styles.quickActionsRow}>
            <TouchableOpacity 
              style={styles.actionBtnOutline} 
              onPress={handleCall}
              activeOpacity={0.75}
            >
              <Phone size={14} color="#6B7280" />
              <Text style={styles.actionBtnOutlineText}><TranslatedText>Call</TranslatedText></Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionBtnOutline} 
              onPress={handleEmail}
              activeOpacity={0.75}
            >
              <Mail size={14} color="#6B7280" />
              <Text style={styles.actionBtnOutlineText}><TranslatedText>Email</TranslatedText></Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionBtnPrimary} 
              onPress={() => router.push(`/prescriptions/new?pid=${patient.pid}`)}
              activeOpacity={0.75}
            >
              <FileText size={14} color="#FFFFFF" />
              <Text style={styles.actionBtnPrimaryText}><TranslatedText>Prescribe</TranslatedText></Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Health Summary Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}><TranslatedText>Health Summary</TranslatedText></Text>
        </View>

        <View style={styles.healthSummaryCard}>
          {/* Allergies */}
          <View style={styles.healthRow}>
            <View style={styles.healthRowHeader}>
              <View style={[styles.healthIconBox, patient.allergies?.length > 0 && { backgroundColor: '#FEF2F2' }]}>
                <AlertCircle size={15} color={patient.allergies?.length > 0 ? '#DC2626' : '#5C85D9'} />
              </View>
              <Text style={styles.healthRowTitle}><TranslatedText>Allergies</TranslatedText></Text>
              <View style={[styles.badgePill, patient.allergies?.length > 0 && { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
                <Text style={[styles.badgePillText, patient.allergies?.length > 0 && { color: '#DC2626' }]}>
                  {patient.allergies?.length || 0}
                </Text>
              </View>
            </View>
            <View style={styles.tagsContainer}>
              {patient.allergies?.length > 0 ? (
                patient.allergies.map((allergy: string, i: number) => (
                  <View key={i} style={[styles.tagPill, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
                    <Text style={[styles.tagPillText, { color: '#DC2626' }]}>{allergy}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.noDataText}><TranslatedText>No known allergies</TranslatedText></Text>
              )}
            </View>
          </View>

          <View style={styles.healthDivider} />

          {/* Chronic Conditions */}
          <View style={styles.healthRow}>
            <View style={styles.healthRowHeader}>
              <View style={styles.healthIconBox}>
                <Activity size={15} color="#5C85D9" />
              </View>
              <Text style={styles.healthRowTitle}><TranslatedText>Chronic Conditions</TranslatedText></Text>
              <View style={styles.badgePill}>
                <Text style={styles.badgePillText}>
                  {patient.chronic_conditions?.length || 0}
                </Text>
              </View>
            </View>
            <View style={styles.tagsContainer}>
              {patient.chronic_conditions?.length > 0 ? (
                patient.chronic_conditions.map((condition: string, i: number) => (
                  <View key={i} style={styles.tagPill}>
                    <Text style={styles.tagPillText}>{condition}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.noDataText}><TranslatedText>No recorded conditions</TranslatedText></Text>
              )}
            </View>
          </View>

          <View style={styles.healthDivider} />

          {/* Current Medications */}
          <View style={styles.healthRow}>
            <View style={styles.healthRowHeader}>
              <View style={styles.healthIconBox}>
                <Pill size={15} color="#5C85D9" />
              </View>
              <Text style={styles.healthRowTitle}><TranslatedText>Current Medications</TranslatedText></Text>
              <View style={styles.badgePill}>
                <Text style={styles.badgePillText}>
                  {patient.current_medications?.length || 0}
                </Text>
              </View>
            </View>
            <View style={styles.tagsContainer}>
              {patient.current_medications?.length > 0 ? (
                patient.current_medications.map((med: string, i: number) => (
                  <View key={i} style={styles.tagPill}>
                    <Text style={styles.tagPillText}>{med}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.noDataText}><TranslatedText>No active medications recorded</TranslatedText></Text>
              )}
            </View>
          </View>
        </View>

        {/* Appointment History */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}><TranslatedText>Appointment History</TranslatedText></Text>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>
              {appointments.length} {appointments.length === 1 ? 'visit' : 'visits'}
            </Text>
          </View>
        </View>

        <View style={styles.historyCard}>
          {appointments.length === 0 ? (
            <View style={styles.emptyHistoryBox}>
              <Calendar size={32} color="#94A3B8" />
              <Text style={styles.emptyText}><TranslatedText>No appointments recorded yet</TranslatedText></Text>
            </View>
          ) : (
            appointments.map((apt: any, index: number) => {
              const statusCfg = getStatusConfig(apt.status);
              const isVideo = apt.mode === 'VIDEO';
              const dateStr = apt.scheduled_date 
                ? new Date(apt.scheduled_date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                : 'Date pending';
              const timeStr = apt.scheduled_time ? apt.scheduled_time.substring(0, 5) : '';

              return (
                <View 
                  key={apt.aid || index} 
                  style={[styles.aptRow, index !== appointments.length - 1 && styles.aptBorder]}
                >
                  {/* Top row: Date/time + Status pill */}
                  <View style={styles.aptHeaderRow}>
                    <View style={styles.aptDateContainer}>
                      <View style={styles.aptCalendarIconBox}>
                        <Calendar size={14} color="#5C85D9" />
                      </View>
                      <Text style={styles.aptDateText}>
                        {dateStr} {timeStr ? `• ${timeStr}` : ''}
                      </Text>
                    </View>

                    {/* Status badge */}
                    <View style={[styles.aptStatusPill, { backgroundColor: statusCfg.bg, borderColor: statusCfg.border }]}>
                      <Text style={[styles.aptStatusText, { color: statusCfg.text }]}>
                        {statusCfg.label}
                      </Text>
                    </View>
                  </View>

                  {/* Complaint & Mode row */}
                  <View style={styles.aptDetailsRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.aptComplaint}>
                        {apt.chief_complaint || 'General Consultation'}
                      </Text>
                    </View>

                    {/* Mode Tag */}
                    <View style={[styles.modeTag, isVideo ? styles.modeTagVideo : styles.modeTagClinic]}>
                      {isVideo ? (
                        <>
                          <Video size={11} color="#3B66C4" />
                          <Text style={[styles.modeTagText, { color: '#3B66C4' }]}>Video</Text>
                        </>
                      ) : (
                        <>
                          <MapPin size={11} color="#3B66C4" />
                          <Text style={[styles.modeTagText, { color: '#3B66C4' }]}>Clinic</Text>
                        </>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Prescriptions History Section (if available) */}
        {prescriptions.length > 0 && (
          <>
            <View style={[styles.sectionHeaderRow, { marginTop: 20 }]}>
              <Text style={styles.sectionTitle}><TranslatedText>Prescription History</TranslatedText></Text>
              <View style={styles.badgePill}>
                <Text style={styles.badgePillText}>
                  {prescriptions.length}
                </Text>
              </View>
            </View>

            <View style={styles.historyCard}>
              {prescriptions.map((rx: any, idx: number) => (
                <View 
                  key={rx.prescription_id || idx}
                  style={[styles.aptRow, idx !== prescriptions.length - 1 && styles.aptBorder]}
                >
                  <View style={styles.aptHeaderRow}>
                    <View style={styles.aptDateContainer}>
                      <View style={styles.aptCalendarIconBox}>
                        <FileText size={14} color="#5C85D9" />
                      </View>
                      <Text style={styles.aptDateText}>
                        {rx.created_at ? new Date(rx.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent'}
                      </Text>
                    </View>

                    <View style={[styles.aptStatusPill, rx.is_active ? { backgroundColor: '#EEF3FB', borderColor: '#DBEAFE' } : { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' }]}>
                      <Text style={[styles.aptStatusText, { color: rx.is_active ? '#3B66C4' : '#6B7280' }]}>
                        {rx.is_active ? 'Active' : 'Archived'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.aptComplaint}>
                    {rx.diagnosis || 'Prescription issued'}
                  </Text>
                </View>
              ))}
            </View>
          </>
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
  errorTitle: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 20,
    backgroundColor: '#5C85D9',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontWeight: '700',
    fontSize: 14,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EEF3FB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyText: {
    color: '#6B7280',
    fontFamily: FONTS.medium,
    fontSize: 14,
    textAlign: 'center',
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
  headerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#5C85D9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    gap: 5,
    shadowColor: '#5C85D9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 2,
  },
  headerActionBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontWeight: '700',
    fontSize: 13,
  },

  // Main Patient Card
  patientCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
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
  patientCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarWrapper: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#EEF3FB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 27,
    backgroundColor: '#F3F4F6',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientMetaCol: {
    flex: 1,
  },
  patientName: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
    marginBottom: 4,
  },
  metaChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  metaChipText: {
    fontSize: 11,
    fontFamily: FONTS.medium,
    fontWeight: '600',
    color: '#6B7280',
  },

  // Contact details box
  contactDetailsBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  contactLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  contactIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#EEF3FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactValue: {
    fontSize: 12.5,
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: '#6B7280',
    flex: 1,
  },

  // Quick Action Buttons
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 36,
    gap: 5,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  actionBtnOutlineText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#6B7280',
  },
  actionBtnPrimary: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 36,
    gap: 5,
    backgroundColor: '#5C85D9',
  },
  actionBtnPrimaryText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontWeight: '700',
    fontSize: 12.5,
  },

  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },

  // Health Summary Card
  healthSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 18,
  },
  healthRow: {
    paddingVertical: 4,
  },
  healthRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  healthIconBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: '#EEF3FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  healthRowTitle: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
    flex: 1,
  },
  healthDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 10,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  badgePillText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#5C85D9',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
    backgroundColor: '#EEF3FB',
    borderColor: '#DBEAFE',
  },
  tagPillText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#3B66C4',
  },
  noDataText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: '#6B7280',
    fontStyle: 'italic',
  },

  // Appointment History Card
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 4,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyHistoryBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  aptRow: {
    paddingVertical: 14,
  },
  aptBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  aptHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  aptDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aptCalendarIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#EEF3FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aptDateText: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    fontWeight: '600',
    color: '#6B7280',
  },
  aptStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  aptStatusText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  aptDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aptComplaint: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    color: '#030315',
  },
  modeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  modeTagVideo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#DBEAFE',
  },
  modeTagClinic: {
    backgroundColor: '#EEF3FB',
    borderColor: '#DBEAFE',
  },
  modeTagText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
});
