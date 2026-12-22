const API_KEY = "5c1a3bf5";

const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const moviesGrid = document.getElementById("moviesGrid");
const resultsInfo = document.getElementById("resultsInfo");

let movies = [];
let activeController = null;

// Search when the user clicks the button or presses Enter.
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const searchTerm = searchInput.value.trim();

  if (!searchTerm) {
    resultsInfo.textContent = "Please enter a movie title.";
    searchInput.focus();
    return;
  }

  searchMovies(searchTerm);
});

// Sort the results we already fetched, without another API request.
sortSelect.addEventListener("change", renderMovies);

async function searchMovies(searchTerm) {
  // Cancel an older search so it cannot overwrite newer results.
  if (activeController) {
    activeController.abort();
  }

  const controller = new AbortController();
  activeController = controller;

  movies = [];
  sortSelect.disabled = true;
  moviesGrid.setAttribute("aria-busy", "true");
  resultsInfo.textContent = `Searching for "${searchTerm}"...`;

  showLoading();

  try {
    if (!API_KEY || API_KEY === "YOUR_API_KEY") {
      throw new Error("Add your OMDb API key to script.js first.");
    }

    const url = new URL("https://www.omdbapi.com/");

    url.searchParams.set("apikey", API_KEY);
    url.searchParams.set("s", searchTerm);
    url.searchParams.set("type", "movie");
    url.searchParams.set("page", "1");

    const response = await fetch(url, {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(
        `Request failed (${response.status}). Check your API key and try again.`
      );
    }

    const data = await response.json();

    // Ignore this response if a newer search has started.
    if (controller !== activeController) {
      return;
    }

    if (data.Response === "False") {
      throw new Error(data.Error || "No movies found. Try another title.");
    }

    movies = data.Search || [];

    resultsInfo.textContent =
      `Showing ${movies.length} of ${data.totalResults} results ` +
      `for "${searchTerm}". Sorting applies to these displayed results.`;

    renderMovies();
  } catch (error) {
    if (error.name === "AbortError" || controller !== activeController) {
      return;
    }

    moviesGrid.replaceChildren();

    resultsInfo.textContent =
      error instanceof TypeError
        ? "Unable to connect. Check your internet connection and try again."
        : error.message;
  } finally {
    if (controller === activeController) {
      moviesGrid.setAttribute("aria-busy", "false");
      sortSelect.disabled = movies.length === 0;
      activeController = null;
    }
  }
}

function renderMovies() {
  // Keep the original API order intact for the "Default" option.
  const sortedMovies = [...movies];

  switch (sortSelect.value) {
    case "a-z":
      sortedMovies.sort((a, b) => a.Title.localeCompare(b.Title));
      break;

    case "z-a":
      sortedMovies.sort((a, b) => b.Title.localeCompare(a.Title));
      break;

    case "newest":
      sortedMovies.sort((a, b) => compareYears(a, b, "newest"));
      break;

    case "oldest":
      sortedMovies.sort((a, b) => compareYears(a, b, "oldest"));
      break;

    default:
      break;
  }

  const movieCards = sortedMovies.map(createMovieCard);

  moviesGrid.replaceChildren(...movieCards);
}

function compareYears(a, b, direction) {
  const yearA = Number.parseInt(a.Year, 10);
  const yearB = Number.parseInt(b.Year, 10);

  // Put unknown years at the end in either sort direction.
  if (Number.isNaN(yearA) && Number.isNaN(yearB)) {
    return 0;
  }

  if (Number.isNaN(yearA)) {
    return 1;
  }

  if (Number.isNaN(yearB)) {
    return -1;
  }

  return direction === "newest" ? yearB - yearA : yearA - yearB;
}

function createMovieCard(movie) {
  const card = document.createElement("article");
  card.className = "movie-card";

  const title = document.createElement("h2");
  title.className = "movie-card__title";
  title.textContent = movie.Title;

  const year = document.createElement("p");
  year.className = "movie-card__year";
  year.textContent = movie.Year;

  if (movie.Poster && movie.Poster !== "N/A") {
    const poster = document.createElement("img");
    poster.className = "movie-card__img";
    poster.src = movie.Poster;
    poster.alt = `${movie.Title} poster`;
    poster.loading = "lazy";

    // Use the placeholder if the poster URL fails to load.
    poster.addEventListener(
      "error",
      () => {
        poster.replaceWith(createPosterPlaceholder());
      },
      { once: true }
    );

    card.append(poster);
  } else {
    card.append(createPosterPlaceholder());
  }

  card.append(title, year);

  return card;
}

function createPosterPlaceholder() {
  const placeholder = document.createElement("div");
  placeholder.className = "movie-card__poster-placeholder";
  placeholder.textContent = "Movie Poster Not Available";

  return placeholder;
}

function showLoading() {
  const skeletonCards = Array.from({ length: 10 }, () => {
    const card = document.createElement("div");
    card.className = "movie-card movie-card--skeleton";
    card.setAttribute("aria-hidden", "true");

    const poster = document.createElement("div");
    poster.className = "movie-card__img--skeleton";

    const title = document.createElement("div");
    title.className = "movie-card__title--skeleton";

    const year = document.createElement("div");
    year.className = "movie-card__year--skeleton";

    card.append(poster, title, year);

    return card;
  });

  moviesGrid.replaceChildren(...skeletonCards);
}

// Load an initial set of movies when the page opens.
searchMovies("Marvel");