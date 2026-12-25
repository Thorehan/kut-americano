import { Color, Tile, tileName } from './tiles';

/**
 * Taş geçen uyarıların parçalı biçimi: istemci yazıyı düz, taşı küçük taş resmiyle çizer (renk adı yazılmaz).
 * Düz metin (`text`) her zaman yanındadır; parçayı bilmeyen istemci onu gösterir.
 */
export type MsgTile = { color: Color; value: number } | { joker: true };
export type MsgPart = string | MsgTile;

export interface Message {
  text: string;
  parts: MsgPart[];
}

/** Metin ile parçası ayrı yazılan dilim; `part` yoksa dilim yalnız düz metinde geçer. */
export interface Piece {
  text: string;
  part?: MsgPart;
}

/** Taş: düz metinde adı, parçalı biçimde resmi. small: cümle içinde küçük harfle ("mavi 12"). */
export function tilePiece(t: Pick<Tile, 'color' | 'value' | 'joker'>, small = false): Piece {
  const name = tileName(t as Tile);
  return { text: small ? name.toLocaleLowerCase('tr') : name, part: t.joker || !t.color ? { joker: true } : { color: t.color, value: t.value } };
}

/** msg`${tilePiece(t)} bu pere işlenemez.` → düz metin + parçalar (yan yana yazılar tek parçada birleşir). */
export function msg(strings: TemplateStringsArray, ...vals: (string | number | Piece | Piece[])[]): Message {
  let text = '';
  const parts: MsgPart[] = [];
  const add = (p: MsgPart | undefined) => {
    if (p === undefined || p === '') return;
    if (typeof p === 'string' && typeof parts[parts.length - 1] === 'string') parts[parts.length - 1] += p;
    else parts.push(p);
  };
  strings.forEach((s, i) => {
    text += s;
    add(s);
    const v = vals[i];
    if (v === undefined) return;
    for (const p of Array.isArray(v) ? v : [typeof v === 'object' ? v : { text: String(v), part: String(v) }]) {
      text += p.text;
      add(p.part);
    }
  });
  return { text, parts };
}
