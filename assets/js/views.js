const code = document.querySelector('[data-counter]')?.dataset.counter;
const id = document.querySelector('.mast')?.dataset.page;
const lang = document.documentElement.lang;

// Only the published chapter view may report a hit. Never send search terms or referrers.
if (location.origin === 'https://chichoi1991.github.io' && /^\/(?:en\/)?chapters\/[^/]+\/?$/.test(location.pathname) &&
    window === window.top && !navigator.webdriver && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl &&
    code && /^[a-z0-9-]+$/.test(code) && id && ['ko', 'en'].includes(lang)) {
  const count = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', count);
    const url = new URL(`https://${code}.goatcounter.com/count`);
    url.searchParams.set('p', `/blog/${lang}/${id}`);
    url.searchParams.set('ns', 'true');
    url.searchParams.set('rnd', Date.now());
    const pixel = new Image();
    pixel.referrerPolicy = 'no-referrer';
    pixel.src = url.href;
  };
  document.addEventListener('visibilitychange', count);
  count();
}
