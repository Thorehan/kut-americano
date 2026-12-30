package com.kuralokey.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.fail;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.webkit.WebView;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Oyun kendi kendine bir Botlarla Oyna oyunu oynar (yalnız VITE_KENDI_OYNA ile derlenen deneme APK'sında);
 * bu test uygulamayı açar, window.__kutOyna nesnesini okur, takılmayı ölçer.
 * Çalıştıran: apps/client/tools/cihaz-testi/sanal.mjs. Bağımsız değişkenler: sureDk, takilmaSn.
 */
@RunWith(AndroidJUnit4.class)
public class KendiOynaTest {

    private static final String ETIKET = "KutOyna";
    /** Sayfanın açılıp nesneyi kurması için en uzun süre. */
    private static final long ACILIS_MS = 180_000;

    @Test
    public void oyunBastanSonaOynanir() throws Exception {
        Instrumentation ins = InstrumentationRegistry.getInstrumentation();
        Bundle arg = InstrumentationRegistry.getArguments();
        long sureMs = Long.parseLong(arg.getString("sureDk", "30")) * 60_000;
        long takilmaMs = Long.parseLong(arg.getString("takilmaSn", "90")) * 1000;

        Intent ac = new Intent(ins.getTargetContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        MainActivity ekran = (MainActivity) ins.startActivitySync(ac);
        assertNotNull("WebView yok", ekran.getBridge().getWebView());

        long basla = SystemClock.elapsedRealtime();
        long sonCevap = basla;
        long sonHamleAni = basla;
        long hamle = -1;
        long enUzun = 0;
        JSONObject son = null;
        String neden = null;

        while (neden == null) {
            SystemClock.sleep(2000);
            String ham = sor(ekran, "JSON.stringify(window.__kutOyna||null)");
            long an = SystemClock.elapsedRealtime();
            if (ham != null) sonCevap = an;
            Object v = ham == null ? null : new JSONTokener(ham).nextValue();
            // evaluateJavascript yazıyı tırnaklı döner: önce yazı, sonra nesne
            Object nesne = v instanceof String ? new JSONTokener((String) v).nextValue() : null;
            if (nesne instanceof JSONObject) {
                son = (JSONObject) nesne;
                long h = son.optLong("hamle");
                if (h != hamle) {
                    hamle = h;
                    sonHamleAni = an;
                }
                enUzun = Math.max(enUzun, an - sonHamleAni);
                Log.i(ETIKET, son.toString());
                String durum = son.optString("durum");
                if (durum.equals("bitti")) neden = "";
                else if (durum.equals("hata")) neden = "Oyun hata bildirdi";
                else if (an - sonHamleAni > takilmaMs) neden = "Oyun takıldı: uzun süre hamle yok";
            } else if (an - basla > ACILIS_MS) neden = "Oyun açılmadı ya da kendini oynama kodu bu derlemede yok";
            if (neden == null && an - sonCevap > takilmaMs) neden = "Sayfa yanıt vermiyor";
            if (neden == null && an - basla > sureMs) neden = "Süre doldu, oyun bitmedi";
        }

        JSONObject rapor = son == null ? new JSONObject() : son;
        rapor.put("neden", neden);
        rapor.put("sureSn", (SystemClock.elapsedRealtime() - basla) / 1000);
        rapor.put("enUzunDurgunSn", enUzun / 1000);
        rapor.put("tarayici", metin(sor(ekran, "(/Chrome\\/([\\d.]+)/.exec(navigator.userAgent)||[])[1]||'?'")));
        rapor.put("ekran", metin(sor(ekran, "innerWidth+'x'+innerHeight+' @'+devicePixelRatio")));
        Bundle b = new Bundle();
        b.putString("kutSonuc", rapor.toString());
        ins.sendStatus(0, b);

        if (!neden.isEmpty()) fail(neden);
        assertEquals("Yakalanan hatalar: " + rapor.optJSONArray("hatalar"), 0, rapor.getJSONArray("hatalar").length());
    }

    private static String metin(String ham) throws Exception {
        return ham == null ? "?" : String.valueOf(new JSONTokener(ham).nextValue());
    }

    /** Sayfada bir ifade çalıştırır; 10 sn içinde yanıt gelmezse null. */
    private static String sor(Activity ekran, String ifade) throws InterruptedException {
        CountDownLatch bekle = new CountDownLatch(1);
        AtomicReference<String> yanit = new AtomicReference<>();
        ekran.runOnUiThread(() -> {
            WebView w = ((MainActivity) ekran).getBridge().getWebView();
            w.evaluateJavascript(ifade, (s) -> {
                yanit.set(s);
                bekle.countDown();
            });
        });
        return bekle.await(10, TimeUnit.SECONDS) ? yanit.get() : null;
    }
}
