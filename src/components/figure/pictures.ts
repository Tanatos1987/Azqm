import type { ImageSourcePropType } from 'react-native';
import type { Sex } from '@/types';
import type { BodyStyle, PersonId } from './body';

/** Small see-through pictures of the figures for the choice sheet: people by scripts/body, the 3D ones from the same mesh. */
export const FIGURE_PICTURES = {
  m1: require('../../../assets/figure/m1.webp'),
  m2: require('../../../assets/figure/m2.webp'),
  w1: require('../../../assets/figure/w1.webp'),
  w2: require('../../../assets/figure/w2.webp'),
  'mannequin-male': require('../../../assets/figure/mannequin-male.webp'),
  'mannequin-female': require('../../../assets/figure/mannequin-female.webp'),
  'scan-male': require('../../../assets/figure/scan-male.webp'),
  'scan-female': require('../../../assets/figure/scan-female.webp'),
} satisfies Record<PersonId | `${Exclude<BodyStyle, 'person'>}-${Sex}`, ImageSourcePropType>;
