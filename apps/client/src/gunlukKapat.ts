import { today } from './profile';

/** Günlük ödül penceresinin çarpıyla kapatıldığı gün; o gün menüde kendiliğinden bir daha açılmaz. */
const KEY = 'kut-gunluk-kapandi';
let bellek: string | null = null; // cihaz depolamaya izin vermiyorsa uygulama kapanana dek

export function gunlukKapatildi(): void {
  bellek = today();
  try {
    localStorage.setItem(KEY, bellek);
  } catch {
    /* depolama yok */
  }
}

export function gunlukBugunKapali(): boolean {
  let gun = bellek;
  try {
    gun = localStorage.getItem(KEY);
  } catch {
    /* depolama yok */
  }
  return gun === today();
}
