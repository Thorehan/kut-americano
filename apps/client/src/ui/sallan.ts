/**
 * Yatay sallanma, yerinden kaydırmadan: her adımda nesne "asıl yer + pay"a konur, 0 payla tam asıl yerine döner.
 * Sallanırken başkası nesneyi taşırsa (yerleşim, pencere kayması) yeni yer asıl yer olur; eskiye çekilmez.
 */
export function sallanma(o: { x: number }): (pay: number) => void {
  let asil = o.x;
  let son = o.x;
  return (pay) => {
    if (o.x !== son) asil = o.x;
    o.x = son = asil + pay;
  };
}
