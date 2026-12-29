import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

function useSetting(read: () => Promise<boolean>, event: 'reduceMotionChanged' | 'screenReaderChanged'): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    read().then((v) => alive && setOn(v));
    const sub = AccessibilityInfo.addEventListener(event, setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, [read, event]);
  return on;
}

const readMotion = () => AccessibilityInfo.isReduceMotionEnabled();
const readReader = () => AccessibilityInfo.isScreenReaderEnabled();

/** The phone's "remove animations" setting. False until it is read, so ask before the moment it matters. */
export const useReduceMotion = () => useSetting(readMotion, 'reduceMotionChanged');

/** TalkBack or another screen reader is on. */
export const useScreenReader = () => useSetting(readReader, 'screenReaderChanged');
