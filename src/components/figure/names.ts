import { tr } from '@/i18n';
import type { BodyStyle } from './body';

export function bodyStyleName(style: BodyStyle): string {
  return { person: () => tr('Жив човек', 'Living person'), mannequin: () => tr('3D манекен', '3D mannequin'), scan: () => tr('Скенер', 'Scanner') }[style]();
}
