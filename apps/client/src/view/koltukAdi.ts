/** Profil resmi olmayan koltuğun dairesindeki harf: adın ilk harfi; "Bot Ayla"da A, "Bot 2"de 2. */
export const adHarfi = (ad: string): string => (/^Bot .*\d$/.test(ad) ? ad.slice(-1) : [...ad.replace(/^Bot /, '')][0] ?? '').toLocaleUpperCase('tr');

/** "İfadeleri sustur" yalnız bu maçta geçerli: yeni maçta sıfırlanır, süren maça dönünce kalır. */
export const susturmaKalir = (o: { onceki: string; masa: string; suruyor: boolean }): boolean => o.suruyor && o.onceki === o.masa;
