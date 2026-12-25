(() => {
  const prefix = '/Agent_Blog';
  const url = new URL(location.href);
  if (url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) return;

  // Set only the path on the original URL, never interpret the suffix as a new origin.
  const path = url.pathname.slice(prefix.length) || '/';
  if (path.includes('//') || /\\|%(?:2f|5c|25)/i.test(path)) return;
  let decoded;
  try {
    decoded = decodeURIComponent(path);
  } catch (error) {
    if (error instanceof URIError) return;
    throw error;
  }
  if (decoded === prefix || decoded.startsWith(`${prefix}/`)) return;
  url.pathname = path;
  location.replace(url.href);
})();
