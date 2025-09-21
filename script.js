const BASE_URL = "http://localhost:3000";
const FILMS_URL = `${BASE_URL}/films`;
const TICKETS_URL = `${BASE_URL}/tickets`;

let allFilms = [];
let currentFilm = null;

// DOM
const filmsUl = document.getElementById('films');
const posterImg = document.getElementById('poster');
const titleEl = document.getElementById('title');
const runtimeEl = document.getElementById('runtime');
const showtimeEl = document.getElementById('showtime');
const availableEl = document.getElementById('available-tickets');
const descEl = document.getElementById('description');
const buyButton = document.getElementById('buy-ticket');
const messageEl = document.getElementById('message');

document.addEventListener('DOMContentLoaded', init);

function init(){
  fetchFilms();
  buyButton.addEventListener('click', () => {
    if (currentFilm) buyTicket(currentFilm.id);
  });
}

function fetchFilms(){
  fetch(FILMS_URL)
    .then(r => r.json())
    .then(films => {
      allFilms = films;
      renderFilmList(films);
      // spec: show film with id 1 if present, else the first
      const first = films.find(f => f.id === 1) || films[0];
      if (first) loadFilmDetails(first.id);
    })
    .catch(err => {
      console.error(err);
      showMessage("Could not load films", true);
    });
}

function renderFilmList(films){
  filmsUl.innerHTML = '';
  films.forEach(film => {
    const li = document.createElement('li');
    li.className = 'film-item';
    li.dataset.id = film.id;

    const titleSpan = document.createElement('span');
    titleSpan.textContent = film.title;

    const rightControls = document.createElement('div');
    rightControls.style.display = 'flex';
    rightControls.style.gap = '8px';
    rightControls.style.alignItems = 'center';

    // delete button
    const delBtn = document.createElement('button');
    delBtn.textContent = 'Delete';
    delBtn.title = `Delete ${film.title}`;
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteFilm(film.id, li);
    });

    rightControls.appendChild(delBtn);

    li.appendChild(titleSpan);
    li.appendChild(rightControls);

    // sold out style
    const available = Math.max(0, film.capacity - film.tickets_sold);
    if (available <= 0) li.classList.add('sold-out');

    li.addEventListener('click', () => loadFilmDetails(film.id));
    filmsUl.appendChild(li);
  });
}

function loadFilmDetails(filmId){
  fetch(`${FILMS_URL}/${filmId}`)
    .then(r => {
      if (!r.ok) throw new Error('Film not found');
      return r.json();
    })
    .then(film => {
      currentFilm = film;
      posterImg.src = film.poster;
      posterImg.alt = film.title + " poster";
      titleEl.textContent = film.title;
      runtimeEl.textContent = film.runtime;
      showtimeEl.textContent = film.showtime;
      descEl.textContent = film.description;
      updateAvailableAndButton();
      highlightSelectedFilm(film.id);
    })
    .catch(err => {
      console.error(err);
      showMessage("Could not load film details", true);
    });
}

function updateAvailableAndButton(){
  if (!currentFilm) return;
  const available = Math.max(0, currentFilm.capacity - currentFilm.tickets_sold);
  availableEl.textContent = available;
  if (available <= 0){
    buyButton.textContent = 'Sold Out';
    buyButton.disabled = true;
    markFilmSoldOutInList(currentFilm.id);
  } else {
    buyButton.textContent = 'Buy Ticket';
    buyButton.disabled = false;
    unmarkFilmSoldOutInList(currentFilm.id);
  }
}

function buyTicket(filmId){
  if (!currentFilm || currentFilm.id !== filmId) return;
  const available = currentFilm.capacity - currentFilm.tickets_sold;
  if (available <= 0){
    updateAvailableAndButton();
    return;
  }

  const newTicketsSold = currentFilm.tickets_sold + 1;
  // PATCH to update tickets_sold
  fetch(`${FILMS_URL}/${filmId}`, {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ tickets_sold: newTicketsSold })
  })
  .then(r => {
    if (!r.ok) throw new Error('Failed to update film');
    return r.json();
  })
  .then(updatedFilm => {
    currentFilm = updatedFilm;
    // update local cache
    allFilms = allFilms.map(f => f.id === updatedFilm.id ? updatedFilm : f);
    updateAvailableAndButton();

    // POST a ticket record
    return fetch(TICKETS_URL, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ film_id: String(updatedFilm.id), number_of_tickets: 1 })
    });
  })
  .then(r => {
    if (!r.ok) throw new Error('Failed to create ticket record');
    return r.json();
  })
  .then(ticket => {
    showMessage('Ticket purchased! 🎟️');
    if (currentFilm.capacity - currentFilm.tickets_sold <= 0) markFilmSoldOutInList(currentFilm.id);
  })
  .catch(err => {
    console.error(err);
    showMessage('Purchase failed — try again', true);
  });
}

function deleteFilm(filmId, liElement){
  fetch(`${FILMS_URL}/${filmId}`, { method:'DELETE' })
    .then(r => {
      if (!r.ok) throw new Error('Delete failed');
      liElement.remove();
      allFilms = allFilms.filter(f => f.id !== filmId);
      showMessage('Film deleted');
      if (currentFilm && currentFilm.id === filmId){
        const next = allFilms[0];
        if (next) loadFilmDetails(next.id);
        else clearDetails();
      }
    })
    .catch(err => {
      console.error(err);
      showMessage('Could not delete film', true);
    });
}

function clearDetails(){
  currentFilm = null;
  posterImg.src = '';
  titleEl.textContent = '';
  runtimeEl.textContent = '';
  showtimeEl.textContent = '';
  availableEl.textContent = '';
  descEl.textContent = '';
  buyButton.disabled = true;
  buyButton.textContent = 'Buy Ticket';
}

function highlightSelectedFilm(id){
  const lis = filmsUl.querySelectorAll('li');
  lis.forEach(li => {
    li.classList.toggle('selected', String(li.dataset.id) === String(id));
  });
}
function markFilmSoldOutInList(id){
  const li = filmsUl.querySelector(`li[data-id='${id}']`);
  if (li) li.classList.add('sold-out');
}
function unmarkFilmSoldOutInList(id){
  const li = filmsUl.querySelector(`li[data-id='${id}']`);
  if (li) li.classList.remove('sold-out');
}

function showMessage(txt, isError=false){
  messageEl.textContent = txt;
  messageEl.style.color = isError ? '#d00' : '#0a0';
  setTimeout(()=> {
    if (messageEl.textContent === txt) messageEl.textContent = '';
  }, 3000);
}