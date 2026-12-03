import {message, type MessageDescriptor} from '../../../i18n';

export const SUMMARIZE: [number, MessageDescriptor][] = [
  [9, message('Sum')],
  [3, message('Count')],
  [1, message('Average')],
  [4, message('Max')],
  [5, message('Min')],
  [6, message('Product')],
  [2, message('Count numbers')],
  [7, message('Standard deviation')],
  [8, message('Population standard deviation')],
  [10, message('Variance')],
  [11, message('Population variance')],
];

export const SHOW_AS: [number, MessageDescriptor][] = [
  [0, message('No calculation')],
  [7, message('% of grand total')],
  [6, message('% of column total')],
  [5, message('% of row total')],
  [2, message('% of')],
  [10, message('% of parent row total')],
  [11, message('% of parent column total')],
  [9, message('% of parent total')],
  [1, message('Difference from')],
  [3, message('% difference from')],
  [4, message('Running total in')],
  [12, message('% running total in')],
  [14, message('Rank smallest to largest')],
  [13, message('Rank largest to smallest')],
  [8, message('Index')],
];
