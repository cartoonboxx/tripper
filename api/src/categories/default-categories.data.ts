import type { CategoryDomain } from './entities/category.entity.js';

export const defaultCategories: Record<CategoryDomain, string[]> = {
  expenses: ['Проживание', 'Транспорт', 'Питание', 'Развлечения', 'Прочее'],
  places: [
    'Достопримечательность',
    'Парк',
    'Музей',
    'Кафе',
    'Ресторан',
    'Рынок',
    'Смотровая площадка',
  ],
};
