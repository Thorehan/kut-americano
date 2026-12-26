/** Eli bitiren için kısa cümle: 0 numaralı koltuk hep bu cihazdaki oyuncudur ("Sen bitirdin"), öbürleri adıyla. */
export function bitirdiYazi(seat: number, name: string): string {
  return seat === 0 ? 'Sen bitirdin' : `${name} bitirdi`;
}
