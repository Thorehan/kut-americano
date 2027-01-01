import { describe, expect, it } from 'vitest';
import { CIFT_MS, CiftDokun } from '../src/view/ciftDokun';

// ıstakadaki taş: 58 × 80, üst kenarı 504; seçilince 16 yükselir
const A = { x: 100, y: 504, width: 58, height: 80 };
const YUKARIDA = { ...A, y: 488 };

/** İlk dokunuş: basılır, taş alır. */
const ilk = (kutu = A, x = 129, y = 580, at = 1000) => {
  const c = new CiftDokun();
  c.basti(1, x, y, at - 50, 7);
  expect(c.kime(7, at)).toBe(7);
  expect(c.dokundu(7, at, kutu)).toBe(false);
  expect(c.birakti(1, x, y, at)).toBeNull();
  return c;
};

describe('ıstakadaki taşa çift dokunma', () => {
  it('taş yükselince boşlukta kalan ikinci dokunuş yine o taşındır', () => {
    const c = ilk();
    expect(c.basti(1, 130, 578, 1100, 'bos')).toBe(true);
    expect(c.birakti(1, 131, 579, 1150)).toBe(7);
    expect(c.dokundu(7, 1150, YUKARIDA)).toBe(true);
  });

  it('seçili taş inince üst kenarına gelen ikinci dokunuş da o taşındır', () => {
    const c = ilk(YUKARIDA, 129, 492);
    expect(c.basti(1, 129, 492, 1100, 'bos')).toBe(true);
    expect(c.birakti(1, 129, 492, 1150)).toBe(7);
  });

  it('taşa basılıp kalkış boşlukta kalırsa (taş o sırada yükseliyor) çift sayılır', () => {
    const c = ilk();
    expect(c.basti(1, 129, 575, 1060, 7)).toBe(false);
    expect(c.birakti(1, 129, 575, 1110)).toBe(7);
  });

  it('inen taşın altından çıkan komşuya gelen ikinci dokunuş ilk taşın; uzaktaysa komşunun', () => {
    const yakin = ilk(YUKARIDA, 129, 492);
    yakin.basti(1, 132, 495, 1100, 8);
    expect(yakin.kime(8, 1150)).toBe(7);
    const uzak = ilk(YUKARIDA, 110, 560);
    uzak.basti(1, 155, 560, 1100, 8);
    expect(uzak.kime(8, 1150)).toBe(8);
    expect(uzak.dokundu(8, 1150, A)).toBe(false);
  });

  it('yan yana iki taşı hızlı seçmek çift sayılmaz', () => {
    const c = ilk(A, 156, 540);
    c.basti(1, 161, 540, 1060, 8);
    expect(c.kime(8, 1100)).toBe(8);
  });

  it('süre geçtiyse ya da taşın dışına dokunulduysa masa dokunuşu olarak kalır', () => {
    expect(ilk().basti(1, 129, 580, 1000 + CIFT_MS, 'bos')).toBe(false);
    expect(ilk().basti(1, 129, 590, 1100, 'bos')).toBe(false);
    const gec = ilk();
    expect(gec.basti(1, 129, 580, 1200, 'bos')).toBe(true);
    expect(gec.birakti(1, 129, 580, 1000 + CIFT_MS)).toEqual({ x: 129, y: 580 });
  });

  it('kayan parmak, sürükleme ve basılı tutma çift sayılmaz', () => {
    const kayan = ilk();
    kayan.basti(1, 129, 580, 1100, 'bos');
    expect(kayan.birakti(1, 129, 560, 1150)).toBeNull();
    const surukle = ilk();
    surukle.basti(1, 129, 570, 1100, 7);
    surukle.vazgec();
    expect(surukle.birakti(1, 129, 570, 1150)).toBeNull();
  });

  it('düğme ya da pencere üstüne gelen dokunuş taşa gitmez', () => {
    const c = ilk();
    expect(c.basti(1, 129, 580, 1100, 'baska')).toBe(false);
    expect(c.birakti(1, 129, 580, 1150)).toBeNull();
  });

  it('inen taşın arkasındaki tutamağa denk gelen ikinci dokunuş taşındır; tek dokunuş ve çekiş tutamağın', () => {
    const c = ilk(YUKARIDA, 129, 490);
    c.basti(1, 130, 491, 1100, 'tutamak');
    expect(c.ikincisi(1, 1150)).toBe(true);
    expect(c.birakti(1, 130, 491, 1150)).toBe(7);
    const gec = ilk(YUKARIDA, 129, 490);
    gec.basti(1, 130, 491, 1100, 'tutamak');
    expect(gec.ikincisi(1, 1000 + CIFT_MS)).toBe(false);
    expect(gec.birakti(1, 130, 491, 1000 + CIFT_MS)).toBeNull();
    const tek = new CiftDokun();
    tek.basti(1, 130, 491, 1100, 'tutamak');
    expect(tek.ikincisi(1, 1150)).toBe(false);
  });

  it('üçüncü dokunuş yeni bir ilk dokunuştur', () => {
    const c = ilk();
    c.basti(1, 129, 580, 1100, 'bos');
    c.birakti(1, 129, 580, 1150);
    expect(c.dokundu(7, 1150, YUKARIDA)).toBe(true);
    c.basti(1, 129, 550, 1200, 7);
    expect(c.dokundu(7, 1250, A)).toBe(false);
  });
});
