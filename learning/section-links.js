const sectionPages = new Map([
  ['#how-it-works', 'how-it-works/'],
  ['#execution-flow', 'how-it-works/'],
  ['#engineering-decisions', 'how-it-works/'],
  ['#files', 'how-it-works/'],
  ['#known-limits', 'how-it-works/'],
  ['#worked-example', 'try-it/'],
]);

const sectionPage = sectionPages.get(location.hash);
if (sectionPage) {
  const target = new URL(sectionPage, location.href);
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
}
