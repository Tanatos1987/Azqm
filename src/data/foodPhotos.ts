import type { ImageSourcePropType } from 'react-native';
import type { FoodCategory } from '@/types';

/**
 * One photo per food group (owner's pick, 24.11.2026: option В — "photos of the food as icons"), all in one style:
 * top-down, dark navy stone, soft light; generated with Qwen-Image (Apache-2.0), sweets, sauces and drinks with
 * Gemini, 160 px WebP (~5 KB each). An unknown group falls back to its line icon (src/components/LineIcon.tsx).
 */
export const FOOD_PHOTOS: Record<FoodCategory, ImageSourcePropType> = {
  meat: require('../../assets/food/meat.webp'),
  deli: require('../../assets/food/deli.webp'),
  fish: require('../../assets/food/fish.webp'),
  eggs: require('../../assets/food/eggs.webp'),
  dairy: require('../../assets/food/dairy.webp'),
  cheese: require('../../assets/food/cheese.webp'),
  fats: require('../../assets/food/fats.webp'),
  vegetables: require('../../assets/food/vegetables.webp'),
  fruits: require('../../assets/food/fruits.webp'),
  nuts: require('../../assets/food/nuts.webp'),
  legumes: require('../../assets/food/legumes.webp'),
  grains: require('../../assets/food/grains.webp'),
  sweets: require('../../assets/food/sweets.webp'),
  sauces: require('../../assets/food/sauces.webp'),
  drinks: require('../../assets/food/drinks.webp'),
  alcohol: require('../../assets/food/alcohol.webp'),
  dishes: require('../../assets/food/dishes.webp'),
  custom: require('../../assets/food/custom.webp'),
};

export function foodPhoto(key: string): ImageSourcePropType | undefined {
  return FOOD_PHOTOS[key as FoodCategory];
}
