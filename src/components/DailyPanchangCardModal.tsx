import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Share,
  Platform,
  ActivityIndicator,
  NativeModules,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { PanchangData } from '@/src/core/panchang/types';
import { parseCivilDate } from '@/src/core/panchang/festivals';
import { useOptionalLanguage } from '@/src/core/i18n/LanguageContext';
import { cleanIndianLocation } from '@/src/core/i18n/formatters';
import { DailyDevataInfo, ShastricVerse } from '@/src/services/dinacharya';
import { triggerHaptic } from '@/src/services/sacredAudio';
import { COMFORT_TOUCH_TARGET, displayProfileName, getAppTheme, MIN_TOUCH_TARGET, Typography } from '@/src/utils/theme';
import { AppButton } from './ui/AppButton';

interface DailyPanchangCardModalProps {
  visible: boolean;
  onClose: () => void;
  panchang: PanchangData;
  cityName: string;
  devataInfo: DailyDevataInfo;
  verse: ShastricVerse;
  userName?: string;
  timezone?: string;
  isHi?: boolean;
}

export function DailyPanchangCardModal({
  visible,
  onClose,
  panchang,
  cityName,
  devataInfo,
  verse,
  userName,
  timezone = 'Asia/Kolkata',
  isHi: isHiProp,
}: DailyPanchangCardModalProps) {
  const langCtx = useOptionalLanguage();
  const isHi = isHiProp ?? (langCtx?.language ?? 'hi') === 'hi';
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);
  const isSharingRef = useRef(false);
  const isMountedRef = useRef(true);
  const [isSharing, setIsSharing] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const isDark = useColorScheme() === 'dark';
  const theme = getAppTheme(isDark);
  const insets = useSafeAreaInsets();

  const cardDate = panchang.date ? new Date(panchang.date) : new Date();
  const isCardToday =
    (panchang.isoDate || parseCivilDate(cardDate, timezone).isoDate) ===
    parseCivilDate(new Date(), timezone).isoDate;
  const localizedCityName = cleanIndianLocation(cityName, isHi);
  const localizedUserName = userName ? displayProfileName(userName, isHi) : '';

  const formatCardDate = (d: Date) => {
    const locale = isHi ? 'hi-IN' : 'en-US';
    const civilIso = panchang.isoDate;
    const anchorDate =
      civilIso && /^\d{4}-\d{2}-\d{2}$/.test(civilIso)
        ? new Date(`${civilIso}T12:00:00Z`)
        : d;
    const tz = civilIso && /^\d{4}-\d{2}-\d{2}$/.test(civilIso) ? 'UTC' : timezone;
    try {
      if (isHi) {
        const parts = new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: tz,
        }).formatToParts(anchorDate);
        const day = parts.find((p) => p.type === 'day')?.value ?? '';
        const month = parts.find((p) => p.type === 'month')?.value ?? '';
        const year = parts.find((p) => p.type === 'year')?.value ?? '';
        if (day && month && year) return `${day} ${month}, ${year}`;
      }
      return anchorDate.toLocaleDateString(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: tz,
      });
    } catch {
      return anchorDate.toLocaleDateString(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  };

  const formattedCardDate = formatCardDate(cardDate);

  const formatTime = (d: Date | string) => {
    const date = typeof d === 'string' ? new Date(d) : d;
    try {
      return new Intl.DateTimeFormat('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: timezone,
      })
        .format(date)
        .replace(/\u202f/g, ' ')
        .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
    } catch {
      return date
        .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        .replace(/\u202f/g, ' ')
        .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
    }
  };

  const handleShareCard = async () => {
    if (isSharingRef.current) return;
    isSharingRef.current = true;
    setIsSharing(true);
    try {
      void triggerHaptic('tap').catch(() => {});
      const sunrise = formatTime(panchang.sunTimes.sunrise);
      const moonrise = panchang.moonTimes.moonrise
        ? formatTime(panchang.moonTimes.moonrise)
        : isHi ? 'दिन में' : 'Daytime';
      const senderText = localizedUserName
        ? isHi ? `\n🙏 प्रेषक: ${localizedUserName}` : `\n🙏 Sent by: ${localizedUserName}`
        : '';

      const abhijitText = panchang.muhurtas.abhijitMuhurta
        ? `${formatTime(panchang.muhurtas.abhijitMuhurta.startTime)} - ${formatTime(panchang.muhurtas.abhijitMuhurta.endTime)}`
        : isHi ? 'आज वर्जित' : 'Not Today';
      const rahuText = `${formatTime(panchang.muhurtas.rahuKaal.startTime)} - ${formatTime(panchang.muhurtas.rahuKaal.endTime)}`;

      const text = isHi
        ? `॥ ॐ श्री गणेशाय नमः ॥\n\n🌅 *${isCardToday ? 'आज का पञ्चाङ्ग एवं सुविचार' : 'पञ्चाङ्ग एवं सुविचार'}*\n📍 स्थान: ${localizedCityName} | 📆 ${formattedCardDate}\n📅 तिथि: ${panchang.tithi.current.pakshaDevanagari} ${panchang.tithi.current.nameDevanagari}\n⭐ नक्षत्र: ${panchang.nakshatra.current.nameDevanagari}\n🧘 योग: ${panchang.yoga.current.nameDevanagari}\n\n🌅 *सूर्योदय:* ${sunrise} | 🌙 *चन्द्रोदय:* ${moonrise}\n🚩 *आज के वार अधिष्ठाता:* ${devataInfo.deityNameHi}\n✨ *मन्त्र:* ${devataInfo.mantraDevanagari}\n\n🌟 *अभिजित मुहूर्त:* ${abhijitText}\n⚠️ *राहु काल:* ${rahuText}\n\n📖 *आज का श्लोक:*\n${verse.shloka}\n\n[अर्थ]: ${verse.meaningHi}${senderText}\n\n📲 *सनातन ऍप डाउनलोड करें (Google Play):*\nhttps://play.google.com/store/apps/details?id=cc.sanatan.app\n🌐 https://sanatan.cc\n\n— सनातन पञ्चाङ्ग: हर सनातनी का प्रामाणिक दैनिक साथी`
        : `|| Om Sri Ganeshaya Namah ||\n\n🌅 *${isCardToday ? "Today's Panchang & Sacred Thought" : 'Panchang & Sacred Thought'}*\n📍 City: ${localizedCityName} | 📆 ${formattedCardDate}\n📅 Tithi: ${panchang.tithi.current.paksha} ${panchang.tithi.current.name}\n⭐ Nakshatra: ${panchang.nakshatra.current.name}\n🧘 Yoga: ${panchang.yoga.current.name}\n\n🌅 *Sunrise:* ${sunrise} | 🌙 *Moonrise:* ${moonrise}\n🚩 *Deity of the Day:* ${devataInfo.deityName}\n✨ *Mantra:* ${devataInfo.mantra}\n\n🌟 *Abhijit Muhurta:* ${abhijitText}\n⚠️ *Rahu Kaal:* ${rahuText}\n\n📖 *Sacred Verse of the Day:*\n${verse.shloka}\n\n[Meaning]: ${verse.meaning}${senderText}\n\n📲 *Download Sanatan App (Google Play):*\nhttps://play.google.com/store/apps/details?id=cc.sanatan.app\n🌐 https://sanatan.cc\n\n— Sanatan Panchang: Your Authentic Daily Vedic Companion`;

      const dialogTitle = isHi
        ? 'आज का पञ्चाङ्ग WhatsApp पर शेयर करें'
        : "Share Today's Panchang on WhatsApp";

      if (Platform.OS !== 'web' && cardRef.current) {
        let uri: string | null = null;
        try {
          uri = await captureRef(cardRef, {
            format: 'png',
            quality: 1.0,
            result: 'tmpfile',
          });
        } catch {
          uri = null;
        }

        if (uri) {
          if (Platform.OS === 'android' && NativeModules.SanatanShare?.shareImageWithText) {
            try {
              await NativeModules.SanatanShare.shareImageWithText(uri, text, dialogTitle);
              return;
            } catch {
              // fallback below
            }
          }

          if (Platform.OS === 'ios') {
            try {
              await Share.share({
                url: uri,
                message: text,
                title: isHi ? 'आज का पञ्चाङ्ग' : "Today's Panchang",
              });
              return;
            } catch {
              // fallback below
            }
          }

          try {
            if (await Sharing.isAvailableAsync()) {
              await Sharing.shareAsync(uri, {
                mimeType: 'image/png',
                dialogTitle,
              });
              return;
            }
          } catch {
            // fallback to text share below
          }
        }
      }

      await Share.share({ message: text });
    } catch {
      // ignore
    } finally {
      isSharingRef.current = false;
      if (isMountedRef.current) {
        setIsSharing(false);
      }
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheetContainer,
            isDark && { backgroundColor: theme.surface, borderColor: theme.border, borderTopWidth: 1 },
            { paddingBottom: Math.max(20, insets.bottom + 12) },
          ]}
        >
          {/* Header Bar */}
          <View style={[styles.modalHeader, isDark && { borderBottomColor: theme.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.modalTitle, isDark && { color: theme.text }]}>
                {isHi ? 'दैनिक पञ्चाङ्ग शेयर कार्ड' : 'Daily Panchang Share Card'}
              </Text>
              <Text style={[styles.modalSubtitle, isDark && { color: theme.textMuted }]}>
                {isHi ? 'WhatsApp स्टेटस व परिवार ग्रुप्स के लिए' : 'Ready for WhatsApp Status & Family Groups'}
              </Text>
            </View>
            <TouchableOpacity
              testID="share-card-close-btn"
              accessibilityRole="button"
              accessibilityLabel={isHi ? 'बंद करें' : 'Close'}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={onClose}
              style={[styles.closeBtn, isDark && { backgroundColor: theme.cardMuted }]}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={22} color={isDark ? theme.textSecondary : '#71717a'} />
            </TouchableOpacity>
          </View>

          {/* Action Button: Fixed at the TOP right below header */}
          <View style={[styles.topActionContainer, isDark && { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
            <TouchableOpacity
              testID="share-card-btn"
              accessibilityRole="button"
              accessibilityLabel={isHi ? 'WhatsApp पर कार्ड शेयर करें' : 'Share Card on WhatsApp'}
              style={[styles.shareBtnPrimary, { minHeight: COMFORT_TOUCH_TARGET }]}
              onPress={handleShareCard}
              activeOpacity={0.8}
              disabled={isSharing}
            >
              {isSharing ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Ionicons name="logo-whatsapp" size={22} color="#ffffff" />
                  <Text style={styles.shareBtnPrimaryText}>
                    {isHi ? 'WhatsApp पर कार्ड शेयर करें' : 'Share Card on WhatsApp'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* The Captureable Visual Card */}
            <View ref={cardRef} collapsable={false} style={styles.captureCard}>
              {/* Sacred Corner Ornaments */}
              <View style={styles.cardBorderFrame}>
                {/* Card Top Branding */}
                <View style={styles.cardTopHeader}>
                  <Text style={styles.omBadge}>
                    {isHi ? '॥ ॐ श्री गणेशाय नमः ॥' : '॥ Om Sri Ganeshaya Namah ॥'}
                  </Text>
                  <Text style={styles.cardSuprabhat}>
                    {isHi
                      ? (isCardToday ? 'शुभ प्रभात • आज का पञ्चाङ्ग' : 'शुभ प्रभात • चयनित तिथि पञ्चाङ्ग')
                      : (isCardToday ? "Good Morning • Today's Panchang" : 'Good Morning • Selected Date Panchang')}
                  </Text>
                  <Text style={styles.cardCityText}>
                    📍 {localizedCityName} • {formattedCardDate}
                  </Text>
                </View>

                {/* Deity of the Day Banner */}
                <View style={styles.deityBanner}>
                  <Text style={styles.deityIcon}>🚩</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.deityBannerTitle}>
                      {isHi ? 'आज के वार अधिष्ठाता' : 'Presiding Deity of the Day'}
                    </Text>
                    <Text style={styles.deityBannerName}>
                      {isHi ? devataInfo.deityNameHi : devataInfo.deityName}
                    </Text>
                    <Text style={styles.deityMantra}>
                      {isHi ? devataInfo.mantraDevanagari : devataInfo.mantra}
                    </Text>
                  </View>
                </View>

                {/* Panchang Grid */}
                <View style={styles.panchangGrid}>
                  <View style={styles.gridItem}>
                    <Text style={styles.gridLabel}>{isHi ? 'तिथि' : 'Tithi'}</Text>
                    <Text style={styles.gridValue}>
                      {isHi
                        ? `${panchang.tithi.current.pakshaDevanagari} ${panchang.tithi.current.nameDevanagari}`
                        : `${panchang.tithi.current.paksha} ${panchang.tithi.current.name}`}
                    </Text>
                  </View>
                  <View style={styles.gridItem}>
                    <Text style={styles.gridLabel}>{isHi ? 'नक्षत्र' : 'Nakshatra'}</Text>
                    <Text style={styles.gridValue}>
                      {isHi ? panchang.nakshatra.current.nameDevanagari : panchang.nakshatra.current.name}
                    </Text>
                  </View>
                  <View style={styles.gridItem}>
                    <Text style={styles.gridLabel}>{isHi ? 'योग' : 'Yoga'}</Text>
                    <Text style={styles.gridValue}>
                      {isHi ? panchang.yoga.current.nameDevanagari : panchang.yoga.current.name}
                    </Text>
                  </View>
                  <View style={styles.gridItem}>
                    <Text style={styles.gridLabel}>{isHi ? 'करण' : 'Karana'}</Text>
                    <Text style={styles.gridValue}>
                      {isHi ? panchang.karana.current.nameDevanagari : panchang.karana.current.name}
                    </Text>
                  </View>
                </View>

                {/* Muhurta Highlight Bar */}
                <View style={styles.muhurtaBar}>
                  <View style={styles.muhurtaBadgeShubh}>
                    <Text style={styles.muhurtaBadgeLabel}>
                      {isHi ? '✨ अभिजित मुहूर्त' : '✨ Abhijit Muhurta'}
                    </Text>
                    <Text style={styles.muhurtaBadgeTime}>
                      {panchang.muhurtas.abhijitMuhurta
                        ? `${formatTime(panchang.muhurtas.abhijitMuhurta.startTime)} - ${formatTime(panchang.muhurtas.abhijitMuhurta.endTime)}`
                        : isHi ? 'आज वर्जित' : 'Not Today'}
                    </Text>
                  </View>
                  <View style={styles.muhurtaBadgeAshubh}>
                    <Text style={styles.muhurtaBadgeLabelAshubh}>
                      {isHi ? '⚠️ राहु काल' : '⚠️ Rahu Kaal'}
                    </Text>
                    <Text style={styles.muhurtaBadgeTimeAshubh}>
                      {formatTime(panchang.muhurtas.rahuKaal.startTime)} - {formatTime(panchang.muhurtas.rahuKaal.endTime)}
                    </Text>
                  </View>
                </View>

                {/* Celestial Sunrise & Moonrise Bar */}
                <View style={styles.celestialRow}>
                  <View style={styles.celestialItem}>
                    <Text style={styles.celestialEmoji}>🌅</Text>
                    <Text style={styles.celestialText}>
                      {isHi ? 'सूर्योदय:' : 'Sunrise:'} {formatTime(panchang.sunTimes.sunrise)}
                    </Text>
                  </View>
                  <View style={styles.celestialDivider} />
                  <View style={styles.celestialItem}>
                    <Text style={styles.celestialEmoji}>🌙</Text>
                    <Text style={styles.celestialText}>
                      {isHi ? 'चन्द्रोदय:' : 'Moonrise:'}{' '}
                      {panchang.moonTimes.moonrise
                        ? formatTime(panchang.moonTimes.moonrise)
                        : isHi ? 'दिन में' : 'Daytime'}
                    </Text>
                  </View>
                </View>

                {/* Sacred Shloka Box */}
                <View style={styles.shlokaBox}>
                  <Text style={styles.shlokaTitle}>
                    {isHi ? '📖 आज का कल्याणकारी श्लोक' : '📖 Sacred Verse of the Day'}
                  </Text>
                  <Text style={styles.shlokaText}>{verse.shloka}</Text>
                  <Text style={styles.shlokaMeaning}>
                    {isHi ? `[अर्थ]: ${verse.meaningHi}` : `[Meaning]: ${verse.meaning}`}
                  </Text>
                </View>

                {/* Personalized Sender Tag if provided */}
                {localizedUserName ? (
                  <View style={styles.senderPill}>
                    <Text style={styles.senderPillText}>
                      {isHi ? `🙏 सप्रेम प्रेषक: ${localizedUserName}` : `🙏 Warmly Sent By: ${localizedUserName}`}
                    </Text>
                  </View>
                ) : null}

                {/* Card Footer Watermark */}
                <View style={styles.cardFooter}>
                  <Text style={styles.footerBrand}>
                    {isHi ? 'सनातन पञ्चाङ्ग • sanatan.cc' : 'Sanatan Panchang • sanatan.cc'}
                  </Text>
                  <Text style={styles.footerTagline}>
                    {isHi ? 'प्रामाणिक वैदिक दिनचर्या एवं शुभ मुहूर्त' : 'Authentic Vedic Dinacharya & Shubh Muhurta'}
                  </Text>
                  <View style={styles.footerAppBadge}>
                    <Text style={styles.footerAppBadgeText}>📲 Google Play: Sanatan (cc.sanatan.app)</Text>
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>

          <View style={[styles.bottomCloseRow, isDark && { borderTopColor: theme.border }]}>
            <AppButton
              testID="share-card-done-btn"
              variant="outline"
              label={isHi ? 'बन्द करें' : 'Close'}
              onPress={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  modalTitle: {
    ...Typography.sectionHeading,
    color: '#18181b',
  },
  modalSubtitle: {
    ...Typography.bodyMuted,
    color: '#71717a',
    marginTop: 2,
  },
  closeBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    alignItems: 'center',
  },
  captureCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#fffdf5',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#fcd34d',
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
    overflow: 'hidden',
  },
  cardBorderFrame: {
    padding: 18,
  },
  cardTopHeader: {
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#fef3c7',
  },
  omBadge: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b45309',
    letterSpacing: 1,
  },
  cardSuprabhat: {
    fontSize: 20,
    fontWeight: '900',
    color: '#78350f',
    marginTop: 4,
  },
  cardCityText: {
    fontSize: 12.5,
    color: '#92400e',
    fontWeight: '600',
    marginTop: 3,
  },
  deityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#fef3c7',
    gap: 10,
  },
  deityIcon: {
    fontSize: 26,
  },
  deityBannerTitle: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: true,
    fontWeight: '700',
    color: '#b45309',
    textTransform: 'uppercase',
  },
  deityBannerName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#18181b',
    marginTop: 1,
  },
  deityMantra: {
    fontSize: 12.5,
    color: '#b45309',
    fontWeight: '700',
    marginTop: 2,
  },
  panchangGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  gridItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#fef3c7',
  },
  gridLabel: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: true,
    color: '#52525b',
    fontWeight: '700',
  },
  gridValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#18181b',
    marginTop: 2,
  },
  muhurtaBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  celestialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#fef3c7',
  },
  celestialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  celestialDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#fde68a',
  },
  celestialEmoji: {
    fontSize: 14,
  },
  celestialText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#44403c',
  },
  senderPill: {
    alignSelf: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  senderPillText: {
    fontSize: 12,
    lineHeight: 17,
    includeFontPadding: true,
    fontWeight: '800',
    color: '#b45309',
  },
  muhurtaBadgeShubh: {
    flex: 1,
    minWidth: 130,
    backgroundColor: '#ecfdf5',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  muhurtaBadgeLabel: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: true,
    fontWeight: '700',
    color: '#065f46',
  },
  muhurtaBadgeTime: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
    marginTop: 2,
  },
  muhurtaBadgeAshubh: {
    flex: 1,
    minWidth: 130,
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  muhurtaBadgeLabelAshubh: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: true,
    fontWeight: '700',
    color: '#991b1b',
  },
  muhurtaBadgeTimeAshubh: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b91c1c',
    marginTop: 2,
  },
  shlokaBox: {
    backgroundColor: '#fafaf9',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e7e5e4',
  },
  shlokaTitle: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: true,
    fontWeight: '800',
    color: '#57534e',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  shlokaText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '700',
    color: '#1c1917',
    marginTop: 6,
    fontFamily: Platform.OS === 'ios' ? 'Kohinoor Devanagari' : undefined,
  },
  shlokaMeaning: {
    fontSize: 12,
    lineHeight: 17,
    color: '#57534e',
    marginTop: 4,
  },
  cardFooter: {
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#fef3c7',
  },
  footerBrand: {
    fontSize: 12.5,
    lineHeight: 18,
    includeFontPadding: true,
    fontWeight: '800',
    color: '#b45309',
  },
  footerTagline: {
    fontSize: 12,
    lineHeight: 17,
    includeFontPadding: true,
    color: '#52525b',
    marginTop: 2,
  },
  footerAppBadge: {
    backgroundColor: '#fffbeb',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#fde68a',
    marginTop: 6,
  },
  footerAppBadgeText: {
    fontSize: 12,
    lineHeight: 17,
    includeFontPadding: true,
    fontWeight: '700',
    color: '#92400e',
  },
  bottomCloseRow: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  topActionContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  actionRow: {
    width: '100%',
    maxWidth: 380,
    flexDirection: 'column',
    gap: 10,
    marginTop: 16,
  },
  shareBtnPrimary: {
    backgroundColor: '#15803d', // Accessible high-contrast green for white text (5.1:1)
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
    shadowColor: '#15803d',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  shareBtnPrimaryText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  shareBtnTextCol: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  shareBtnSubtext: {
    color: '#ecfdf5',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    marginTop: 1,
  },
  shareBtnSubtextSecondary: {
    color: '#92400e',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    marginTop: 1,
  },
  shareBtnSecondary: {
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fde68a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  shareBtnSecondaryText: {
    color: '#b45309',
    fontSize: 14,
    fontWeight: '700',
  },
});
