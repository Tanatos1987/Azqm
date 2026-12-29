import type { ImageSourcePropType } from 'react-native';
import type { FoodCategory } from '@/types';

/** The empty plate and one portion per food group, all photographed from straight above; made by scripts/plate. */
export const PLATE_PICTURE: ImageSourcePropType = require('../../assets/plate/plate.webp');

export const PLATE_PIECES: Record<FoodCategory, ImageSourcePropType> = {
  meat: require('../../assets/plate/meat.webp'),
  deli: require('../../assets/plate/deli.webp'),
  fish: require('../../assets/plate/fish.webp'),
  eggs: require('../../assets/plate/eggs.webp'),
  dairy: require('../../assets/plate/dairy.webp'),
  cheese: require('../../assets/plate/cheese.webp'),
  fats: require('../../assets/plate/fats.webp'),
  vegetables: require('../../assets/plate/vegetables.webp'),
  fruits: require('../../assets/plate/fruits.webp'),
  nuts: require('../../assets/plate/nuts.webp'),
  legumes: require('../../assets/plate/legumes.webp'),
  grains: require('../../assets/plate/grains.webp'),
  sweets: require('../../assets/plate/sweets.webp'),
  sauces: require('../../assets/plate/sauces.webp'),
  drinks: require('../../assets/plate/drinks.webp'),
  alcohol: require('../../assets/plate/alcohol.webp'),
  dishes: require('../../assets/plate/dishes.webp'),
  custom: require('../../assets/plate/custom.webp'),
};
