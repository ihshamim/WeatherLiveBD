![Weather Live BD • Bangladesh weather](sky.svg)

<p align="center"><strong>বাংলায় ও ইংরেজিতে বাংলাদেশের আবহাওয়া</strong><br>
<a href="#explore">Explore</a> · <a href="#run-locally">Run locally</a> · <a href="#project-files">Project files</a> · <a href="#data-and-privacy">Data and privacy</a></p>

## Weather Live BD

[Open the live dashboard](https://ihshamim.github.io/WeatherLiveBD/) · Choose Auto, Light or Dark from the header.

## Explore

Search for a city or select a location on the map. Check the next few hours before leaving home, then compare the week ahead across cities.

| View | What to look for |
| --- | --- |
| **Today** | Current conditions, humidity, wind and UV |
| **Hourly** | Select an hour to see its temperature and conditions |
| **7 days** | Compare dates, daily highs and lows |
| **Map** | Explore another location without typing |
| **Trends** | Follow changes over the day in charts |

Use the language switch to move between বাংলা and English. The browser remembers your selection. On small screens, use the navigation strip to jump between views.

## Run locally

From the repository root, run `python -m http.server 8000` and open [localhost:8000](http://localhost:8000/). No build step is required. Forecasts, maps, fonts and CDN libraries need internet access.

For GitHub Pages, select **Settings → Pages → Deploy from a branch → main → / (root)**.

## Project files

| Path | Responsibility |
| --- | --- |
| [index.html](index.html) | Dashboard, controls, dialogs and Tailwind configuration |
| [weather.css](weather.css) | Themes, responsive layout and motion preferences |
| [weather.js](weather.js) | Forecast requests, local cache, translations, charts and Leaflet map |
| [weather-icon.png](weather-icon.png) | Browser and home screen icon |
| [sky.svg](sky.svg) | Animated README artwork |

## Data and privacy

[Open-Meteo](https://open-meteo.com/) supplies forecasts and city search. Map tiles use [Esri World Topographic Map](https://www.arcgis.com/home/item.html?id=30e5fe3149c34df1ba922e6f5bbf808f).

Location access is optional. Searches and coordinates are sent to external providers. The browser can store the last forecast and its location locally. Clear site data to remove them.

> Rainfall-based risk indicators are estimates. Consult official bulletins for emergency decisions.

---

Built by [IH Shamim](https://github.com/ihshamim) · [Report a problem](https://github.com/ihshamim/WeatherLiveBD/issues)
