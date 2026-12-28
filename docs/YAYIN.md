# Yayın ve önceki sürüme dönüş

## Yayın nasıl olur
`.github/workflows/deploy.yml` iki iş içerir:

1. **Kontrol**: her dalda, her push'ta `npm run check` çalışır (kod denetimi, birim testleri,
   derleme, tarayıcı testleri).
2. **Yayın**: yalnızca varsayılan dalda ve yalnızca Kontrol geçerse başlar. Yayımlanan paket,
   testlerin üzerinde koştuğu paketin aynısıdır.

Kontrol kırmızıysa site eski hâliyle kalır.

## Önceki sürüme dönüş
Yayımlanan sürümde bir hata çıkarsa:

1. Dönülecek commit'i bul: GitHub → **Commits** (varsayılan dal) ya da
   `git log --first-parent --oneline origin/claude/quran-reading-pwa-1lijrl`.
2. GitHub → **Actions** → **Kontrol ve yayın** → **Run workflow**.
3. Dal olarak varsayılan dalı bırak, **commit** kutusuna commit'in 40 karakterlik kimliğini
   yapıştır, **Run workflow**'a bas.
4. Çalışma yeşil olunca siteyi aç. Telefondaki uygulama yeni sürümü arka planda alır; eski
   görünüyorsa kapatıp bir kez daha aç.

Komut satırından aynısı:

```bash
gh api -X POST repos/doganalpbanci-alt/kuran-uygulamasi/actions/workflows/deploy.yml/dispatches \
  -f ref=claude/quran-reading-pwa-1lijrl -f 'inputs[commit]=<40 karakterlik commit>'
```

Bilinmesi gerekenler:
- Yalnızca varsayılan dalın kendi sürümlerine dönülür; başka daldaki bir commit reddedilir.
- `npm run check` eklenmeden önceki commit'ler (`22dae52` ve öncesi) test edilmeden, yalnızca
  derlenerek yayımlanır. Sonrakiler kendi testlerinden de geçer.
- **Dönüş geçicidir:** varsayılan dala gelen bir sonraki push yeniden o dalın son hâlini
  yayımlar. Hatayı kalıcı olarak kaldırmak için hatalı commit `git revert` ile geri alınır.
- Kayıtlar tarayıcıda durduğu için dönüşten etkilenmez.
- Aynı form varsayılan dal dışında bir dal seçilerek çalıştırılırsa eski sürümün derlenip
  derlenmediğini dener, yayımlamaz.
