import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react-native';
import { COLORS, FONTS } from '@/constants/theme';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export interface AppDatePickerModalProps {
  visible: boolean;
  value?: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  title?: string;
  onClose: () => void;
  onSelect: (date: Date) => void;
}

export function AppDatePickerModal({
  visible,
  value,
  minimumDate,
  maximumDate,
  title = 'Select Date',
  onClose,
  onSelect,
}: AppDatePickerModalProps) {
  const initial = value && !isNaN(value.getTime()) ? value : new Date();
  const [currentYear, setCurrentYear] = useState(initial.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initial.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(initial);
  const [showYearPicker, setShowYearPicker] = useState(false);

  // Sync when reopened or value changes
  React.useEffect(() => {
    if (!visible) return;
    queueMicrotask(() => {
      const v = value && !isNaN(value.getTime()) ? value : new Date();
      setSelectedDate(v);
      setCurrentYear(v.getFullYear());
      setCurrentMonth(v.getMonth());
      setShowYearPicker(false);
    });
  }, [visible, value]);

  const minYear = minimumDate ? minimumDate.getFullYear() : 1900;
  const maxYear = maximumDate ? maximumDate.getFullYear() : new Date().getFullYear() + 5;
  const yearsList = React.useMemo(() => {
    const arr: number[] = [];
    for (let y = maxYear; y >= minYear; y--) arr.push(y);
    return arr;
  }, [minYear, maxYear]);

  const handleSelectYear = (year: number) => {
    setCurrentYear(year);
    const maxDay = new Date(year, currentMonth + 1, 0).getDate();
    const clampedDay = Math.min(selectedDate.getDate(), maxDay);
    setSelectedDate(new Date(year, currentMonth, clampedDay, 12, 0, 0));
    setShowYearPicker(false);
  };

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayWeekday = new Date(currentYear, currentMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const next = new Date(currentYear, currentMonth, day, 12, 0, 0);
    setSelectedDate(next);
  };

  const handleConfirm = () => {
    onSelect(selectedDate);
    onClose();
  };

  // Build grid: prefix empty slots + day cells
  const daySlots: (number | null)[] = [];
  for (let i = 0; i < firstDayWeekday; i++) {
    daySlots.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    daySlots.push(d);
  }

  const isSelected = (day: number) => {
    return (
      selectedDate.getFullYear() === currentYear &&
      selectedDate.getMonth() === currentMonth &&
      selectedDate.getDate() === day
    );
  };

  const isDisabled = (day: number) => {
    const target = new Date(currentYear, currentMonth, day, 23, 59, 59);
    if (minimumDate && target.getTime() < new Date(minimumDate.getFullYear(), minimumDate.getMonth(), minimumDate.getDate()).getTime()) {
      return true;
    }
    if (maximumDate && new Date(currentYear, currentMonth, day, 0, 0, 0).getTime() > maximumDate.getTime()) {
      return true;
    }
    return false;
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          {/* Month & Year Navigation */}
          <View style={styles.navRow}>
            <TouchableOpacity onPress={handlePrevMonth} style={styles.navArrow} disabled={showYearPicker}>
              <ChevronLeft size={20} color={showYearPicker ? COLORS.lightGray : COLORS.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowYearPicker((prev) => !prev)}
              style={styles.monthYearTrigger}
              activeOpacity={0.7}
            >
              <Text style={styles.monthYearText}>
                {MONTH_NAMES[currentMonth]} {currentYear}
              </Text>
              {showYearPicker ? (
                <ChevronUp size={16} color={COLORS.primary} />
              ) : (
                <ChevronDown size={16} color={COLORS.primary} />
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={handleNextMonth} style={styles.navArrow} disabled={showYearPicker}>
              <ChevronRight size={20} color={showYearPicker ? COLORS.lightGray : COLORS.text} />
            </TouchableOpacity>
          </View>

          {showYearPicker ? (
            <ScrollView style={styles.yearScroll} contentContainerStyle={styles.yearGrid} showsVerticalScrollIndicator={false}>
              {yearsList.map((yr) => {
                const isActive = yr === currentYear;
                return (
                  <TouchableOpacity
                    key={yr}
                    style={[styles.yearCell, isActive && styles.yearCellActive]}
                    onPress={() => handleSelectYear(yr)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.yearText, isActive && styles.yearTextActive]}>{yr}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <>
              {/* Weekday labels */}
              <View style={styles.weekdaysRow}>
                {WEEKDAY_NAMES.map((name, i) => (
                  <Text key={i} style={styles.weekdayText}>
                    {name}
                  </Text>
                ))}
              </View>

              {/* Days Grid */}
              <View style={styles.grid}>
                {daySlots.map((day, idx) => {
                  if (day === null) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }
                  const selected = isSelected(day);
                  const disabled = isDisabled(day);

                  return (
                    <TouchableOpacity
                      key={`day-${day}`}
                      style={styles.dayCell}
                      disabled={disabled}
                      onPress={() => handleSelectDay(day)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.dayCellInner,
                          selected && styles.dayCellSelected,
                          disabled && styles.dayCellDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            selected && styles.dayTextSelected,
                            disabled && styles.dayTextDisabled,
                          ]}
                        >
                          {day}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {/* Action buttons */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmButton} onPress={handleConfirm}>
              <Text style={styles.confirmButtonText}>Select</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  navArrow: {
    padding: 6,
  },
  monthYearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  monthYearText: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.text,
  },
  yearScroll: {
    maxHeight: 260,
    marginBottom: 16,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  yearCell: {
    width: '23%',
    paddingVertical: 10,
    borderRadius: 9999,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCellActive: {
    backgroundColor: COLORS.primary,
  },
  yearText: {
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.text,
  },
  yearTextActive: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayText: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.gray,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  dayCell: {
    width: '14.285%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  dayCellInner: {
    width: 38,
    height: 38,
    borderRadius: 9999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellSelected: {
    backgroundColor: COLORS.primary,
    borderRadius: 9999,
    overflow: 'hidden',
  },
  dayCellDisabled: {
    opacity: 0.3,
  },
  dayText: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.text,
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
  },
  dayTextDisabled: {
    color: COLORS.gray,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.gray,
  },
  confirmButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: '#FFFFFF',
  },
});
