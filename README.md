<a name="top"></a>
<a href="https://ihshamim.github.io/WeatherLiveBD/"><img src="./sky.svg" width="100%" alt="Weather Live BD · Open the Bangladesh weather dashboard"></a>

<p align="center">
  <strong>বাংলায় বা ইংরেজিতে দেখুন আপনার এলাকার আবহাওয়া ও আগামী সাত দিনের পূর্বাভাস।</strong>
</p>
<p align="center">
  <a href="https://ihshamim.github.io/WeatherLiveBD/"><strong>Open the live dashboard ↗</strong></a>
  · <a href="#explore">Explore</a>
  · <a href="#data-and-privacy">Data &amp; privacy</a>
  · <a href="#run-locally">Run locally</a>
</p>

## Explore

**Weather Live BD** helps you plan a day in Bangladesh. Search for a city, pick a point on the map or allow location access. Switch between **বাংলা** and **English** and choose **Auto**, **Light** or **Dark** from the header.

| What do you want to know? | Where to look |
| :--- | :--- |
| **Should I take an umbrella?** | Select an hour on the timeline to check rain probability and temperature. |
| **Which day looks best for a trip?** | Open **7 days**, choose a date and explore that day’s hourly chart. |
| **How does my destination compare?** | Open **Compare Cities** and select two locations to see their conditions side by side. |
| **What will it feel like outside?** | Tap a weather card for details on humidity, wind, UV or rainfall. |
| **Can I share a summary?** | Open **Daily Briefing** and copy the report in your chosen language. |

> **Try it in বাংলা**  
> শহরের নাম লিখুন বা মানচিত্রে জায়গা বেছে নিন। সাত দিনের পূর্বাভাস থেকে একটি দিন নির্বাচন করে ঘণ্টাভিত্তিক তাপমাত্রা ও বৃষ্টির সম্ভাবনা দেখুন।

## Data and privacy

[Open-Meteo](https://open-meteo.com/) provides forecasts and city search. [Esri](https://www.arcgis.com/home/item.html?id=30e5fe3149c34df1ba922e6f5bbf808f) supplies the map tiles.

- **Rainfall** is shown in millimetres. A percentage describes the chance of precipitation. A dash means the probability is unavailable. Rainfall alone cannot establish local flood risk.
- **Refresh** checks for new conditions every 15 minutes in the live view. If a request fails, the dashboard shows a message and retries.
- **Location access** is optional. Searches and coordinates go to external services. The browser can save preferences, the last location and forecast. Clear site data to remove them.

## Run locally

With Python 3 installed, run these commands in a terminal.

```sh
git clone https://github.com/ihshamim/WeatherLiveBD.git
cd WeatherLiveBD
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). No build step is required. Forecasts, maps, fonts and CDN libraries need internet access.

<details>
<summary><strong>Project files and GitHub Pages setup</strong></summary>

| File | Purpose |
| :--- | :--- |
| [index.html](./index.html) | Dashboard, controls, dialogs and Tailwind configuration |
| [weather.css](./weather.css) | Responsive layout, themes and motion preferences |
| [weather.js](./weather.js) | Forecasts, cache, translations, Chart.js graphs and Leaflet map |
| [weather-icon.png](./weather-icon.png) | Browser, home screen and sharing icon |
| [sky.svg](./sky.svg) | Animated banner with a static fallback for reduced motion |

For GitHub Pages, choose **Settings → Pages → Deploy from a branch → main → / (root)**.

</details>

---

<p align="center">
  Designed &amp; developed by <a href="https://github.com/ihshamim"><strong>IH Shamim</strong></a><br>
  <a href="https://github.com/ihshamim/WeatherLiveBD/issues">Report an issue</a> · <a href="#top">Back to top ↑</a>
</p>
