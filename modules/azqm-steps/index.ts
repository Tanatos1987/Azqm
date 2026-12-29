import { requireOptionalNativeModule } from 'expo';

export type StepPermission = 'granted' | 'ask' | 'blocked';

/** Steps counted by the phone and the home-screen widgets (Kotlin in android/). */
export interface StepsModule {
  /** Google Play services on the phone are recent enough to count steps */
  isSupported(): boolean;
  permission(): Promise<StepPermission>;
  requestPermission(): Promise<StepPermission>;
  /** starts counting; needs the permission */
  start(): Promise<void>;
  stop(): Promise<void>;
  /** steps by day: reads up to 10 days back and returns everything the phone still knows */
  days(): Promise<Record<string, number>>;
  between(fromMs: number, toMs: number): Promise<number>;
  /** forgets everything counted until now */
  reset(): Promise<void>;
  /** the state the widgets show (src/utils/widgetState.ts) */
  setWidgets(json: string): void;
  /** opens the phone's own window for placing a widget; false when the home screen can't do it */
  pinWidget(size: 'small' | 'big'): boolean;
}

interface PermissionAnswer {
  granted: boolean;
  canAskAgain: boolean;
}

type Native = Omit<StepsModule, 'permission' | 'requestPermission'> & {
  getPermission(): Promise<PermissionAnswer>;
  requestPermission(): Promise<PermissionAnswer>;
};

const toPermission = (p: PermissionAnswer): StepPermission => (p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'blocked');

const native = requireOptionalNativeModule<Native>('AzqmSteps');

/** null when this build does not have it (iOS, web, tests) */
export const AzqmSteps: StepsModule | null = native && {
  isSupported: () => native.isSupported(),
  permission: () => native.getPermission().then(toPermission),
  requestPermission: () => native.requestPermission().then(toPermission),
  start: () => native.start(),
  stop: () => native.stop(),
  days: () => native.days(),
  between: (from, to) => native.between(from, to),
  reset: () => native.reset(),
  setWidgets: (json) => native.setWidgets(json),
  pinWidget: (size) => native.pinWidget(size),
};
