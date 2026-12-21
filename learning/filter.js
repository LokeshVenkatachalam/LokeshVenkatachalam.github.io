const filter = document.querySelector('.filter');
const query = document.querySelector('#page-filter');
const cards = [...document.querySelectorAll('.entry-card')];
const groups = [...document.querySelectorAll('.catalogue-group')];
const message = document.querySelector('.result-note');

function updateResults() {
  const terms = query.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  let visible = 0;

  for (const card of cards) {
    const text = `${card.textContent} ${card.dataset.repository}`.toLocaleLowerCase();
    card.hidden = !terms.every(term => text.includes(term));
    if (!card.hidden) visible++;
  }

  for (const group of groups) {
    group.hidden = !group.querySelector('.entry-card:not([hidden])');
    document.querySelector(`.jump-links [href="#${group.id}"]`).hidden = group.hidden;
  }

  message.textContent = !terms.length ? '' : `${visible} ${visible === 1 ? 'page' : 'pages'} found`;
}

filter.hidden = false;
query.addEventListener('input', updateResults);
updateResults();
