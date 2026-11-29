import { createContext, useCallback, useContext, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';

type Cue = 'tap' | 'add' | 'scan' | 'success' | 'warning';
const Sound = createContext<(cue: Cue) => void>(() => {});

export function SoundProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const tap = useAudioPlayer(require('../assets/audio/tap.wav'));
  const add = useAudioPlayer(require('../assets/audio/add.wav'));
  const scan = useAudioPlayer(require('../assets/audio/scan.wav'));
  const success = useAudioPlayer(require('../assets/audio/success.wav'));
  const warning = useAudioPlayer(require('../assets/audio/warning.wav'));

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    for (const player of [tap, add, scan, success, warning]) player.volume = 0.58;
  }, [tap, add, scan, success, warning]);

  const play = useCallback((cue: Cue) => {
    if (!enabled) return;
    const player = { tap, add, scan, success, warning }[cue];
    void player.seekTo(0).then(() => player.play()).catch(() => {});
  }, [enabled, tap, add, scan, success, warning]);

  return <Sound.Provider value={play}>{children}</Sound.Provider>;
}

export const useSound = () => useContext(Sound);

export function ActionPressable({ cue = 'tap', onPress, ...props }: ComponentProps<typeof Pressable> & { cue?: Cue | false }) {
  const play = useSound();
  return <Pressable {...props} onPress={onPress && (event => {
    if (cue) play(cue);
    onPress(event);
  })} />;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) setReduced(value);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return reduced;
}
