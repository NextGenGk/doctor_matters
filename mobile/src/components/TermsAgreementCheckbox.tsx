import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { COLORS, FONTS } from '../constants/theme';

const TERMS_URL = 'https://www.aurasutra.org/terms-and-conditions';
const PRIVACY_URL = 'https://www.aurasutra.org/doctor/privacy-policy';

type TermsAgreementCheckboxProps = {
  checked: boolean;
  onToggle: () => void;
  error?: boolean;
};

export function TermsAgreementCheckbox({ checked, onToggle, error }: TermsAgreementCheckboxProps) {
  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={onToggle}
        activeOpacity={0.7}
        style={styles.checkboxTouch}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel="Agree to Terms and Conditions and Privacy Policy"
      >
        <View
          style={[
            styles.checkbox,
            checked && styles.checkboxChecked,
            !checked && error && styles.checkboxError,
          ]}
        >
          {checked ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
      </TouchableOpacity>

      <Text style={styles.text}>
        I consent under the DPDP Act, 2023 to process my practitioner data, accept strictly necessary session storage/cookies, and agree to the{' '}
        <Text style={styles.link} onPress={() => void Linking.openURL(TERMS_URL).catch(() => {})}>
          Terms & Conditions
        </Text>{' '}
        and{' '}
        <Text style={styles.link} onPress={() => void Linking.openURL(PRIVACY_URL).catch(() => {})}>
          Doctor Privacy Policy
        </Text>
        . I acknowledge AuraSutra is a Section 79 IT Act intermediary and clinical care is solely between doctor and patient.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 16,
  },
  checkboxTouch: {
    paddingTop: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkboxError: {
    borderColor: '#EF4444',
  },
  text: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: '#4B5563',
    lineHeight: 19,
  },
  link: {
    color: COLORS.primary,
    fontFamily: FONTS.semiBold,
    textDecorationLine: 'underline',
  },
});
