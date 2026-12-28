const cityForm = document.getElementById("city-form");
const cityList = document.getElementById("city-list");
const locationName = document.getElementById("location-name");
const weatherStatus = document.getElementById("weather-status");
const forecast = document.getElementById("forecast");
const refreshButton = document.getElementById("refresh-button");

let locations = [];
let selectedLocation = null;
let weatherRequest = 0;

const weatherCodes = {
    0: "Ясно",
    1: "Преимущественно ясно",
    2: "Переменная облачность",
    3: "Облачно",
    45: "Туман",
    48: "Туман",
    51: "Морось",
    53: "Морось",
    55: "Морось",
    56: "Ледяная морось",
    57: "Ледяная морось",
    61: "Небольшой дождь",
    63: "Дождь",
    65: "Сильный дождь",
    66: "Ледяной дождь",
    67: "Ледяной дождь",
    71: "Небольшой снег",
    73: "Снег",
    75: "Сильный снег",
    77: "Снежные зерна",
    80: "Ливень",
    81: "Ливень",
    82: "Сильный ливень",
    85: "Снегопад",
    86: "Сильный снегопад",
    95: "Гроза",
    96: "Гроза с градом",
    97: "Сильная гроза",
    99: "Гроза с градом"
};

function formatTemperature(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    return Math.round(value) + " °C";
}

async function loadWeather(location) {
    const requestId = ++weatherRequest;

    locationName.textContent = location.name;
    weatherStatus.textContent = "Загрузка прогноза...";
    weatherStatus.classList.remove("error");
    forecast.innerHTML = "";
    refreshButton.disabled = true;

    const url = "https://api.open-meteo.com/v1/forecast" +
        "?latitude=" + location.latitude +
        "&longitude=" + location.longitude +
        "&current=temperature_2m" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
        "&timezone=auto&forecast_days=3";

    try {
        const response = await fetch(url, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Ошибка HTTP-запроса");
        }

        const data = await response.json();

        if (requestId !== weatherRequest) {
            return;
        }

        renderForecast(data);

        weatherStatus.textContent =
            "Сейчас: " + formatTemperature(data.current.temperature_2m);

    } catch (error) {
        if (requestId === weatherRequest) {
            weatherStatus.textContent =
                "Не удалось загрузить прогноз. Попробуйте обновить.";
            weatherStatus.classList.add("error");
        }
    } finally {
        if (requestId === weatherRequest) {
            refreshButton.disabled = false;
        }
    }
}

function renderForecast(data) {
    const daily = data.daily;
    const days = ["Сегодня", "Завтра", "Послезавтра"];

    for (let i = 0; i < daily.time.length; i++) {
        const card = document.createElement("article");
        card.className = "day-card";

        const title = document.createElement("h3");
        title.textContent = days[i];

        const date = document.createElement("p");
        date.textContent = daily.time[i].split("-").reverse().join(".");

        const temperature = document.createElement("p");
        temperature.className = "temperature";
        temperature.textContent =
            formatTemperature(daily.temperature_2m_min[i]) + " / " +
            formatTemperature(daily.temperature_2m_max[i]);

        const description = document.createElement("p");
        description.textContent =
            weatherCodes[daily.weather_code[i]] || "Нет данных";

        card.append(title, date, temperature, description);
        forecast.append(card);
    }
}

function renderCities() {
    cityList.innerHTML = "";

    locations.forEach(function (location) {
        const button = document.createElement("button");

        button.textContent = location.name;

        if (location === selectedLocation) {
            button.classList.add("active");
        }

        button.addEventListener("click", function () {
            selectLocation(location);
        });

        cityList.append(button);
    });
}

function saveState() {
    const state = {
        locations: locations,
        selectedLocationId: selectedLocation.id
    };

    try {
        localStorage.setItem("weather-app", JSON.stringify(state));
    } catch (error) {
        console.warn("Не удалось сохранить города", error);
    }
}

function restoreState() {
    try {
        const state = JSON.parse(localStorage.getItem("weather-app"));

        if (!state || !Array.isArray(state.locations) ||
            state.locations.length === 0) {
            return false;
        }

        locations = state.locations;
        cityForm.hidden = false;

        const location = locations.find(function (item) {
            return item.id === state.selectedLocationId;
        }) || locations[0];

        selectLocation(location);

        return true;
    } catch (error) {
        return false;
    }
}

function selectLocation(location) {
    selectedLocation = location;
    saveState();
    renderCities();
    loadWeather(location);
}

function addLocation(location) {
    locations.push(location);
    cityForm.hidden = false;
    selectLocation(location);
}

refreshButton.addEventListener("click", function () {
    if (selectedLocation) {
        loadWeather(selectedLocation);
    }
});

function showLocationError() {
    cityForm.hidden = false;

    weatherStatus.textContent =
        "Не удалось получить геопозицию. Введите город вручную.";
}

function requestLocation() {
    cityForm.hidden = true;
    refreshButton.disabled = true;
    weatherStatus.textContent = "Определение местоположения...";

    if (!navigator.geolocation) {
        showLocationError();
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function (position) {
            addLocation({
                id: "current",
                name: "Текущее местоположение",
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            });
        },
        showLocationError,
        { timeout: 10000 }
    );
}

if (!restoreState()) {
    requestLocation();
}

const cityInput = document.getElementById("city-input");
const citySuggestions = document.getElementById("city-suggestions");
const cityError = document.getElementById("city-error");

let suggestions = [];
let searchRequest = 0;

cityInput.addEventListener("input", async function () {
    const query = cityInput.value.trim();
    const requestId = ++searchRequest;

    cityError.textContent = "";

    if (suggestions.some(city => city.name === query)) {
        return;
    }

    citySuggestions.innerHTML = "";
    suggestions = [];

    if (query.length < 2) {
        return;
    }

    const url = "https://geocoding-api.open-meteo.com/v1/search" +
        "?name=" + encodeURIComponent(query) +
        "&count=20&language=ru&format=json";

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Ошибка поиска города");
        }

        const data = await response.json();

        if (requestId !== searchRequest) {
            return;
        }

        suggestions = (data.results || [])
            .filter(place =>
                place.feature_code &&
                place.feature_code.startsWith("PPL")
            )
            .map(function (place) {
                return {
                    id: place.id,
                    name: [place.name, place.admin1, place.country]
                        .filter(Boolean).join(", "),
                    latitude: place.latitude,
                    longitude: place.longitude
                };
            });

        suggestions.forEach(function (city) {
            const option = document.createElement("option");

            option.value = city.name;
            citySuggestions.append(option);
        });

    } catch (error) {
        if (requestId === searchRequest) {
            cityError.textContent = "Не удалось загрузить список городов";
        }
    }
});

cityForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const city = suggestions.find(function (item) {
        return item.name === cityInput.value.trim();
    });

    if (!city) {
        cityError.textContent = "Выберите существующий город из списка";
        return;
    }

    if (locations.some(location => location.id === city.id)) {
        cityError.textContent = "Этот город уже добавлен";
        return;
    }

    addLocation(city);

    searchRequest++;
    cityInput.value = "";
    cityError.textContent = "";
    citySuggestions.innerHTML = "";
    suggestions = [];
});