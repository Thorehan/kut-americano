import { FULL_ORDER, SHORT_ORDER } from '@kut/core';
import { describe, expect, it } from 'vitest';
import type { SurenKayit } from '../src/net/surenOyun';
import { kartHali, kartMetni, kayitBilgisi, surenAdi, surenSatiri, yeniMacSorulur } from '../src/view/surenKart';

describe('süren oyun kartının yazıları', () => {
  it('bilinen her şey yazılır', () => {
    expect(surenSatiri({ mac: true, tur: 'short', masa: 'Çaylak', el: 3, toplam: 5 })).toBe('Kısa Maç · Çaylak · El 3 / 5');
  });
  it('bilinmeyen yazılmaz, yerine tahmin konmaz', () => {
    expect(surenSatiri({ mac: true, tur: 'full', masa: 'Esnaf' })).toBe('Tam Maç · Esnaf');
    expect(surenSatiri({ mac: true, masa: 'Esnaf', el: 2 })).toBe('Esnaf');
    expect(surenAdi({ mac: true })).toBe('Online maç');
    expect(surenAdi({ mac: false })).toBe('Arkadaş odası');
  });
  it('başka sekmede açıkken geri dönmek değil, buraya almak önerilir', () => {
    expect(kartMetni('don', { mac: true }).dugme).toBe('Oyuna Dön');
    expect(kartMetni('baska', { mac: true })).toEqual({ baslik: 'Başka sekmede açık', alt: 'Online maç', dugme: 'Buraya Al' });
  });
  it('internet yokken el sayısı yazılmaz: eskimiş olabilir', () => {
    expect(kartMetni('netyok', { mac: true, tur: 'short', el: 3, toplam: 5 }).alt).toBe('İnternet gelince dönebilirsin');
  });
});

const masaAdi = (id: string) => ({ caylak: 'Çaylak' })[id] ?? '';
const kayit = (k: Partial<SurenKayit> = {}): SurenKayit => ({ code: 'KUT1', token: 'j', mac: true, uzunluk: 'short', masa: 'caylak', el: 3, toplam: SHORT_ORDER.length, ...k });

describe('kayıttan karta', () => {
  it('Kısa ve Tam Maç adıyla yazılır', () => {
    expect(surenSatiri(kayitBilgisi(kayit(), masaAdi, true))).toBe(`Kısa Maç · Çaylak · El 3 / ${SHORT_ORDER.length}`);
    expect(surenSatiri(kayitBilgisi(kayit({ uzunluk: 'full', toplam: FULL_ORDER.length }), masaAdi, true))).toBe(`Tam Maç · Çaylak · El 3 / ${FULL_ORDER.length}`);
  });
  it('dört ellik türler "Tam Maç" sanılmaz: kayıtta ayrılmadıkları için türleri yazılmaz', () => {
    expect(surenSatiri(kayitBilgisi(kayit({ uzunluk: 'full', el: 2, toplam: 4 }), masaAdi, true))).toBe('Çaylak · El 2 / 4');
  });
  it('el yalnız tazeyse yazılır', () => {
    expect(surenSatiri(kayitBilgisi(kayit(), masaAdi, false))).toBe('Kısa Maç · Çaylak');
  });
});

describe('kartın hâli', () => {
  const h = (d: Partial<Parameters<typeof kartHali>[0]> = {}) => kartHali({ kayit: kayit(), yanit: 'suruyor', baska: false, offline: false, ...d });
  it('kayıt yoksa, oyun bittiyse ya da sunucuya henüz sorulmadıysa kart yok', () => {
    expect(h()).toBe('don');
    expect(h({ kayit: null })).toBeNull();
    expect(h({ yanit: 'bitti' })).toBeNull();
    expect(h({ yanit: 'yok' })).toBeNull();
    expect(h({ yanit: undefined })).toBeNull();
  });
  it('sunucuya ulaşılamadıysa oyun bitmiş sayılmaz', () => {
    expect(h({ yanit: 'ulasilamadi' })).toBe('don');
  });
  it('internet yoksa soluk, başka sekmedeyse "Buraya Al"', () => {
    expect(h({ offline: true, yanit: undefined })).toBe('netyok');
    expect(h({ baska: true, yanit: undefined })).toBe('baska');
    expect(h({ baska: true, offline: true })).toBe('netyok');
  });
  it('oyunu başlamamış oda süren oyun değildir', () => {
    const oda = kayit({ uzunluk: undefined, el: undefined, toplam: undefined });
    expect(h({ kayit: oda, yanit: 'lobi' })).toBeNull();
    expect(h({ kayit: oda, yanit: 'ulasilamadi' })).toBeNull();
    expect(h({ kayit: oda, offline: true })).toBe('netyok'); // sunucu "sürüyor" demişti
    expect(h({ kayit: oda, yanit: 'suruyor' })).toBe('don');
  });
});

describe('yeni maça girerken soru', () => {
  const s = (d: Partial<Parameters<typeof yeniMacSorulur>[0]> = {}) => yeniMacSorulur({ kayit: kayit(), yanit: 'suruyor', baska: false, ...d });
  it('dönülebilecek oyun varsa sorulur; sunucu henüz yanıt vermediyse de', () => {
    expect(s()).toBe(true);
    expect(s({ yanit: undefined })).toBe(true);
    expect(s({ yanit: 'ulasilamadi' })).toBe(true);
  });
  it('kaybedilecek oyun yoksa sorulmaz', () => {
    expect(s({ kayit: null })).toBe(false);
    expect(s({ yanit: 'bitti' })).toBe(false);
    expect(s({ yanit: 'lobi' })).toBe(false);
    expect(s({ baska: true })).toBe(false); // o oyun öbür sekmede sürer
  });
});
