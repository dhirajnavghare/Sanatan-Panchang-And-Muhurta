import { Platform } from 'react-native';

type SacredAudioModule = typeof import('@/src/services/sacredAudio');
type HapticsModule = typeof import('expo-haptics');

function loadFreshAudio(): SacredAudioModule {
  let mod!: SacredAudioModule;
  jest.isolateModules(() => {
    mod = jest.requireActual<SacredAudioModule>('@/src/services/sacredAudio');
  });
  return mod;
}

describe('sacredAudio Web Synthesis, Native Fallback & Error Resilience', () => {
  const originalOS = Platform.OS;
  const originalWindow = (globalThis as any).window;
  const originalNavigator = (globalThis as any).navigator;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    (globalThis as any).window = originalWindow;
    (globalThis as any).navigator = originalNavigator;
  });

  it('synthesizes temple bell and shankh naad via Web Audio API and resumes suspended context', () => {
    const startMock = jest.fn();
    const stopMock = jest.fn();
    const resumeMock = jest.fn().mockResolvedValue(undefined);
    const createOsc = () => ({
      type: 'sine',
      frequency: {
        setValueAtTime: jest.fn(),
        exponentialRampToValueAtTime: jest.fn(),
      },
      connect: jest.fn(),
      start: startMock,
      stop: stopMock,
    });
    const createGain = () => ({
      gain: {
        setValueAtTime: jest.fn(),
        linearRampToValueAtTime: jest.fn(),
        exponentialRampToValueAtTime: jest.fn(),
      },
      connect: jest.fn(),
    });
    const createBiquadFilter = () => ({
      type: 'lowpass',
      frequency: { setValueAtTime: jest.fn() },
      connect: jest.fn(),
    });
    const mockAudioCtx = {
      state: 'suspended',
      currentTime: 10,
      destination: {},
      resume: resumeMock,
      createOscillator: jest.fn(createOsc),
      createGain: jest.fn(createGain),
      createBiquadFilter: jest.fn(createBiquadFilter),
    };

    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    (globalThis as any).window = {
      AudioContext: jest.fn(() => mockAudioCtx),
    };

    const audio = loadFreshAudio();
    audio.playTempleBell(0.75);
    audio.playShankhNaad(0.6);
    audio.preloadSacredAudio();

    expect(resumeMock).toHaveBeenCalled();
    // 5 harmonics for temple bell + 3 tones for shankh naad
    expect(startMock).toHaveBeenCalledTimes(8);
    expect(stopMock).toHaveBeenCalledTimes(8);
  });

  it('handles missing or throwing Web AudioContext gracefully', () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    (globalThis as any).window = {};
    const audio = loadFreshAudio();
    expect(() => audio.playTempleBell(1.0)).not.toThrow();
    expect(() => audio.playShankhNaad(1.0)).not.toThrow();

    (globalThis as any).window = {
      AudioContext: jest.fn(() => {
        throw new Error('blocked');
      }),
    };
    expect(() => audio.playTempleBell(1.0)).not.toThrow();
    expect(() => audio.playShankhNaad(1.0)).not.toThrow();
  });

  it('triggers navigator.vibrate on web for every haptic pattern and respects hapticsEnabled=false', async () => {
    const vibrateMock = jest.fn();
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    (globalThis as any).navigator = { vibrate: vibrateMock };

    const audio = loadFreshAudio();
    await audio.triggerHaptic('bead', true);
    await audio.triggerHaptic('quarter', true);
    await audio.triggerHaptic('malaComplete', true);
    await audio.triggerHaptic('tap', true);
    await audio.triggerHaptic('bead', false);

    expect(vibrateMock).toHaveBeenNthCalledWith(1, 12);
    expect(vibrateMock).toHaveBeenNthCalledWith(2, [25, 30, 25]);
    expect(vibrateMock).toHaveBeenNthCalledWith(3, [60, 40, 80, 40, 120]);
    expect(vibrateMock).toHaveBeenNthCalledWith(4, 15);
    expect(vibrateMock).toHaveBeenCalledTimes(4);
  });

  it('clamps volume to [0, 1], handles unloaded timeout, and deduplicates listener wait on native', async () => {
    jest.useFakeTimers();
    try {
      Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
      const removeSub = jest.fn();
      const mockPlayer = {
        isLoaded: false,
        duration: 0,
        currentTime: 0,
        playing: false,
        volume: 1,
        play: jest.fn(),
        seekTo: jest.fn().mockResolvedValue(undefined),
        addListener: jest.fn(() => ({ remove: removeSub })),
      };

      jest.doMock('expo-audio', () => ({
        createAudioPlayer: jest.fn(() => mockPlayer),
        setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
      }));

      const flushMicrotasks = async () => {
        for (let i = 0; i < 8; i++) {
          await Promise.resolve();
        }
      };

      const audio = loadFreshAudio();
      audio.playTempleBell(5.0);
      audio.playTempleBell(-2.0);
      expect(mockPlayer.volume).toBe(0);

      await flushMicrotasks();
      expect(mockPlayer.addListener).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(1600);
      await flushMicrotasks();
      expect(removeSub).toHaveBeenCalled();
      expect(mockPlayer.play).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('swallows native Haptics rejections safely', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    let audio!: SacredAudioModule;
    let freshHaptics!: HapticsModule;
    jest.isolateModules(() => {
      freshHaptics = jest.requireMock<HapticsModule>('expo-haptics');
      jest.spyOn(freshHaptics, 'impactAsync').mockRejectedValueOnce(new Error('no vibrator'));
      audio = jest.requireActual<SacredAudioModule>('@/src/services/sacredAudio');
    });
    await expect(audio.triggerHaptic('heavy', true)).resolves.toBeUndefined();
    expect(freshHaptics.impactAsync).toHaveBeenCalled();
  });
});
