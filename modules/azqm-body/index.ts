import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type React from 'react';
import type { ViewProps } from 'react-native';

export type NativeBodyKind = 'person' | 'mannequin' | 'scan';

export interface AzqmBodyProps extends ViewProps {
  kind: NativeBodyKind;
  /** the living person */
  person: 'm1' | 'm2' | 'w1' | 'w2';
  /** the mannequin and the scanner */
  sex: 'male' | 'female';
  /** −1.1 … 1.15; 0 is the filmed (or middle) body. The view eases towards it. */
  shape: number;
  /** false = one still picture that follows `shape` */
  playing: boolean;
  /** the first picture is on the screen */
  onReady?: () => void;
  /** the phone cannot draw it; show something else */
  onFail?: (e: { nativeEvent: { reason: string } }) => void;
}

/** The figure drawn by the phone's graphics chip, or null when this build does not have it (iOS, web, tests). */
export const AzqmBodyView: React.ComponentType<AzqmBodyProps> | null = requireOptionalNativeModule('AzqmBody') ? requireNativeView<AzqmBodyProps>('AzqmBody') : null;
