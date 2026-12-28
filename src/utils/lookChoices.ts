import { BODY_STYLES, PERSON_CHOICES, type BodyStyle, type PersonChoice } from '@/components/figure/body';
import { oneOf } from './proChoice';

export type TodayView = 'plate' | 'clock';
export const TODAY_VIEWS: readonly TodayView[] = ['plate', 'clock'];
/** the Today views that need Azqm Pro; the plate is free */
export const PRO_TODAY_VIEWS: readonly TodayView[] = ['clock'];

export interface LookChoices {
  /** the figure on Progress */
  bodyStyle: BodyStyle;
  /** which of the Gemini people; 'auto' = by sex and age */
  bodyPerson: PersonChoice;
  /** the day on Today: the living plate or the 24-hour clock */
  todayView: TodayView;
}

export const LOOK_DEFAULTS: LookChoices = { bodyStyle: 'person', bodyPerson: 'auto', todayView: 'plate' };

/** Reads the three choices from saved settings or a backup; anything missing or unknown becomes the default. */
export function lookChoices(saved: { [K in keyof LookChoices]?: unknown } & Record<string, unknown>): LookChoices {
  return {
    bodyStyle: oneOf(saved.bodyStyle, BODY_STYLES, LOOK_DEFAULTS.bodyStyle),
    bodyPerson: oneOf(saved.bodyPerson, PERSON_CHOICES, LOOK_DEFAULTS.bodyPerson),
    todayView: oneOf(saved.todayView, TODAY_VIEWS, LOOK_DEFAULTS.todayView),
  };
}
