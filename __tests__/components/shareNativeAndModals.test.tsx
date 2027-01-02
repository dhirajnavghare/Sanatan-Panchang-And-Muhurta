import React from 'react';
import { NativeModules, Platform, Share } from 'react-native';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react-native';
import * as viewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { DailyRashiCard } from '@/src/components/DailyRashiCard';
import { DailyPanchangCardModal } from '@/src/components/DailyPanchangCardModal';
import { calculatePanchang, PRESET_CITIES } from '@/src/core/panchang';
import { SACRED_DAILY_VERSES, WEEKDAY_DEVATAS } from '@/src/services/dinacharya';
import { LanguageProvider } from '@/src/core/i18n/LanguageContext';

describe('Native Card Sharing Paths (Android SanatanShare, iOS & Fallback)', () => {
  const originalOS = Platform.OS;
  const originalSanatanShare = NativeModules.SanatanShare;
  const samplePanchang = calculatePanchang('2026-11-08', PRESET_CITIES[0]);

  afterEach(async () => {
    await cleanup();
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    NativeModules.SanatanShare = originalSanatanShare;
    jest.restoreAllMocks();
  });

  it('invokes NativeModules.SanatanShare.shareImageWithText on Android for DailyRashiCard', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const nativeShare = jest.fn().mockResolvedValue(true);
    NativeModules.SanatanShare = { shareImageWithText: nativeShare };
    jest.spyOn(viewShot, 'captureRef').mockResolvedValue('file:///data/user/0/cc.sanatan.app/cache/rashi.png');

    await render(
      <DailyRashiCard
        moonRashiIndex={0}
        savedRashiIndex={0}
        isHi={true}
        referenceDate={new Date('2026-11-08T12:00:00Z')}
      />
    );

    await fireEvent.press(screen.getByTestId('rashi-share-whatsapp-btn'));
    await waitFor(() => {
      expect(nativeShare).toHaveBeenCalledTimes(1);
    });
    expect(nativeShare).toHaveBeenCalledWith(
      'file:///data/user/0/cc.sanatan.app/cache/rashi.png',
      expect.stringContaining('दैनिक वैदिक राशिफल'),
      expect.any(String)
    );
  });

  it('falls back cleanly to Share.share text when captureRef fails on Android', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    NativeModules.SanatanShare = undefined;
    jest.spyOn(viewShot, 'captureRef').mockRejectedValue(new Error('capture failed'));
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);

    await render(
      <LanguageProvider>
        <DailyPanchangCardModal
          visible={true}
          onClose={jest.fn()}
          panchang={samplePanchang}
          cityName="Ujjain"
          devataInfo={WEEKDAY_DEVATAS[0]}
          verse={SACRED_DAILY_VERSES[0]}
          isHi={false}
        />
      </LanguageProvider>
    );

    await fireEvent.press(screen.getByTestId('share-card-btn'));
    await waitFor(() => {
      expect(shareSpy).toHaveBeenCalledTimes(1);
    });
    expect(shareSpy.mock.calls[0][0].message).toContain('Panchang & Sacred Thought');
  });

  it('uses iOS Share.share with url + message when captureRef succeeds', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    jest.spyOn(viewShot, 'captureRef').mockResolvedValue('file:///tmp/card.png');
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);
    jest.spyOn(Sharing, 'isAvailableAsync').mockResolvedValue(true);

    await render(
      <LanguageProvider>
        <DailyPanchangCardModal
          visible={true}
          onClose={jest.fn()}
          panchang={samplePanchang}
          cityName="Ujjain"
          devataInfo={WEEKDAY_DEVATAS[0]}
          verse={SACRED_DAILY_VERSES[0]}
          isHi={true}
        />
      </LanguageProvider>
    );

    await fireEvent.press(screen.getByTestId('share-card-btn'));
    await waitFor(() => {
      expect(shareSpy).toHaveBeenCalledTimes(1);
    });
    expect(shareSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'file:///tmp/card.png',
        message: expect.stringContaining('पञ्चाङ्ग एवं सुविचार'),
      })
    );
  });
});
