# K22 emote ön sesleri

Emote başına tek dosya, adı emote anahtarı: `selam.m4a`, `gul.m4a`, `dusun.m4a`, `vay.m4a`, `sinir.m4a`,
`cay.m4a`, `bravo.m4a`, `eyvah.m4a`, `ahbe.m4a`.

- Biçim: mono AAC-LC `.m4a`, 48 kHz, ~48 kbps, ≤ 0,8 sn, başta/sonda sessizlik kırpılmış.
- Düzey önemli değil: oyun her dosyayı aynı tepe düzeyine (VOICE_PEAK) getirir.
- Klasöre koymak yeterli; kod değişmez (`src/emoteVoice.ts` derlemede bulur, adres içerik özetli).
- Dosyası olmayan emote yalnız arka sesi (fiziksel 'a' adayı) tam düzeyde çalar; dosyası olanda arka ses ×0,4'e iner.
