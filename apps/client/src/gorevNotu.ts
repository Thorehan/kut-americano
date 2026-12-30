import { type TaskDef, refreshTasks, taskDef } from './progress';
import { profile } from './profile';

/** "Görev tamamlandı" bildirimi: masada kart olarak gösterilemediyse dönülen ekranda bu yazıyla çıkar (kart: ui/gorevKarti.ts). */
export const gorevYazisi = (t: Pick<TaskDef, 'text'>): string => `Görev tamamlandı: ${t.text} · ödülünü Görevler'den al`;

let kalan: string[] = [];

/** Masadan, bu görevlerin bildirimi çıkmadan ayrılındı (el yarıda bırakıldı ya da sıradaki bildirim beklenmedi). */
export function gorevBirakildi(gorevler: readonly TaskDef[]) {
  for (const t of gorevler) if (!kalan.includes(t.id)) kalan.push(t.id);
}

/** Gösterilecek yazılar, tamamlanma sırasıyla; bir kez verilir. Ödülü alınmış ya da günü geçmiş görev çıkmaz. */
export function gorevNotlariAl(): string[] {
  const ids = kalan;
  kalan = [];
  if (!ids.length) return [];
  refreshTasks();
  const { daily, weekly } = profile().tasks;
  return ids.flatMap((id) => {
    const t = [...daily, ...weekly].find((x) => x.id === id);
    const d = taskDef(id);
    return t && d && !t.claimed && t.progress >= d.target ? [gorevYazisi(d)] : [];
  });
}
