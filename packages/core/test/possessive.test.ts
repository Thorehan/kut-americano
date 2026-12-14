import { describe, expect, it } from 'vitest';
import { dative, possessive } from '../src/nametext';

describe('possessive (tamlayan eki)', () => {
  it('ünlü uyumu ve kaynaştırma', () => {
    expect(possessive('Lale')).toBe("Lale'nin");
    expect(possessive('Çınar')).toBe("Çınar'ın");
    expect(possessive('Martı')).toBe("Martı'nın");
    expect(possessive('Ortak')).toBe("Ortak'ın");
    expect(possessive('Sen')).toBe("Sen'in");
    expect(possessive('Okan')).toBe("Okan'ın");
    expect(possessive('Burcu')).toBe("Burcu'nun");
    expect(possessive('Göktürk')).toBe("Göktürk'ün");
    expect(possessive('Ümmü')).toBe("Ümmü'nün");
    expect(possessive('ŞİMŞEK')).toBe("ŞİMŞEK'in");
  });
  it('sayıyla biten adlar okunuşa göre', () => {
    expect(possessive('Bot 1')).toBe("Bot 1'in");
    expect(possessive('Bot 2')).toBe("Bot 2'nin");
    expect(possessive('Bot 3')).toBe("Bot 3'ün");
    expect(possessive('Oyuncu 41526')).toBe("Oyuncu 41526'nın");
    expect(possessive('Oyuncu 10')).toBe("Oyuncu 10'un");
    expect(possessive('Oyuncu 40')).toBe("Oyuncu 40'ın");
    expect(possessive('Oyuncu 100')).toBe("Oyuncu 100'ün");
    expect(possessive('Oyuncu 2000')).toBe("Oyuncu 2000'in");
    expect(possessive('Oyuncu 9')).toBe("Oyuncu 9'un");
  });
  it('harfsiz ad', () => {
    expect(possessive('XYZ')).toBe("XYZ'in");
  });
});

describe('dative (yönelme eki)', () => {
  it('ünlü uyumu ve kaynaştırma', () => {
    expect(dative('Lale')).toBe("Lale'ye");
    expect(dative('Çınar')).toBe("Çınar'a");
    expect(dative('Martı')).toBe("Martı'ya");
    expect(dative('Ortak')).toBe("Ortak'a");
    expect(dative('Bot 3')).toBe("Bot 3'e");
    expect(dative('Bot 2')).toBe("Bot 2'ye");
    expect(dative('Oyuncu 10')).toBe("Oyuncu 10'a");
    expect(dative('Göktürk')).toBe("Göktürk'e");
  });
});
