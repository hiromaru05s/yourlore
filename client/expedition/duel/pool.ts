import type {CardDef} from './src/shared/types';
// Reject even partial dependencies such as an alternative market effect,
// a condition on purchase cost, or a generator of the Dark Merchant.
export function allowed(card:CardDef) {
  return !card.quick && !['SLUM','Q_CASTLE'].includes(card.id) &&
    !/購入|マーケット|提示更新|在庫|闇商人|買い占め|買う|買った|구매|마켓|제시|구입|\bpurchas\w*\b|\bbuy\b|\bmarket\b|\bsupply\b/i.test([card.textJa,card.text,card.textEn].join(' '));
}
