/**
 * Yayınlanan commit'in kodu. Depoda hep 'yerel' durur; Cloudflare Workers Builds derlemesinde
 * (WORKERS_CI=1) kökteki wrangler.jsonc'nin `build.command` adımı bu dosyayı WORKERS_CI_COMMIT_SHA ile
 * yeniden yazar. Yerelde hiçbir şey yazılmaz. Elle değiştirme.
 */
export const DERLEME = 'yerel';
