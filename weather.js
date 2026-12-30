function readPreference(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}
function savePreference(key,value) {
    try { localStorage.setItem(key,value); } catch { /* Private browsing can restrict storage. */ }
}
// --- PWA Setup (Inline) ---
const iconUrl = "https://uxwing.com/wp-content/themes/uxwing/download/weather/weather-icon.png";
const manifest = { "name": "Weather Live BD", "short_name": "Weather Live BD", "start_url": window.location.href, "display": "standalone", "background_color": "#0f172a", "theme_color": "#0f172a", "icons": [{ "src": iconUrl, "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }] };
const manifestUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(manifest));
document.head.insertAdjacentHTML('beforeend', `<link rel="manifest" href="${manifestUrl}">`);

let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredPrompt = e;
    const btnBottom = document.getElementById('install-btn-bottom');
    const btnHeader = document.getElementById('install-btn-header');
    if(btnBottom) btnBottom.classList.remove('hidden');
    if(btnHeader) btnHeader.classList.remove('hidden');
});

function openInstallModal() {
    const modal = document.getElementById('install-modal');
    if(!modal) return;
    modal.classList.remove('hidden'); modal.classList.add('flex');
    setTimeout(() => { 
        modal.classList.remove('opacity-0'); 
        const content = document.getElementById('install-modal-content');
        if(content) content.classList.remove('translate-y-16', 'sm:translate-y-0', 'sm:scale-95'); 
    }, 10);
}

function closeInstallModal() {
    const modal = document.getElementById('install-modal');
    if(!modal) return;
    modal.classList.add('opacity-0');
    const content = document.getElementById('install-modal-content');
    if(content) content.classList.add('translate-y-16', 'sm:scale-95');
    setTimeout(() => { modal.classList.add('hidden'); modal.classList.remove('flex'); }, 300);
}

function dismissInstallModal() {
    savePreference('pwaPromptDismissed', Date.now().toString());
    closeInstallModal();
}

function installPWA() {
    if(deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(res => {
            if(res.outcome === 'accepted') {
                const btnBottom = document.getElementById('install-btn-bottom');
                const btnHeader = document.getElementById('install-btn-header');
                if(btnBottom) btnBottom.classList.add('hidden');
                if(btnHeader) btnHeader.classList.add('hidden');
            }
            deferredPrompt = null;
            closeInstallModal();
        });
    } else {
        showError(state.lang === 'bn' ? "অ্যাপটি ইন্সটল করতে আপনার ব্রাউজারের অ্যাড্রেস বারের ডানদিকে থাকা 'Install' আইকনে ক্লিক করুন অথবা ব্রাউজার মেনু থেকে 'Add to Home Screen' নির্বাচন করুন।" : "To install the app, click the 'Install' icon on the right side of your browser's address bar or select 'Add to Home Screen' from the browser menu.");
        closeInstallModal();
    }
}

// --- State Management ---
const state = {
    data: null,
    previousData: null,
    originalCurrent: null, 
    isFahrenheit: false,
    lang: readPreference('weather-language') === 'en' ? 'en' : 'bn', 
    lat: 23.8103, // Dhaka
    lng: 90.4125,
    locationName: "Dhaka, Bangladesh",
    selectedDate: null,
    autoRefreshInterval: null,
    retryTimeout: null,
    liveTimeInterval: null,
    sunCountdownInterval: null,
    mapInstance: null,
    mapMarker: null,
    tempAnimateDone: false,
    viewingHourIndex: undefined
};

// --- Dictionary ---
const translations = {
    en: {
        level3: "PREMIUM FORECAST", premium: "SMART FORECAST", searchPlaceholder: "Search city...",
        currentWeather: "Current Weather", weatherOn: "Weather on",
        historicalData: "Historical Data", updated: "Updated",
        feelsLike: "Feels Like", clouds: "Clouds", pressure: "Pressure",
        visibility: "Visibility", windSpeed: "Wind Speed",
        precipitation: "Rainfall", humidity: "Humidity",
        probability: "PROBABILITY", relative: "Relative",
        forecast7: "7-Day Forecast", trends24: "24-Hour Trends",
        today: "Today", uvIndex: "UV Index", maxWind: "Peak Wind",
        interactiveMap: "Interactive Map", mapHint: "Tap to select",
        locating: "Initializing Atmosphere...", todayAnalytics: "Today's Analytics",
        highestTemp: "High", lowestTemp: "Low", tempRange: "Range",
        sunrise: "Sunrise", sunset: "Sunset", daylight: "Daylight",
        monsoonTracker: "Rainfall Tracker", totalRainToday: "Expected Today", noRain: "No rainfall expected today",
        floodRisk: "Flood Status", hourlyForecast: "24-Hour Timeline",
        compareMode: "Compare Cities", dailyBriefing: "Daily Briefing", briefingDesc: "Here's what you need to know today.", close: "Close", installApp: "Install App",
        installTitle: "Install Weather App", installDesc: "Add to your home screen for fast access and a better full-screen experience.",
        rainLight: "Light", rainMod: "Mod", rainHeavy: "Heavy",
        safe: "Safe", warning: "Warn", danger: "Danger", basedOnRain: "Based on rainfall",
        uvAdvice: { low: "Safe to be outside. No protection needed.", mod: "Wear sunscreen if outside for long.", high: "Use sunscreen, hat, and sunglasses.", extreme: "Avoid being outside. Skin burns fast!", na: "Data not available" },
        days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        weather: { clear: "Clear Sky", partlyCloudy: "Partly Cloudy", foggy: "Foggy", drizzle: "Drizzle", rain: "Rain", snow: "Snow", showers: "Showers", thunderstorm: "Thunderstorm", unknown: "Unknown" },
        alerts: { heat: "Extreme Heat Warning!", storm: "Storm Warning!", rain: "Heavy Rain Warning!" },
        chart: { temp: "Temperature", wind: "Wind Speed" },
        firstCity:'City 1', secondCity:'City 2', compareNow:'Compare now', here:'Current location', metric:'Metric',cmpTemp:'Temp',cmpWind:'Wind',cmpRain:'Rain', quickControls: "Quick Controls" , weatherNewsTitle: "Weather Report", copyBtn: "Copy", copied: "Copied!"
    },
    bn: {
        level3: "প্রিমিয়াম ফোরকাস্ট", premium: "স্মার্ট পূর্বাভাস", searchPlaceholder: "শহর খুঁজুন...",
        currentWeather: "আজকের তাপমাত্রা", weatherOn: "আবহাওয়া:",
        historicalData: "পুরোনো তথ্য", updated: "আপডেট:",
        feelsLike: "অনুভূত হচ্ছে", clouds: "মেঘের পরিমাণ", pressure: "বায়ুর চাপ",
        visibility: "দৃশ্যমানতা", windSpeed: "বাতাসের গতি",
        precipitation: "বৃষ্টিপাত", humidity: "আর্দ্রতা",
        probability: "সম্ভাবনা", relative: "আপেক্ষিক",
        forecast7: "৭-দিনের পূর্বাভাস", trends24: "২৪-ঘণ্টার ট্রেন্ড",
        today: "আজ", uvIndex: "ইউভি ইনডেক্স", maxWind: "সর্বোচ্চ বাতাস",
        interactiveMap: "ইন্টারেক্টিভ ম্যাপ", mapHint: "স্থান বাছতে চাপুন",
        locating: "তথ্য খোঁজা হচ্ছে...", todayAnalytics: "আজকের বিশ্লেষণ",
        highestTemp: "সর্বোচ্চ", lowestTemp: "সর্বনিম্ন", tempRange: "পার্থক্য",
        sunrise: "সূর্যোদয়", sunset: "সূর্যাস্ত", daylight: "দিনের আলো",
        monsoonTracker: "বৃষ্টিপাত ট্র্যাকার", totalRainToday: "আজকের সম্ভাব্য বৃষ্টি", noRain: "আজ বৃষ্টির কোনো সম্ভাবনা নেই",
        floodRisk: "বন্যা পরিস্থিতি", hourlyForecast: "২৪-ঘণ্টার টাইমলাইন",
        compareMode: "শহর তুলনা করুন", dailyBriefing: "দৈনিক সারসংক্ষেপ", briefingDesc: "আজকের আবহাওয়ার বিস্তারিত তথ্য নিচে দেওয়া হলো।", close: "বন্ধ করুন", installApp: "অ্যাপ ইন্সটল করুন",
        installTitle: "ওয়েদার অ্যাপ ইন্সটল করুন", installDesc: "দ্রুত অ্যাক্সেস এবং ফুল-স্ক্রিন অভিজ্ঞতার জন্য হোম স্ক্রিনে অ্যাপটি যোগ করুন।",
        rainLight: "হালকা", rainMod: "মাঝারি", rainHeavy: "ভারী",
        safe: "নিরাপদ", warning: "সতর্কতা", danger: "বিপজ্জনক", basedOnRain: "বৃষ্টিপাতের উপর ভিত্তি করে",
        uvAdvice: { low: "বাইরে থাকা নিরাপদ। সুরক্ষার প্রয়োজন নেই।", mod: "দীর্ঘক্ষণ বাইরে থাকলে সানস্ক্রিন ব্যবহার করুন।", high: "সানস্ক্রিন, টুপি এবং রোদচশমা ব্যবহার করুন।", extreme: "বাইরে যাওয়া এড়িয়ে চলুন। ত্বক দ্রুত পুড়ে যেতে পারে!", na: "তথ্য উপলব্ধ নেই" },
        days: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
        weather: { clear: "পরিষ্কার আকাশ", partlyCloudy: "আংশিক মেঘলা", foggy: "কুয়াশাচ্ছন্ন", drizzle: "গুঁড়ি বৃষ্টি", rain: "বৃষ্টি", snow: "তুষারপাত", showers: "ভারী বৃষ্টি", thunderstorm: "বজ্রঝড়", unknown: "অজানা" },
        alerts: { heat: "তীব্র তাপপ্রবাহের সতর্কতা!", storm: "ঝড়ের সতর্কতা!", rain: "ভারী বৃষ্টির সতর্কতা!" },
        chart: { temp: "তাপমাত্রা", wind: "বাতাসের গতি" },
        firstCity:'প্রথম শহর', secondCity:'দ্বিতীয় শহর', compareNow:'তুলনা করুন', here:'বর্তমান অবস্থান', metric:'সূচক',cmpTemp:'তাপমাত্রা',cmpWind:'বাতাস',cmpRain:'বৃষ্টি', quickControls: "কুইক কন্ট্রোলস" , weatherNewsTitle: "আবহাওয়ার খবর", copyBtn: "কপি", copied: "কপি হয়েছে!"
    }
};

let charts = { temp: null, wind: null };

// --- Logic: Get Rainfall Instruction ---
function getRainfallInstruction(mm, lang) {
    if (mm === 0) {
        return {
            status: lang === 'bn' ? "বৃষ্টি নেই" : "No Rain",
            instruction: lang === 'bn' ? "সারাদিনে বৃষ্টির কোনো সম্ভাবনা নেই।" : "No rainfall expected today."
        };
    } else if (mm > 0 && mm <= 2) {
        return {
            status: lang === 'bn' ? "খুব সামান্য বৃষ্টি" : "Very Light Rain",
            instruction: lang === 'bn' ? "সারাদিন মিলিয়ে খুব সামান্য বৃষ্টির পূর্বাভাস। ছাতা সাথে রাখতে পারেন।" : "Very light rain expected overall today. Carry an umbrella."
        };
    } else if (mm > 2 && mm <= 10) {
        return {
            status: lang === 'bn' ? "হালকা বৃষ্টিপাত" : "Light Rain",
            instruction: lang === 'bn' ? "সারাদিনে হালকা পরিমাণ বৃষ্টির সম্ভাবনা আছে।" : "Light amount of rain expected overall today."
        };
    } else if (mm > 10 && mm <= 30) {
        return {
            status: lang === 'bn' ? "মাঝারি বৃষ্টিপাত" : "Moderate Rain",
            instruction: lang === 'bn' ? "সারাদিনে মাঝারি পরিমাণ বৃষ্টির সম্ভাবনা। বৃষ্টির প্রস্তুতি রাখুন।" : "Moderate amount of rainfall expected. Carry rain protection."
        };
    } else if (mm > 30 && mm <= 60) {
        return {
            status: lang === 'bn' ? "ভারী বৃষ্টিপাত" : "Heavy Rain",
            instruction: lang === 'bn' ? "সারাদিনে ভারী বৃষ্টির পূর্বাভাস। কিছু এলাকায় জলজট হতে পারে।" : "Heavy overall rainfall expected. Possible waterlogging."
        };
    } else if (mm > 60 && mm <= 100) {
        return {
            status: lang === 'bn' ? "অতি ভারী বৃষ্টিপাত" : "Very Heavy Rain",
            instruction: lang === 'bn' ? "প্রচুর বৃষ্টিপাতের পূর্বাভাস রয়েছে। প্রয়োজন ছাড়া বাইরে বের হবেন না।" : "Very heavy rainfall expected. Avoid unnecessary travel."
        };
    } else {
        return {
            status: lang === 'bn' ? "প্রবল বৃষ্টিপাত" : "Extreme Rainfall",
            instruction: lang === 'bn' ? "সারাদিন প্রবল বৃষ্টির কারণে বন্যার আশঙ্কা রয়েছে। সতর্কতা অবলম্বন করুন।" : "Extreme rainfall. Flood risk possible. Follow safety instructions."
        };
    }
}

// --- Logic: Get UV Instruction ---
function getUVInstruction(uv, lang) {
    if (uv <= 2) {
        return {
            status: lang === 'bn' ? "কম" : "Low",
            instruction: lang === 'bn' ? "কম ইউভি ঝুঁকি। কোনো সুরক্ষার প্রয়োজন নেই।" : "Low UV exposure. No protection needed.",
            color: "text-green-600 dark:text-green-400",
            bg: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
            shadow: "shadow-green-500/40",
            gradient: "bg-gradient-to-br from-green-400 to-emerald-500"
        };
    } else if (uv <= 5) {
        return {
            status: lang === 'bn' ? "মাঝারি" : "Moderate",
            instruction: lang === 'bn' ? "বাইরে গেলে রোদচশমা এবং সানস্ক্রিন ব্যবহার করুন।" : "Wear sunglasses and sunscreen if outside.",
            color: "text-yellow-600 dark:text-yellow-400",
            bg: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
            shadow: "shadow-yellow-500/40",
            gradient: "bg-gradient-to-br from-yellow-400 to-amber-500"
        };
    } else if (uv <= 7) {
        return {
            status: lang === 'bn' ? "উচ্চ" : "High",
            instruction: lang === 'bn' ? "সানস্ক্রিন ব্যবহার করুন, টুপি পরুন এবং ছায়ায় থাকুন।" : "Use sunscreen, wear a hat and seek shade.",
            color: "text-orange-600 dark:text-orange-400",
            bg: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
            shadow: "shadow-orange-500/40",
            gradient: "bg-gradient-to-br from-orange-400 to-orange-600"
        };
    } else if (uv <= 10) {
        return {
            status: lang === 'bn' ? "খুব উচ্চ" : "Very High",
            instruction: lang === 'bn' ? "সরাসরি সূর্যের আলো এড়িয়ে চলুন এবং সতর্ক থাকুন।" : "Avoid direct sunlight and use strong protection.",
            color: "text-red-600 dark:text-red-400",
            bg: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
            shadow: "shadow-red-500/40",
            gradient: "bg-gradient-to-br from-red-500 to-rose-600"
        };
    } else {
        return {
            status: lang === 'bn' ? "মারাত্মক" : "Extreme",
            instruction: lang === 'bn' ? "তীব্র রোদে বাইরে যাওয়া থেকে বিরত থাকুন।" : "Avoid going outside during peak sunlight hours.",
            color: "text-purple-600 dark:text-purple-400",
            bg: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
            shadow: "shadow-purple-500/40",
            gradient: "bg-gradient-to-br from-purple-600 to-fuchsia-600"
        };
    }
}

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
    initDateInput();
    applyLanguageUI();
    setupDragScroll();

    startLiveClock();
 

    const cached = readPreference('weatherDataCache');
    if(cached) {
        try {
            const parsed = JSON.parse(cached);
            if (!parsed.timestamp || Date.now() - parsed.timestamp > 900000) throw Error('Expired forecast');
            state.data = parsed.data; 
            state.previousData = parsed.data; 
            state.lat = parsed.lat; state.lng = parsed.lng;
            state.locationName = parsed.locName; state.selectedDate = getTodayString();

            document.getElementById('skeleton-loader').classList.add('hidden');
            const content = document.getElementById('dashboard-content');
            if (content) {
                content.classList.remove('hidden'); content.classList.add('flex');
            }

            try { renderAll(); } catch(e){ console.error("Cache Render error:", e); }
            initMap();
        } catch(e){}
    }

    // Start immediately. Only request precise location from the location control.
    fetchWeather();

    // Only update data occasionally so it's not draining resources
    state.autoRefreshInterval = setInterval(fetchWeather, 900000); // 15 mins instead of 10
    checkDayNightTheme();
});

// --- Number Counting Animation ---
function revealTemperature(el, value) {
    const next = Number.isFinite(value) ? value.toFixed(1) : '--';
    if (el.textContent === next) return;
    el.textContent = next;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.animate([{opacity:.72,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
    }
}

// --- Live Clock & Dates ---
function startLiveClock() {
    updateDateTime();
    state.liveTimeInterval = setInterval(updateDateTime, 1000);
}

function getBanglaDate(date) {
    if(!date) return '';
    const d = date.getDate(); const m = date.getMonth() + 1; const y = date.getFullYear();
    let bYear = y - 593; if(m < 4 || (m === 4 && d < 14)) bYear = y - 594;
    const bMonths = ["বৈশাখ", "জ্যৈষ্ঠ", "আষাঢ়", "শ্রাবণ", "ভাদ্র", "আশ্বিন", "কার্তিক", "অগ্রহায়ণ", "পৌষ", "মাঘ", "ফাল্গুন", "চৈত্র"];
    const bMonthsEn = ["Boishakh", "Joishtho", "Ashar", "Shrabon", "Vadro", "Ashshin", "Kartik", "Ogrohayon", "Poush", "Magh", "Falgun", "Choitro"];
    const bStartDates = [ {m: 4, d: 14}, {m: 5, d: 15}, {m: 6, d: 15}, {m: 7, d: 16}, {m: 8, d: 16}, {m: 9, d: 16}, {m: 10, d: 16}, {m: 11, d: 15}, {m: 12, d: 15}, {m: 1, d: 14}, {m: 2, d: 13}, {m: 3, d: 15} ];

    let bMonthIndex = -1; let bDay = 0;
    for(let i=0; i<12; i++) {
        let nextIdx = (i + 1) % 12; let startM = bStartDates[i].m; let startD = bStartDates[i].d; let endM = bStartDates[nextIdx].m; let endD = bStartDates[nextIdx].d;
        if (endM < startM) endM += 12; let currentM = m < startM ? m + 12 : m;
        if ((currentM === startM && d >= startD) || (currentM > startM && currentM < endM) || (currentM === endM && d < endD)) {
            bMonthIndex = i;
            if(m === startM) bDay = d - startD + 1;
            else { let prevMonthDays = new Date(y, startM, 0).getDate(); bDay = (prevMonthDays - startD + 1) + d; }
            break;
        }
    }
    if(bMonthIndex === -1) { bMonthIndex = 0; bDay = 1; }
    const monthName = state.lang === 'bn' ? bMonths[bMonthIndex] : bMonthsEn[bMonthIndex];
    const numStr = state.lang === 'bn' ? bDay.toLocaleString('bn-BD') : bDay;
    const yearStr = state.lang === 'bn' ? bYear.toLocaleString('bn-BD') : bYear;
    return `${numStr} ${monthName} ${yearStr}`;
}

function getHijriDate(date) {
    if(!date) return '';
    let adjustedDate = new Date(date.getTime());
    adjustedDate.setDate(adjustedDate.getDate() - 1);

    let d = adjustedDate.getDate(); let m = adjustedDate.getMonth() + 1; let y = adjustedDate.getFullYear();
    if (m < 3) { y -= 1; m += 12; }
    let a = Math.floor(y / 100); let b = 2 - a + Math.floor(a / 4);
    if (y < 1583) b = 0;
    if (y === 1582) { if (m > 10) b = -10; if (m === 10) { b = 0; if (d > 4) b = -10; } }

    let jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524;
    b = 0;
    if (jd > 2299160) { a = Math.floor((jd - 1867216.25) / 36524.25); b = 1 + a - Math.floor(a / 4); }
    let bb = jd + b + 1524; let cc = Math.floor((bb - 122.1) / 365.25); let dd = Math.floor(365.25 * cc); let ee = Math.floor((bb - dd) / 30.6001);
    d = (bb - dd) - Math.floor(30.6001 * ee); m = ee - 1;
    if (ee > 13) { cc += 1; m = ee - 13; }
    y = cc - 4716;

    let wd = (((jd + 1 % 7) + 7) % 7) + 1; let iyear = 10631 / 30; let epochastro = 1948084; let shift1 = 8.01 / 60;
    let z = jd - epochastro; let cyc = Math.floor(z / 10631); z = z - 10631 * cyc;
    let j = Math.floor((z - shift1) / iyear); let iy = 30 * cyc + j; z = z - Math.floor(j * iyear + shift1);
    let im = Math.floor((z + 28.5001) / 29.5); if (im === 13) im = 12;
    let id = z - Math.floor(29.5001 * im - 29);

    const hMonthsBn = ["মহররম", "সফর", "রবিউল আউয়াল", "রবিউস সানি", "জমাদিউল আউয়াল", "জমাদিউস সানি", "রজব", "শাবান", "রমজান", "শাওয়াল", "জিলকদ", "জিলহজ"];
    const hMonthsEn = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah"];

    let monthIndex = (im - 1) % 12; if(monthIndex < 0) monthIndex = 0;
    const monthName = state.lang === 'bn' ? hMonthsBn[monthIndex] : hMonthsEn[monthIndex];
    const numStr = state.lang === 'bn' ? id.toLocaleString('bn-BD') : id;
    const yearStr = state.lang === 'bn' ? iy.toLocaleString('bn-BD') : iy;
    return `${numStr} ${monthName}, ${yearStr}`;
}

function updateDateTime() {
    const now = new Date();
    const engEl = document.getElementById('current-date-eng'); const bnEl = document.getElementById('current-date-bn'); const hijriEl = document.getElementById('current-date-hijri'); const timeEl = document.getElementById('current-time-live');
    if(engEl) engEl.innerText = now.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    if(bnEl) bnEl.innerText = getBanglaDate(now) + (state.lang === 'bn' ? ' বঙ্গাব্দ' : ' BS');
    if(hijriEl) hijriEl.innerText = getHijriDate(now) + (state.lang === 'bn' ? ' হিজরি' : ' AH');
    if(timeEl) timeEl.innerText = now.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// --- Drag Scroll Logic (Optimized for Mobile) ---
function setupDragScroll() {
    window.isDraggingCarousel = false; 
    document.querySelectorAll('.drag-scroll').forEach(slider => {
        let isDown = false; let startX; let scrollLeft;

        // Allow CSS animation to resume 
        const resumeAutoScroll = () => {
            setTimeout(() => {
                slider.classList.remove('interacting');
            }, 1000);
        };

        // Mouse Drag Scroll (Enabled on Desktop)
        slider.addEventListener('mousedown', (e) => { 
            isDown = true; slider.classList.add('active'); 
            window.isDraggingCarousel = false;
            startX = e.pageX - slider.offsetLeft; scrollLeft = slider.scrollLeft; 
            slider.classList.add('interacting'); 
        });

        slider.addEventListener('mouseleave', () => { 
            isDown = false; slider.classList.remove('active'); 
            resumeAutoScroll();
        });

        slider.addEventListener('mouseup', () => { 
            isDown = false; slider.classList.remove('active'); 
            setTimeout(() => { window.isDraggingCarousel = false; }, 50);
            resumeAutoScroll();
        });

        slider.addEventListener('mousemove', (e) => { 
            if(!isDown) return; e.preventDefault(); 
            window.isDraggingCarousel = true;
            const x = e.pageX - slider.offsetLeft; const walk = (x - startX) * 2; 
            slider.scrollLeft = scrollLeft - walk; 
        });
    });
}

// --- Utility ---
function getTodayString() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addDays(dateStr, days) { const d = new Date(dateStr + "T00:00:00"); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function cToF(c) { return (c * 9/5) + 32; }

function quickCity(name, lat, lng) {
    cancelSearch(); 
    state.lat = lat; state.lng = lng; state.locationName = name; 
    const cityInputEl = document.getElementById('city-input'); if (cityInputEl) cityInputEl.value = ''; 
    state.selectedDate = getTodayString(); document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate); 
    state.tempAnimateDone = false;
    fetchWeather(); 
}

// --- Theme & Lang ---
const themePicker = document.getElementById('theme-mode');
try { themePicker.value = readPreference('wbd-mode') || 'auto'; } catch {}
function checkDayNightTheme() {
    const hour = new Date().getHours();
    const dark = themePicker.value === 'dark' || (themePicker.value === 'auto' && (hour >= 18 || hour < 6));
    document.documentElement.classList.toggle('dark',dark);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#0b182c' : '#eef6ff';
}
themePicker.addEventListener('change', () => {
    try { savePreference('wbd-mode',themePicker.value); } catch {}
    checkDayNightTheme();
    if (state.data?.current) {
        const c = state.data.current;
        updateBackgroundFx(c.weather_code,c.is_day,c.temperature_2m);
        initOrUpdateCharts();
    }
});
function toggleLang() { 
    state.lang = state.lang === 'en' ? 'bn' : 'en'; 
    applyLanguageUI(); 
    if (state.data) { 
        state.tempAnimateDone = false; 
        try{ renderAll(); }catch(e){console.error(e)}
    } 
}
function applyLanguageUI() {
    themePicker.setAttribute('aria-label',state.lang==='bn'?'থিম':'Theme');
    const labels = state.lang==='bn'?['অটো','লাইট','ডার্ক']:['Auto','Light','Dark'];
    Array.from(themePicker.options).forEach((opt,i)=>opt.textContent=labels[i]);
    document.documentElement.lang = state.lang;
    try { savePreference('weather-language',state.lang); } catch {}
    if (state.lang === 'bn') { 
        document.body.classList.remove('font-sans'); document.body.classList.add('font-bn'); 
        document.querySelectorAll('.lang-label').forEach(el => el.innerText = 'EN'); 
    } else { 
        document.body.classList.remove('font-bn'); document.body.classList.add('font-sans'); 
        document.querySelectorAll('.lang-label').forEach(el => el.innerText = 'BN'); 
    }
    const cityInput = document.getElementById('city-input'); if(cityInput) cityInput.placeholder = translations[state.lang].searchPlaceholder;
    document.querySelectorAll('[data-i18n]').forEach(el => { const key = el.getAttribute('data-i18n'); const label = translations[state.lang][key];
        if (!label) return;
        const text = Array.from(el.childNodes).find(n => n.nodeType === 3 && n.textContent.trim());
        if (text) text.textContent = label;
        else if (!el.children.length) el.textContent = label; });
}

function initDateInput() { 
    const dateInputs = document.querySelectorAll('.date-input'); if(dateInputs.length === 0) return; 
    const today = getTodayString(); state.selectedDate = today; 
    dateInputs.forEach(input => {
        input.value = today;
        input.min = addDays(today, -90);
        input.max = addDays(today, 14);
    });
}

function handleDateChange(inputEl) {
    cancelSearch(); 
    if (inputEl && inputEl.value) { 
        state.selectedDate = inputEl.value; document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate);
        state.tempAnimateDone = false; fetchWeather(); 
    } 
}

// --- Geolocation & Map ---
function initGeolocation(force = false) {
    cancelSearch();
    const icons = document.querySelectorAll('.geo-icon');
    if(force && icons.length) { icons.forEach(icon => { icon.classList.remove('ph-crosshair'); icon.classList.add('ph-spinner', 'animate-spin'); }); }

    if (!("geolocation" in navigator)) {
        if(force && icons.length) { icons.forEach(icon => { icon.classList.remove('ph-spinner', 'animate-spin'); icon.classList.add('ph-crosshair'); }); }
        if(force) showError(state.lang==='bn'?"ব্রাউজার লোকেশন সাপোর্ট করে না!":"Browser doesn't support location!");
        if(!state.data) fetchWeather(); 
        return;
    }

    const options = { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 };

    navigator.geolocation.getCurrentPosition(async (position) => {
        state.lat = position.coords.latitude; state.lng = position.coords.longitude; 
        await reverseGeocode(state.lat, state.lng);

        if(force && icons.length) { icons.forEach(icon => { icon.classList.remove('ph-spinner', 'animate-spin'); icon.classList.add('ph-crosshair'); }); }

        state.selectedDate = getTodayString(); document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate); 
        const cInput = document.getElementById('city-input'); if(cInput) cInput.value = '';

        state.tempAnimateDone = false; fetchWeather();
    }, (error) => {
        if(force && icons.length) { icons.forEach(icon => { icon.classList.remove('ph-spinner', 'animate-spin'); icon.classList.add('ph-crosshair'); }); }

        let errMsg = state.lang==='bn'?"লোকেশন এক্সেস পাওয়া যায়নি!":"Location access denied!";
        switch(error.code) {
            case error.PERMISSION_DENIED: errMsg = state.lang==='bn'?"আপনি লোকেশন পারমিশন দেননি! ব্রাউজার সেটিং থেকে পারমিশন দিন।":"User denied the request for Geolocation."; break;
            case error.POSITION_UNAVAILABLE: errMsg = state.lang==='bn'?"লোকেশন ডেটা পাওয়া যাচ্ছে না!":"Location information is unavailable."; break;
            case error.TIMEOUT: errMsg = state.lang==='bn'?"লোকেশন পেতে সময় বেশি লাগছে!":"The request to get user location timed out."; break;
        }
        if(force) showError(errMsg); else if(!state.data) fetchWeather(); 
    }, options);
}

async function reverseGeocode(lat, lng) {
    try { const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=${state.lang}`); const data = await res.json(); if(lat!==state.lat || lng!==state.lng) return; state.locationName = data.address.city || data.address.state_district || data.address.town || data.address.country || "Detected Location"; } 
    catch(e) { if(lat!==state.lat || lng!==state.lng) return; state.locationName = state.lang === 'bn' ? "নির্বাচিত স্থান" : "Selected Location"; }
}

function initMap() {
    if(typeof L === 'undefined') return; 
    const mapContainer = document.getElementById('weather-map'); if(!mapContainer) return;
    const isMobile = window.innerWidth < 768; 

    if(!state.mapInstance) {
        state.mapInstance = L.map('weather-map', { zoomControl: true, attributionControl: true, scrollWheelZoom: false, dragging: !isMobile, tap: !isMobile }).setView([state.lat, state.lng], 10);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {maxZoom:18,attribution:'Tiles © <a href="https://www.arcgis.com/home/item.html?id=30e5fe3149c34df1ba922e6f5bbf808f">Esri &amp; contributors</a>'}).addTo(state.mapInstance);
        state.mapMarker = L.marker([state.lat, state.lng]).addTo(state.mapInstance);
        state.mapInstance.on('click', async function(e) {
    cancelSearch();
            state.lat = e.latlng.lat;
            state.lng = e.latlng.lng;
            state.mapMarker.setLatLng(e.latlng);
            const locText = document.getElementById('loc-text'); if(locText) locText.innerText = translations[state.lang].locating;
            await reverseGeocode(state.lat, state.lng); state.selectedDate = getTodayString(); document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate); 
            state.tempAnimateDone = false; fetchWeather();
        });
    } else { 
        state.mapInstance.setView([state.lat, state.lng], 10); state.mapMarker.setLatLng([state.lat, state.lng]); 
    }
    setTimeout(() => { if(state.mapInstance) state.mapInstance.invalidateSize(); }, 800);
}

let searchId = 0;
function cancelSearch() {
    searchId++;
    document.getElementById('search-icon').className = 'ph ph-arrow-right text-lg';
}
async function handleLocationSearch() {
    cancelSearch();
    const id = searchId;
    const cityInputEl = document.getElementById('city-input'); if(!cityInputEl) return;
    const cityInput = cityInputEl.value.trim(); if (!cityInput) return;
    const aliases = {
        ঢাকা:'dhaka', চট্টগ্রাম:'chittagong', chattogram:'chittagong', সিলেট:'sylhet',
        রাজশাহী:'rajshahi', খুলনা:'khulna', বরিশাল:'barishal', barisal:'barishal',
        রংপুর:'rangpur', ময়মনসিংহ:'mymensingh', গাজীপুর:'gazipur',
        কুমিল্লা:'comilla', cumilla:'comilla', নারায়ণগঞ্জ:'narayanganj', বগুড়া:'bogra', bogura:'bogra'
    };
    const query = cityInput.toLowerCase().normalize('NFC');
    const match = [...document.querySelectorAll('#city-carousel button')].find(button =>
        button.textContent.trim().toLowerCase() === (aliases[query] || query));
    if (match) { match.click(); return; }
    const searchIcon = document.getElementById('search-icon'); if(searchIcon) { searchIcon.className = 'ph ph-spinner animate-spin text-lg'; }
    try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityInput)}&count=1&language=${state.lang}&format=json`);
        const data = await res.json();
        if (id !== searchId) return;
        if (!data.results || data.results.length === 0) { showError(state.lang === 'bn' ? "শহর পাওয়া যায়নি!" : "City not found."); return; }
        state.lat = data.results[0].latitude; state.lng = data.results[0].longitude;
        state.locationName = `${data.results[0].name}${data.results[0].country ? ', ' + data.results[0].country : ''}`;
        cityInputEl.value = ''; state.selectedDate = getTodayString(); document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate); 
        state.tempAnimateDone = false; await fetchWeather();
    } catch (e) { if (id !== searchId) return; showError(state.lang === 'bn' ? "সার্চ ব্যর্থ হয়েছে" : "Search failed."); } 
    finally { if (id === searchId && searchIcon) { searchIcon.className = 'ph ph-arrow-right text-lg'; } }
}

function forceRefresh() {
    cancelSearch();
    state.selectedDate = getTodayString();
    document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate);
    state.viewingHourIndex = undefined;
    state.originalCurrent = null;
    state.tempAnimateDone = false;
    fetchWeather();
}

// --- Fetch ---
let latestRequest = 0;
async function fetchWeather() {
    const request = ++latestRequest;
    document.getElementById('dashboard-content').setAttribute('aria-busy','true');
    const refreshIcons = document.querySelectorAll('.refresh-icon'); refreshIcons.forEach(icon => icon.classList.add('animate-spin'));
    const content = document.getElementById('dashboard-content'); const loader = document.getElementById('skeleton-loader');

    if (!state.data) { if(content) content.classList.add('hidden'); if(loader) loader.classList.remove('hidden'); }
    hideError(); clearTimeout(state.retryTimeout);

    const todayStr = getTodayString(); const isToday = state.selectedDate === todayStr; const isPast = state.selectedDate < todayStr;
    let baseHourly = "temperature_2m,apparent_temperature,precipitation,wind_speed_10m,wind_direction_10m,relative_humidity_2m,surface_pressure,cloud_cover,weather_code,visibility";
    if (!isPast) baseHourly += ",precipitation_probability";
    const baseDaily = "weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,wind_speed_10m_max,precipitation_sum,sunrise,sunset";
    const baseCurrent = "temperature_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,surface_pressure,cloud_cover";

    let url = `https://api.open-meteo.com/v1/forecast?latitude=${state.lat}&longitude=${state.lng}&hourly=${baseHourly}&daily=${baseDaily}&timezone=auto`;
    if (isToday) url += `&current=${baseCurrent}&forecast_days=7`; 
    else { let endDate = addDays(state.selectedDate, 6); const maxDate = addDays(todayStr, 14); if (endDate > maxDate) endDate = maxDate; url += `&start_date=${state.selectedDate}&end_date=${endDate}`; }

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        if (request !== latestRequest) return;

        if (!isToday && data.hourly && data.hourly.time) {
            const targetTime = state.selectedDate + "T12:00"; let idx = data.hourly.time.findIndex(t => t === targetTime); if (idx === -1) idx = 12; 
            data.current = { time: data.hourly.time[idx], temperature_2m: data.hourly.temperature_2m[idx] ?? 0, apparent_temperature: data.hourly.apparent_temperature[idx] ?? 0, is_day: 1, precipitation: data.hourly.precipitation[idx] ?? 0, weather_code: data.daily?.weather_code?.[0] ?? 0, wind_speed_10m: data.hourly.wind_speed_10m[idx] ?? 0, wind_direction_10m: data.hourly.wind_direction_10m[idx] ?? 0, relative_humidity_2m: data.hourly.relative_humidity_2m[idx] ?? 0, surface_pressure: data.hourly.surface_pressure[idx] ?? 0, cloud_cover: data.hourly.cloud_cover[idx] ?? 0 };
            state.viewingHourIndex = idx;
        } else if (isToday && data.current && data.hourly && data.hourly.time) {
            if (data.current.visibility === undefined) { const currentHourISO = data.current.time.substring(0, 13) + ":00"; const hourIndex = data.hourly.time.findIndex(x => x.startsWith(currentHourISO)); if (hourIndex !== -1) { data.current.visibility = data.hourly.visibility[hourIndex]; } }
            state.viewingHourIndex = undefined;
        }

        state.originalCurrent = null; // Reset real current data on fresh fetch
        state.previousData = state.data; 
        state.data = data; 
        if (isToday) savePreference('weatherDataCache', JSON.stringify({ timestamp: Date.now(), data: state.data, lat: state.lat, lng: state.lng, locName: state.locationName }));
        if(loader) loader.classList.add('hidden');

        if(content) { 
            content.classList.remove('hidden'); content.classList.add('flex'); checkDayNightTheme(); requestAnimationFrame(highlightSection);
            if (!content.dataset.revealed) {
                content.dataset.revealed = '1';
                content.querySelectorAll('.stagger-item').forEach(el=>el.classList.add('animating-in'));
            }
            try { renderAll(); } catch(e){ console.error("Render UI error:", e); }
            initMap(); 

            if (isToday) {
                checkAndSendPushNotification();
            }
        }
    } catch (error) {
        if (request !== latestRequest) return;
        console.error("Fetch error details:", error); 
        showError(state.lang === 'bn' ? "নেটওয়ার্ক সমস্যা। আবার চেষ্টা করা হচ্ছে..." : "Network Error. Retrying..."); 
        if(!state.data) {
            if(loader) loader.classList.add('hidden');
            if(content) { content.classList.remove('hidden'); content.classList.add('flex'); }
            document.getElementById('weather-desc').innerText = "Data Unavailable";
        }
        state.retryTimeout = setTimeout(fetchWeather, 30000);
    } finally {
        if (request === latestRequest) {
            content?.removeAttribute('aria-busy');
            refreshIcons.forEach(icon => icon.classList.remove('animate-spin'));
        }
    }
}

function renderAll() {
    if(!state.data || !state.data.current) return;
    updateDashboardUI(); 
    if(typeof renderHourlyTimeline === 'function') renderHourlyTimeline(); 
    if(typeof renderWeeklyForecast === 'function') renderWeeklyForecast(); 
    initOrUpdateCharts(); 
}

// --- Push Notification System ---
function requestNotificationPermission() {
    if (!("Notification" in window)) {
        console.log("This browser does not support desktop notification");
    } else if (Notification.permission !== "denied" && Notification.permission !== "granted") {
        Notification.requestPermission();
    }
}

function checkAndSendPushNotification() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (!state.data || !state.data.current || !state.previousData || !state.previousData.current) return;

    const current = state.data.current;
    const previous = state.previousData.current;

    let shouldNotify = false;
    let title = "";
    let body = "";
    const isBn = state.lang === 'bn';

    if (current.precipitation > 0 && previous.precipitation === 0) {
        shouldNotify = true;
        title = isBn ? "বৃষ্টি শুরু হচ্ছে!" : "Rain Started!";
        body = isBn ? `${state.locationName} এ বৃষ্টি শুরু হয়েছে। ছাতা সাথে রাখুন!` : `It has started raining in ${state.locationName}. Keep your umbrella ready!`;
    } 
    else if (current.precipitation > 10 && previous.precipitation <= 10) {
        shouldNotify = true;
        title = isBn ? "ভারী বৃষ্টির সতর্কতা!" : "Heavy Rain Alert!";
        body = isBn ? `বৃষ্টির পরিমাণ বাড়ছে (${current.precipitation} মিমি)। নিরাপদে থাকুন।` : `Precipitation is increasing (${current.precipitation} mm). Stay safe.`;
    }
    else if (current.temperature_2m >= 38 && previous.temperature_2m < 38) {
        shouldNotify = true;
        title = isBn ? "তীব্র তাপপ্রবাহ!" : "Extreme Heat Warning!";
        body = isBn ? `তাপমাত্রা ${current.temperature_2m}°C এ পৌঁছেছে। সরাসরি রোদ এড়িয়ে চলুন।` : `Temperature has reached ${current.temperature_2m}°C. Avoid direct sunlight.`;
    }
    else if (current.wind_speed_10m >= 40 && previous.wind_speed_10m < 40) {
        shouldNotify = true;
        title = isBn ? "ঝড়ো বাতাসের সতর্কতা!" : "High Wind Alert!";
        body = isBn ? `বাতাসের গতিবেগ ${current.wind_speed_10m.toFixed(1)} কিমি/ঘণ্টা। সাবধানে থাকুন।` : `Wind speeds are reaching ${current.wind_speed_10m.toFixed(1)} km/h. Be careful.`;
    }

    if (shouldNotify) {
        const lastNotifKey = `lastNotif_${title}`;
        const lastNotifTime = readPreference(lastNotifKey);

        if (!lastNotifTime || (Date.now() - parseInt(lastNotifTime)) > (3 * 60 * 60 * 1000)) {
            sendPushNotification(title, body);
            savePreference(lastNotifKey, Date.now().toString());
        }
    }
}

function sendPushNotification(title, body) {
    try {
        if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
            navigator.serviceWorker.ready.then(function(registration) {
                registration.showNotification(title, {
                    body: body,
                    icon: iconUrl,
                    vibrate: [200, 100, 200, 100, 200, 100, 200],
                    tag: 'weather-alert', 
                    requireInteraction: true
                });
            }).catch(err => {
                new Notification(title, { body: body, icon: iconUrl });
            });
        } else {
            new Notification(title, { body: body, icon: iconUrl });
        }
    } catch (e) {
        console.error("Push Notification failed:", e);
    }
}

// --- Modals Logic (Details) ---
function openDetailsModal(type) {
    const modal = document.getElementById('details-modal'); const body = document.getElementById('details-modal-body');
    if(!modal || !body || !state.data || !state.data.current) return;
    const d = state.data.current; const daily = state.data.daily; const t = translations[state.lang];
    let contentHTML = "";

    document.body.style.overflow = 'hidden';

    if(type === 'current' || type === 'feels' || type === 'humidity' || type === 'wind' || type === 'pressure') {
        contentHTML = `
            <div class="inline-block p-4 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-3xl mb-6 shadow-xl shadow-purple-500/40 text-white animate-float border border-white/20"><i class="ph-fill ph-sun text-6xl" aria-hidden="true"></i></div>
            <h2 class="text-3xl font-black mb-2 text-gray-900 dark:text-white tracking-tight drop-shadow-sm">${t.currentWeather}</h2>
            <p class="text-gray-500 dark:text-gray-400 mb-8 font-black text-[10px] uppercase tracking-widest bg-gray-100/80 dark:bg-white/5 inline-block px-4 py-1.5 rounded-full shadow-inner border border-black/5 dark:border-white/5">${state.locationName}</p>

            <div class="grid grid-cols-2 gap-3 sm:gap-4 text-left">
                <div class="bg-white/70 dark:bg-black/50 p-4 sm:p-5 rounded-[1.5rem] border border-white/80 dark:border-white/10 shadow-sm flex items-center gap-3 sm:gap-4 transition-transform overflow-hidden">
                    <div class="p-2 sm:p-3 bg-gradient-to-br from-orange-400 to-red-500 rounded-2xl text-white shadow-md flex-shrink-0"><i class="ph-fill ph-thermometer text-xl sm:text-2xl" aria-hidden="true"></i></div>
                    <div class="min-w-0 flex-1"><span class="block text-[9px] sm:text-[10px] uppercase font-black text-gray-500 dark:text-gray-400 mb-0.5 tracking-widest truncate">${t.feelsLike}</span><span class="text-lg sm:text-2xl font-black text-gray-900 dark:text-white truncate block">${(state.isFahrenheit?cToF(d.apparent_temperature??0):(d.apparent_temperature??0)).toFixed(1)}°</span></div>
                </div>
                <div class="bg-white/70 dark:bg-black/50 p-4 sm:p-5 rounded-[1.5rem] border border-white/80 dark:border-white/10 shadow-sm flex items-center gap-3 sm:gap-4 transition-transform overflow-hidden">
                    <div class="p-2 sm:p-3 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-2xl text-white shadow-md flex-shrink-0"><i class="ph-fill ph-drop text-xl sm:text-2xl" aria-hidden="true"></i></div>
                    <div class="min-w-0 flex-1"><span class="block text-[9px] sm:text-[10px] uppercase font-black text-gray-500 dark:text-gray-400 mb-0.5 tracking-widest truncate">${t.humidity}</span><span class="text-lg sm:text-2xl font-black text-gray-900 dark:text-white truncate block">${d.relative_humidity_2m??0}%</span></div>
                </div>
                <div class="bg-white/70 dark:bg-black/50 p-4 sm:p-5 rounded-[1.5rem] border border-white/80 dark:border-white/10 shadow-sm flex items-center gap-3 sm:gap-4 transition-transform overflow-hidden">
                    <div class="p-2 sm:p-3 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-2xl text-white shadow-md flex-shrink-0"><i class="ph-fill ph-wind text-xl sm:text-2xl" aria-hidden="true"></i></div>
                    <div class="min-w-0 flex-1"><span class="block text-[9px] sm:text-[10px] uppercase font-black text-gray-500 dark:text-gray-400 mb-0.5 tracking-widest truncate">${t.windSpeed}</span><span class="text-base sm:text-xl font-black text-gray-900 dark:text-white truncate block">${(d.wind_speed_10m??0).toFixed(1)} <span class="text-[9px] sm:text-[10px]">km/h</span></span></div>
                </div>
                <div class="bg-white/70 dark:bg-black/50 p-4 sm:p-5 rounded-[1.5rem] border border-white/80 dark:border-white/10 shadow-sm flex items-center gap-3 sm:gap-4 transition-transform overflow-hidden">
                     <div class="p-2 sm:p-3 bg-gradient-to-br from-purple-400 to-pink-500 rounded-2xl text-white shadow-md flex-shrink-0"><i class="ph-fill ph-gauge text-xl sm:text-2xl" aria-hidden="true"></i></div>
                    <div class="min-w-0 flex-1"><span class="block text-[9px] sm:text-[10px] uppercase font-black text-gray-500 dark:text-gray-400 mb-0.5 tracking-widest truncate">${t.pressure}</span><span class="text-base sm:text-xl font-black text-gray-900 dark:text-white truncate block">${Math.round(d.surface_pressure??1013)} <span class="text-[9px] sm:text-[10px]">hPa</span></span></div>
                </div>
            </div>`;
    } else if(type === 'analytics' && daily) {
        const max = state.isFahrenheit ? cToF(daily.temperature_2m_max?.[0]??0) : (daily.temperature_2m_max?.[0]??0);
        const min = state.isFahrenheit ? cToF(daily.temperature_2m_min?.[0]??0) : (daily.temperature_2m_min?.[0]??0);
        let srStr = daily.sunrise?.[0] ? new Date(daily.sunrise[0]).toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : "--:--";
        let ssStr = daily.sunset?.[0] ? new Date(daily.sunset[0]).toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : "--:--";

        contentHTML = `
            <div class="inline-block p-4 bg-gradient-to-br from-indigo-400 to-purple-600 rounded-3xl mb-6 shadow-lg shadow-indigo-500/30 text-white animate-float"><i class="ph-fill ph-chart-bar text-6xl" aria-hidden="true"></i></div>
            <h2 class="text-2xl font-black mb-8 text-gray-900 dark:text-white tracking-tight drop-shadow-sm">${t.todayAnalytics}</h2>
            <div class="space-y-3">
                <div class="flex justify-between items-center bg-white/70 dark:bg-black/50 p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm transition-shadow">
                    <div class="flex items-center gap-3"><div class="p-2.5 bg-gradient-to-br from-red-400 to-rose-500 rounded-xl text-white shadow-sm"><i class="ph-fill ph-trend-up text-lg" aria-hidden="true"></i></div><span class="font-black text-sm text-gray-800 dark:text-gray-200">${t.highestTemp}</span></div>
                    <span class="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-500">${max.toFixed(1)}°</span>
                </div>
                <div class="flex justify-between items-center bg-white/70 dark:bg-black/50 p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm transition-shadow">
                    <div class="flex items-center gap-3"><div class="p-2.5 bg-gradient-to-br from-blue-400 to-cyan-500 rounded-xl text-white shadow-sm"><i class="ph-fill ph-trend-down text-lg" aria-hidden="true"></i></div><span class="font-black text-sm text-gray-800 dark:text-gray-200">${t.lowestTemp}</span></div>
                    <span class="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-cyan-500">${min.toFixed(1)}°</span>
                </div>
                <div class="flex justify-between items-center bg-white/70 dark:bg-black/50 p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm transition-shadow">
                    <div class="flex items-center gap-3"><div class="p-2.5 bg-gradient-to-br from-orange-300 to-amber-500 rounded-xl text-white shadow-sm"><i class="ph-fill ph-sun-horizon text-lg" aria-hidden="true"></i></div><span class="font-black text-sm text-gray-800 dark:text-gray-200">${t.sunrise}</span></div>
                    <span class="text-xl font-black text-orange-500">${srStr}</span>
                </div>
                <div class="flex justify-between items-center bg-white/70 dark:bg-black/50 p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm transition-shadow">
                    <div class="flex items-center gap-3"><div class="p-2.5 bg-gradient-to-br from-orange-500 to-rose-500 rounded-xl text-white shadow-sm"><i class="ph-fill ph-moon-stars text-lg" aria-hidden="true"></i></div><span class="font-black text-sm text-gray-800 dark:text-gray-200">${t.sunset}</span></div>
                    <span class="text-xl font-black text-orange-600 dark:text-orange-400">${ssStr}</span>
                </div>
                <div class="flex justify-between items-center bg-white/70 dark:bg-black/50 p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm transition-shadow">
                    <div class="flex items-center gap-3"><div class="p-2.5 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-xl text-white shadow-sm"><i class="ph-fill ph-wind text-lg" aria-hidden="true"></i></div><span class="font-black text-sm text-gray-800 dark:text-gray-200">${t.maxWind}</span></div>
                    <span class="text-xl font-black text-teal-600 dark:text-teal-400">${(daily.wind_speed_10m_max?.[0] ?? 0).toFixed(1)} <span class="text-xs">km/h</span></span>
                </div>
            </div>`;
    } else if(type === 'uv') {
        let uv = daily?.uv_index_max?.[0]; 
        const isNight = d.is_day === 0;

        if (isNight) {
            contentHTML = `
                <div class="inline-block p-5 bg-gradient-to-br from-indigo-800 to-slate-900 rounded-[2rem] mb-6 shadow-xl shadow-indigo-900/40 text-white animate-float border border-white/10"><i class="ph-fill ph-moon-stars text-6xl" aria-hidden="true"></i></div>
                <h2 class="text-3xl font-black mb-2 text-gray-900 dark:text-white drop-shadow-sm">${t.uvIndex}</h2>
                <p class="text-gray-500 dark:text-gray-400 mb-8 font-black text-[10px] uppercase tracking-widest">Solar Radiation</p>
                <div class="text-6xl font-black my-8 text-indigo-400 dark:text-indigo-300 drop-shadow-sm">0.0</div>
                <div class="p-6 rounded-2xl bg-white/70 dark:bg-black/50 border border-white/80 dark:border-white/10 shadow-sm">
                    <h4 class="text-xl font-black uppercase tracking-widest mb-2 text-indigo-500">${state.lang === 'bn' ? 'নিরাপদ' : 'SAFE'}</h4>
                    <p class="text-sm font-bold text-gray-700 dark:text-gray-300 leading-relaxed">${state.lang === 'bn' ? 'রাতে ইউভি রশ্মি থাকে না। কোনো সুরক্ষার প্রয়োজন নেই।' : 'No UV radiation at night. Sun protection is not required.'}</p>
                </div>`;
        } else if (uv === undefined || uv === null) {
            contentHTML = `
                <div class="inline-block p-5 bg-gradient-to-br from-gray-400 to-gray-600 rounded-[2rem] mb-6 shadow-xl shadow-gray-500/40 text-white animate-float border border-white/20"><i class="ph-fill ph-sun-dim text-6xl" aria-hidden="true"></i></div>
                <h2 class="text-3xl font-black mb-2 text-gray-900 dark:text-white drop-shadow-sm">${t.uvIndex}</h2>
                <p class="text-gray-500 dark:text-gray-400 mb-8 font-black text-[10px] uppercase tracking-widest">Solar Radiation</p>
                <div class="text-6xl font-black my-8 text-gray-400 dark:text-gray-600 drop-shadow-sm">N/A</div>
                <div class="p-6 rounded-2xl bg-white/70 dark:bg-black/50 border border-white/80 dark:border-white/10 shadow-sm">
                    <h4 class="text-xl font-black uppercase tracking-widest mb-2 text-gray-500">--</h4>
                    <p class="text-sm font-bold text-gray-700 dark:text-gray-300 leading-relaxed">${t.uvAdvice.na}</p>
                </div>`;
        } else {
            const uvInfo = getUVInstruction(uv, state.lang);
            contentHTML = `
                <div class="inline-block p-5 ${uvInfo.gradient} rounded-[2rem] mb-6 shadow-xl ${uvInfo.shadow} text-white animate-float border border-white/20"><i class="ph-fill ph-sun-dim text-6xl" aria-hidden="true"></i></div>
                <h2 class="text-3xl font-black mb-2 text-gray-900 dark:text-white drop-shadow-sm">${t.uvIndex}</h2>
                <p class="text-gray-500 dark:text-gray-400 mb-8 font-black text-[10px] uppercase tracking-widest">Solar Radiation</p>
                <div class="text-7xl font-black my-8 text-transparent bg-clip-text ${uvInfo.gradient} drop-shadow-sm filter saturate-150">${uv.toFixed(1)}</div>
                <div class="p-6 rounded-2xl bg-white/70 dark:bg-black/50 border border-white/80 dark:border-white/10 shadow-sm">
                    <h4 class="text-xl font-black uppercase tracking-widest mb-2 ${uvInfo.color}">${uvInfo.status}</h4>
                    <p class="text-sm font-bold text-gray-700 dark:text-gray-300 leading-relaxed">${uvInfo.instruction}</p>
                </div>`;
        }
    } else if(type === 'rain') {
        const totalRain = daily?.precipitation_sum?.[0] ?? d.precipitation ?? 0;

        let maxProb = 0;
        if (state.data.hourly && state.data.hourly.precipitation_probability) {
            let startIndex = 0;
            if (state.selectedDate === getTodayString()) {
                const now = new Date();
                const pad = n => n.toString().padStart(2, '0');
                const currentHourLocal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
                startIndex = Math.max(0, state.data.hourly.time.findIndex(x => x === currentHourLocal));
            } else {
                startIndex = Math.max(0, state.data.hourly.time.findIndex(x => x.startsWith(state.selectedDate)));
            }
            const probs = state.data.hourly.precipitation_probability.slice(startIndex, startIndex + 24);
            if(probs.length) maxProb = Math.max(...probs);
        }

        const rainInfo = getRainfallInstruction(totalRain, state.lang);
        const toBnNumLocal = (num) => num.toString().replace(/\d/g, val => '০১২৩৪৫৬৭৮৯'[val]);

        contentHTML = `
            <div class="inline-block p-5 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-[2rem] mb-6 shadow-xl shadow-blue-500/40 text-white animate-float border border-white/20"><i class="ph-fill ph-drop text-6xl" aria-hidden="true"></i></div>
            <h2 class="text-3xl font-black mb-2 text-gray-900 dark:text-white drop-shadow-sm">${t.monsoonTracker}</h2>
            <p class="text-gray-500 dark:text-gray-400 mb-6 font-black text-[10px] uppercase tracking-widest">24-Hour Precipitation</p>

            <div class="grid grid-cols-2 gap-3 mb-8 text-left">
                <div class="bg-blue-50/80 dark:bg-blue-900/30 p-4 rounded-2xl border border-blue-100 dark:border-blue-800/50 shadow-inner flex flex-col justify-center items-center text-center">
                    <span class="block text-[10px] uppercase font-black text-blue-600 dark:text-blue-400 tracking-widest mb-1">${state.lang==='bn'?'বৃষ্টির সম্ভাবনা':'Rain Chance'}</span>
                    <span class="text-2xl font-black text-blue-900 dark:text-blue-100">${state.lang==='bn'?toBnNumLocal(maxProb):maxProb}%</span>
                </div>
                <div class="bg-indigo-50/80 dark:bg-indigo-900/30 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-800/50 shadow-inner flex flex-col justify-center items-center text-center">
                    <span class="block text-[10px] uppercase font-black text-indigo-600 dark:text-indigo-400 tracking-widest mb-1">${state.lang==='bn'?'অবস্থা':'Status'}</span>
                    <span class="text-lg font-black text-indigo-900 dark:text-indigo-100 leading-tight">${rainInfo.status}</span>
                </div>
            </div>

            <div class="flex justify-center items-end gap-2 mb-6">
                <div class="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-blue-500 to-cyan-400 leading-none drop-shadow-sm filter saturate-150">${totalRain.toFixed(1)}</div>
                <div class="text-2xl font-black text-gray-400 dark:text-gray-500 mb-2">mm</div>
            </div>

            <div class="bg-white/70 dark:bg-black/50 border border-white/80 dark:border-white/10 p-5 rounded-2xl shadow-sm text-left">
                <h4 class="font-black text-blue-600 dark:text-blue-400 mb-1.5 uppercase tracking-widest text-[11px] flex items-center gap-1.5"><i class="ph-fill ph-info" aria-hidden="true"></i> ${state.lang==='bn'?'নির্দেশনা':'Instruction'}</h4>
                <p class="text-sm font-bold text-gray-800 dark:text-gray-200 leading-relaxed">${rainInfo.instruction}</p>
            </div>`;
    } else if(type === 'flood' && daily) {
        const tr = daily.precipitation_sum?.[0] ?? 0;
        let fs = tr > 50 ? (state.lang==='bn'?'বিপজ্জনক':'Danger') : (tr > 20 ? (state.lang==='bn'?'সতর্কতা':'Warning') : (state.lang==='bn'?'নিরাপদ':'Safe'));
        let col = tr > 50 ? 'text-red-500' : (tr > 20 ? 'text-yellow-500' : 'text-green-500');
        let bgc = tr > 50 ? 'bg-gradient-to-br from-red-500 to-rose-600' : (tr > 20 ? 'bg-gradient-to-br from-yellow-400 to-orange-500' : 'bg-gradient-to-br from-green-400 to-emerald-500');
        let sc = tr > 50 ? 'shadow-red-500/40' : (tr > 20 ? 'shadow-yellow-500/40' : 'shadow-green-500/40');
        contentHTML = `
            <div class="inline-block p-5 ${bgc} rounded-[2rem] mb-6 shadow-xl ${sc} text-white animate-float border border-white/20"><i class="ph-fill ph-waves text-6xl" aria-hidden="true"></i></div>
            <h2 class="text-3xl font-black mb-2 text-gray-900 dark:text-white drop-shadow-sm">${t.floodRisk}</h2>
            <p class="text-gray-500 dark:text-gray-400 mb-8 font-black text-[10px] uppercase tracking-widest">Based on Rain Intensity</p>
            <div class="text-5xl font-black my-10 ${col} uppercase tracking-tight drop-shadow-sm filter saturate-150">${fs}</div>
            <div class="bg-white/70 dark:bg-black/50 border border-white/80 dark:border-white/10 p-6 rounded-2xl shadow-sm"><p class="text-sm font-bold text-gray-700 dark:text-gray-300 leading-relaxed">${state.lang==='bn'?'বৃষ্টিপাতের পরিমাণের উপর ভিত্তি করে আজকের সম্ভাব্য বন্যা পরিস্থিতি বা জলমগ্নতার ঝুঁকি বিশ্লেষণ করা হয়েছে। এটি একটি প্রাথমিক ধারণা মাত্র।':'Analyzed possible flood status or waterlogging risk today based on expected total rainfall volume. This is a preliminary estimation.'}</p></div>`;
    } else return; 

    body.innerHTML = contentHTML; modal.classList.remove('hidden'); modal.classList.add('flex');
    setTimeout(() => { modal.classList.remove('opacity-0'); document.getElementById('details-modal-content').classList.remove('scale-95'); }, 10);
}

function closeDetailsModal() {
    const modal = document.getElementById('details-modal');
    if(modal) { 
        modal.classList.add('opacity-0'); const content = document.getElementById('details-modal-content'); if(content) content.classList.add('scale-95'); 
        setTimeout(() => { 
            modal.classList.add('hidden'); modal.classList.remove('flex'); 
            document.body.style.overflow = 'auto';
        }, 300); 
    }
}

// --- Alert System (Banner only) ---
function checkAlerts(current) {
    const banner = document.getElementById('weather-alert-banner'); if(!banner) return;
    const iconEl = document.getElementById('alert-icon'); const msgEl = document.getElementById('alert-message'); if(!iconEl || !msgEl) return;
    const tAlerts = translations[state.lang].alerts;

    let alertMsg = ""; let alertClass = ""; let icon = "ph-fill ph-warning";

    if (current.temperature_2m > 38) { alertMsg = tAlerts.heat; alertClass = "border-red-500 bg-red-50/90 dark:bg-red-900/50 text-red-800 dark:text-red-200"; } 
    else if (current.wind_speed_10m > 60) { alertMsg = tAlerts.storm; alertClass = "border-orange-500 bg-orange-50/90 dark:bg-orange-900/50 text-orange-800 dark:text-orange-200"; icon = "ph-fill ph-wind"; } 
    else if (current.precipitation > 15) { alertMsg = tAlerts.rain; alertClass = "border-blue-500 bg-blue-50/90 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200"; icon = "ph-fill ph-cloud-rain"; }

    if (alertMsg) { banner.className = `glass-panel border-l-4 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl shadow-md animate-pulse ${alertClass}`; msgEl.innerText = alertMsg; iconEl.className = `${icon} text-2xl`; banner.classList.remove('hidden'); } 
    else { banner.classList.add('hidden'); }
}

// --- Daily Briefing (Notification System Replacement) ---
function openBriefingModal() { 
    const modal = document.getElementById('briefing-modal'); 
    if(!modal) return; 
    renderBriefingFeed();
    document.body.style.overflow = 'hidden';
    modal.classList.remove('hidden'); modal.classList.add('flex'); 
    setTimeout(() => { modal.classList.remove('opacity-0'); const content = document.getElementById('briefing-modal-content'); if(content) content.classList.remove('scale-95'); }, 10); 
}

function closeBriefingModal() { 
    const modal = document.getElementById('briefing-modal'); 
    if(!modal) return; 
    modal.classList.add('opacity-0'); const content = document.getElementById('briefing-modal-content'); if(content) content.classList.add('scale-95'); 
    setTimeout(() => { 
        modal.classList.add('hidden'); modal.classList.remove('flex'); 
        document.body.style.overflow = 'auto';
    }, 400); 
}

function renderBriefingFeed() {
    const container = document.getElementById('briefing-content');
    if (!container || !state.data || !state.data.current) return;

    const isBn = state.lang === 'bn';
    const current = state.data.current;
    const daily = state.data.daily;

    const toBnNum = (num) => num ? num.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : "০";
    const toBnFloat = (num) => num ? num.toFixed(1).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : "০.০";

    let maxT = state.isFahrenheit ? cToF(daily.temperature_2m_max[0]) : daily.temperature_2m_max[0];
    let minT = state.isFahrenheit ? cToF(daily.temperature_2m_min[0]) : daily.temperature_2m_min[0];
    let curT = state.isFahrenheit ? cToF(current.temperature_2m) : current.temperature_2m;
    let fl = state.isFahrenheit ? cToF(current.apparent_temperature) : current.apparent_temperature;
    let humidity = current.relative_humidity_2m ?? 0;

    let rain = daily.precipitation_sum[0] || 0;
    let uv = daily.uv_index_max[0] || 0;
    let wind = daily.wind_speed_10m_max[0] || 0;
    let weatherMeta = getWeatherMeta(current.weather_code, current.is_day);

    let srStr = "--:--"; let ssStr = "--:--"; let daylightStrBn = "--"; let daylightStrEn = "--";
    if(daily.sunrise?.[0] && daily.sunset?.[0]) {
        const srDate = new Date(daily.sunrise[0]); const ssDate = new Date(daily.sunset[0]);
        srStr = srDate.toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
        ssStr = ssDate.toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
        const diffMs = ssDate - srDate;
        const diffHrs = Math.floor(diffMs / 3600000); const diffMins = Math.floor((diffMs % 3600000) / 60000);
        daylightStrBn = `${toBnNum(diffHrs)} ঘণ্টা ${toBnNum(diffMins)} মিনিট`;
        daylightStrEn = `${diffHrs}h ${diffMins}m`;
    }

    let html = '';

    const createNotif = (icon, iconColor, bgGlow, title, desc, timeStr) => `
        <div class="p-4 bg-white/80 dark:bg-black/50 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm flex gap-4 relative overflow-hidden group hover:scale-[1.02] transition-transform">
            <div class="absolute left-0 top-0 bottom-0 w-1.5 ${bgGlow} opacity-80"></div>
            <div class="p-3 ${bgGlow} bg-opacity-10 dark:bg-opacity-20 rounded-xl ${iconColor} self-start flex-shrink-0 shadow-inner"><i class="${icon} text-xl" aria-hidden="true"></i></div>
            <div class="flex-grow">
                <div class="flex justify-between items-start mb-1">
                    <h4 class="text-sm font-black text-gray-900 dark:text-white tracking-tight">${title}</h4>
                    <span class="text-[9px] font-bold text-gray-400 uppercase tracking-widest">${timeStr}</span>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-300 leading-relaxed font-medium">${desc}</p>
            </div>
        </div>
    `;

    // 1. Overview Notification
    let title1 = isBn ? "বর্তমান অবস্থা" : "Current Conditions";
    let desc1 = isBn 
        ? `এই মুহূর্তে আপনার এলাকার তাপমাত্রা <span class="font-bold">${toBnFloat(curT)}°C</span>, যদিও আপনার কাছে এটি <span class="font-bold">${toBnFloat(fl)}°C</span> এর মতো মনে হতে পারে। বাতাসে আর্দ্রতা আছে <span class="font-bold">${toBnNum(humidity)}%</span>।` 
        : `The current temperature is <span class="font-bold">${curT.toFixed(1)}°C</span>, but it actually feels like <span class="font-bold">${fl.toFixed(1)}°C</span>. Humidity is at <span class="font-bold">${humidity}%</span>.`;
    html += createNotif(weatherMeta.icon, "text-indigo-600 dark:text-indigo-400", "bg-indigo-500", title1, desc1, isBn?"এখন":"Now");

    // 2. Sun & UV Notification
    let title2 = isBn ? "সূর্য ও রোদের তীব্রতা" : "Sun & UV Index";

    const uvInfoBn = getUVInstruction(uv, 'bn');
    let uvLevelBn = uvInfoBn.status;
    let uvInstructionBn = uvInfoBn.instruction;

    const uvInfoEn = getUVInstruction(uv, 'en');
    let uvLevelEn = uvInfoEn.status;
    let uvInstructionEn = uvInfoEn.instruction;

    let desc2 = isBn
        ? `আজ সূর্যোদয় হয়েছে <span class="font-bold">${srStr}</span>-এ এবং সূর্যাস্ত হবে <span class="font-bold">${ssStr}</span>-এ। সারাদিনে আপনি প্রায় <span class="font-bold">${daylightStrBn}</span> দিনের আলো পাবেন। 
        <br/><br/>আজ রোদের তীব্রতা (ইউভি ইনডেক্স) সর্বোচ্চ <span class="font-bold">${toBnFloat(uv)} (${uvLevelBn})</span> পর্যন্ত উঠতে পারে। ${uvInstructionBn}`
        : `Sunrise was at <span class="font-bold">${srStr}</span> and sunset will be at <span class="font-bold">${ssStr}</span>, giving you about <span class="font-bold">${daylightStrEn}</span> of daylight. 
        <br/><br/>The maximum UV Index for today is <span class="font-bold">${uv.toFixed(1)} (${uvLevelEn})</span>. ${uvInstructionEn}`;

    if(current.is_day === 0) {
         desc2 = isBn 
            ? `সূর্যোদয় হয়েছিল <span class="font-bold">${srStr}</span>-এ এবং সূর্যাস্ত হয়েছে <span class="font-bold">${ssStr}</span>-এ। সারাদিনে আপনি প্রায় <span class="font-bold">${daylightStrBn}</span> দিনের আলো পেয়েছেন। 
            <br/><br/>এখন রাত, তাই সূর্যের ক্ষতিকর রশ্মির (ইউভি ইনডেক্স) কোনো প্রভাব নেই।` 
            : `Sunrise was at <span class="font-bold">${srStr}</span> and sunset was at <span class="font-bold">${ssStr}</span>, giving you about <span class="font-bold">${daylightStrEn}</span> of daylight. 
            <br/><br/>It is currently night time, so there is no UV exposure.`;
    }

    html += createNotif("ph-fill ph-sun-horizon", "text-orange-500 dark:text-orange-400", "bg-orange-500", title2, desc2, isBn?"আজ":"Today");

    // 3. Rain, Wind & Flood Notification
    let title3 = isBn ? "বৃষ্টি, বাতাস ও সতর্কতা" : "Rain, Wind & Alerts";

    const rainInfo = getRainfallInstruction(rain, state.lang);
    let rainStatus = rainInfo.status;
    let rainInstruction = rainInfo.instruction;

    let rainTextBn = rain > 0 ? `আজ সারাদিনে প্রায় <span class="font-bold">${toBnFloat(rain)} মিলিমিটার (${rainStatus})</span> বৃষ্টির পূর্বাভাস আছে। ${rainInstruction}` : `আজ বৃষ্টির কোনো সম্ভাবনা নেই। ছাতা ছাড়াই নিশ্চিন্তে বাইরে যেতে পারেন।`;
    let rainTextEn = rain > 0 ? `Expect around <span class="font-bold">${rain.toFixed(1)} mm (${rainStatus})</span> of rain today. ${rainInstruction}` : `No rain is expected today. You're good to go without an umbrella.`;

    let windTextBn = `বাতাসের সর্বোচ্চ গতিবেগ ঘণ্টায় প্রায় <span class="font-bold">${toBnFloat(wind)} কিলোমিটার</span> পর্যন্ত পৌঁছাতে পারে।`;
    let windTextEn = `Wind gusts could reach up to <span class="font-bold">${wind.toFixed(1)} km/h</span>.`;

    let floodTextBn = rain > 50 ? "<span class='text-red-600 dark:text-red-400 font-bold'>সতর্কতা: ভারী বৃষ্টির কারণে আপনার এলাকায় জলমগ্নতা বা বন্যার তীব্র ঝুঁকি রয়েছে।</span>" : (rain > 20 ? "<span class='text-yellow-600 dark:text-yellow-400 font-bold'>সাবধানে থাকবেন: বৃষ্টির কারণে কিছু নিচু জায়গায় পানি জমতে পারে।</span>" : "<span class='text-green-600 dark:text-green-400 font-bold'>বর্তমানে বন্যার কোনো ঝুঁকি নেই, পরিস্থিতি স্বাভাবিক।</span>");
    let floodTextEn = rain > 50 ? "<span class='text-red-600 dark:text-red-400 font-bold'>Alert: Severe risk of flooding or waterlogging due to heavy rain.</span>" : (rain > 20 ? "<span class='text-yellow-600 dark:text-yellow-400 font-bold'>Be aware: Potential waterlogging in some areas.</span>" : "<span class='text-green-600 dark:text-green-400 font-bold'>No risk of flooding today. Everything looks normal.</span>");

    let desc3 = isBn
        ? `${rainTextBn}<br/><br/>${windTextBn}<br/><br/>${floodTextBn}`
        : `${rainTextEn}<br/><br/>${windTextEn}<br/><br/>${floodTextEn}`;

    let icon3 = rain > 0 ? "ph-fill ph-cloud-rain" : "ph-fill ph-wind";
    let color3 = rain > 0 ? "text-blue-500 dark:text-blue-400" : "text-teal-500 dark:text-teal-400";
    let glow3 = rain > 0 ? "bg-blue-500" : "bg-teal-500";

    html += createNotif(icon3, color3, glow3, title3, desc3, isBn?"আজ":"Today");

    container.innerHTML = html;
}

// --- Compare System ---
function openCompareModal() {
    const modal = document.getElementById('compare-modal'); const cmpRes = document.getElementById('cmp-results'); if(!modal) return; if(cmpRes) cmpRes.classList.add('hidden');
    const select1 = document.getElementById('cmp-city1-select');
    const other = document.getElementById('cmp-city2-select');
    select1.value = [...select1.options].find(o => {
        const [lat,lng] = o.value.split(',').map(Number);
        return Math.abs(lat-state.lat)<0.005 && Math.abs(lng-state.lng)<0.005;
    })?.value || 'current';
    if (select1.value === other.value) other.selectedIndex = other.selectedIndex === 0 ? 1 : 0;
    document.getElementById('cmp-error').textContent = '';
    document.querySelector('#compare-modal .overflow-y-auto').scrollTop = 0;

    document.body.style.overflow = 'hidden';

    modal.classList.remove('hidden'); modal.classList.add('flex'); setTimeout(() => { modal.classList.remove('opacity-0'); const content = document.getElementById('compare-modal-content'); if(content) content.classList.remove('scale-95'); }, 10);
}

function closeCompareModal() { 
    const modal = document.getElementById('compare-modal'); if(!modal) return; 
    modal.classList.add('opacity-0'); const content = document.getElementById('compare-modal-content'); if(content) content.classList.add('scale-95'); 
    setTimeout(() => { 
        modal.classList.add('hidden'); modal.classList.remove('flex'); 
        document.body.style.overflow = 'auto';
    }, 400); 
}

async function runComparison(btn) {
    if (btn.getAttribute('aria-busy') === 'true') return;
    const select1 = document.getElementById('cmp-city1-select'); const select2 = document.getElementById('cmp-city2-select'); if(!select1 || !select2) return;
    const val1 = select1.value; const val2 = select2.value;
    const name1 = val1 === 'current' ? state.locationName.split(',')[0] : select1.options[select1.selectedIndex].text; const name2 = select2.options[select2.selectedIndex].text;
    const error = document.getElementById('cmp-error');
    const results = document.getElementById('cmp-results');
    results.classList.add('hidden');
    error.textContent = '';
    const first = val1 === 'current' ? [state.lat,state.lng].join(',') : val1;
    if (first === val2) {
        error.textContent = state.lang === 'bn' ? 'দুটি আলাদা শহর বেছে নিন।' : 'Choose two different cities.';
        return;
    }
    const originalText = btn.innerHTML;
    select1.disabled = select2.disabled = true;
    btn.setAttribute('aria-busy','true');
    btn.textContent = state.lang === 'bn' ? 'তথ্য আসছে…' : 'Loading…';
    try {
        const loadCurrent = async value => {
            const [lat,lng] = value.split(',');
            const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation,wind_speed_10m&timezone=auto`, {signal:AbortSignal.timeout(16000)});
            if (!response.ok) throw Error('Comparison unavailable');
            return (await response.json()).current;
        };
        const [data1,data2] = await Promise.all([loadCurrent(first), loadCurrent(val2)]);

        const resC1 = document.getElementById('res-c1'); const resC2 = document.getElementById('res-c2'); if(resC1) resC1.innerText = name1; if(resC2) resC2.innerText = name2;
        let t1 = state.isFahrenheit ? cToF(data1.temperature_2m) : data1.temperature_2m; let t2 = state.isFahrenheit ? cToF(data2.temperature_2m) : data2.temperature_2m;

        const cmpT1 = document.getElementById('cmp-t1'); const cmpT2 = document.getElementById('cmp-t2');
        if(cmpT1) { cmpT1.innerText = `${t1.toFixed(1)}°`; cmpT1.className = `font-black text-3xl ${t1>t2 ? 'text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-500':'text-gray-900 dark:text-white'}`; }
        if(cmpT2) { cmpT2.innerText = `${t2.toFixed(1)}°`; cmpT2.className = `font-black text-3xl ${t2>t1 ? 'text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-500':'text-gray-900 dark:text-white'}`; }

        const cmpR1 = document.getElementById('cmp-r1'); const cmpR2 = document.getElementById('cmp-r2');
        if(cmpR1) cmpR1.innerText = `${data1.precipitation ?? 0} mm`; if(cmpR2) cmpR2.innerText = `${data2.precipitation ?? 0} mm`;

        const cmpW1 = document.getElementById('cmp-w1'); const cmpW2 = document.getElementById('cmp-w2');
        if(cmpW1) cmpW1.innerText = `${(data1.wind_speed_10m ?? 0).toFixed(1)} km/h`; if(cmpW2) cmpW2.innerText = `${(data2.wind_speed_10m ?? 0).toFixed(1)} km/h`;

        let winText = ""; const bName = state.lang==='bn';
        if(t1 > t2) winText = bName ? `${name1} ${(t1-t2).toFixed(1)}° বেশি গরম` : `${name1} is warmer by ${(t1-t2).toFixed(1)}°`;
        else if(t2 > t1) winText = bName ? `${name2} ${(t2-t1).toFixed(1)}° বেশি গরম` : `${name2} is warmer by ${(t2-t1).toFixed(1)}°`;
        else winText = bName ? "উভয় শহরের তাপমাত্রা সমান" : "Both cities have same temperature.";

        const box = document.getElementById('cmp-winner-box'); 
        if(box) { box.innerText = winText; box.className = "mt-8 p-5 rounded-2xl text-center font-black text-base sm:text-lg bg-gradient-to-r from-emerald-500/20 to-teal-600/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 shadow-inner"; }
        results.classList.remove('hidden');
        results.scrollIntoView({block:'nearest'});
    } catch {
        error.textContent = state.lang==='bn' ? 'তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।' : 'Unable to compare. Please retry.';
    } finally {
        btn.disabled = select1.disabled = select2.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.innerHTML = originalText;
    }
}

// --- UI Updaters ---
function updateDashboardUI() {
    const d = state.data; const t = translations[state.lang];
    const current = d.current; const hourly = d.hourly; const daily = d.daily;

    let temp = current.temperature_2m ?? 0; let displayTemp = state.isFahrenheit ? cToF(temp) : temp;
    const locTextEl = document.getElementById('loc-text'); const lastUpdatedEl = document.getElementById('last-updated'); const currentTempEl = document.getElementById('current-temp');

    if(locTextEl) locTextEl.innerText = state.locationName;
    if(lastUpdatedEl) lastUpdatedEl.innerText = new Date().toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });

    if(currentTempEl) {
        if(!state.tempAnimateDone) {
            revealTemperature(currentTempEl,displayTemp);
            state.tempAnimateDone = true;
        } else {
            revealTemperature(currentTempEl,displayTemp);
        }
    }
    document.querySelectorAll('.unit-display').forEach(el => el.innerText = state.isFahrenheit ? '°F' : '°C');

    const weatherMeta = getWeatherMeta(current.weather_code, current.is_day);
    const weatherDescEl = document.getElementById('weather-desc'); const iconContainer = document.getElementById('weather-icon-large');
    const weatherHeading = document.getElementById('weather-heading');

    if(weatherHeading) {
        if (state.viewingHourIndex !== undefined) {
            const viewingDate = new Date(state.data.hourly.time[state.viewingHourIndex]);
            const dateStr = viewingDate.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { day: 'numeric', month: 'long' });
            const timeStr = viewingDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit' });
            weatherHeading.innerText = `${state.lang === 'bn' ? 'পূর্বাভাস: ' : 'Forecast: '} ${dateStr}, ${timeStr}`;
            weatherHeading.removeAttribute('data-i18n');
        } else if (state.selectedDate !== getTodayString()) {
            const selectedD = new Date(state.selectedDate);
            const dateStr = selectedD.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { day: 'numeric', month: 'long' });
            weatherHeading.innerText = `${state.lang === 'bn' ? 'পূর্বাভাস: ' : 'Forecast: '} ${dateStr}`;
            weatherHeading.removeAttribute('data-i18n');
        } else {
            weatherHeading.innerText = t.currentWeather;
            weatherHeading.setAttribute('data-i18n', 'currentWeather');
        }
    }

    if(weatherDescEl) {
        weatherDescEl.innerText = weatherMeta.label;
        if (weatherMeta.type === 'clear-day') weatherDescEl.className = "text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-yellow-400 capitalize tracking-tight drop-shadow-sm filter saturate-150";
        else if (weatherMeta.type === 'rain' || weatherMeta.type === 'thunderstorm') weatherDescEl.className = "text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-400 dark:from-blue-400 dark:to-indigo-300 capitalize tracking-tight drop-shadow-sm filter saturate-150";
        else weatherDescEl.className = "text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-gray-700 to-gray-500 dark:from-gray-300 dark:to-gray-100 capitalize tracking-tight drop-shadow-sm filter saturate-150";
    }
    if(iconContainer) { 
        let glowColor = "bg-blue-500";
        if(weatherMeta.type === 'clear-day') glowColor = "bg-orange-500";
        if(weatherMeta.type === 'clear-night') glowColor = "bg-indigo-500";
        iconContainer.innerHTML = `
            <div class="absolute inset-0 ${glowColor} blur-[60px] opacity-20 rounded-full scale-150 z-[-1] animate-pulse-glow"></div>
            <i class="${weatherMeta.icon} text-9xl md:text-[14rem] filter drop-shadow-[0_20px_20px_rgba(0,0,0,0.2)] transition-transform duration-700 hover:scale-105" aria-hidden="true"></i>
        `; 
        iconContainer.style.color = weatherMeta.color; 
    }

    checkAlerts(current); 

    updateBackgroundFx(current.weather_code, current.is_day, temp);

    if (document.getElementById('feels-like-val')) {
        let fl = current.apparent_temperature ?? temp;
        document.getElementById('feels-like-val').innerText = (state.isFahrenheit ? cToF(fl) : fl).toFixed(1);
    }
    if (document.getElementById('pressure-val')) {
        document.getElementById('pressure-val').innerText = Math.round(current.surface_pressure ?? 1013);
    }

    if(daily) {
        if (document.getElementById('max-wind-val')) document.getElementById('max-wind-val').innerText = (daily.wind_speed_10m_max?.[0] ?? 0).toFixed(1);
        const tMax = state.isFahrenheit ? cToF(daily.temperature_2m_max?.[0] ?? temp) : (daily.temperature_2m_max?.[0] ?? temp);
        const tMin = state.isFahrenheit ? cToF(daily.temperature_2m_min?.[0] ?? temp) : (daily.temperature_2m_min?.[0] ?? temp);

        if (document.getElementById('today-high')) document.getElementById('today-high').innerText = tMax.toFixed(1);
        if (document.getElementById('today-low')) document.getElementById('today-low').innerText = tMin.toFixed(1);

        const tempInd = document.getElementById('temp-range-indicator');
        if(tempInd && tMax > tMin) { let cT = displayTemp; let pct = ((cT - tMin) / (tMax - tMin)) * 100; pct = Math.max(0, Math.min(100, pct)); tempInd.style.left = `${pct}%`; }

        // Sunrise & Sunset Times
        if(daily.sunrise?.[0] && daily.sunset?.[0]) {
            const srDate = new Date(daily.sunrise[0]); const ssDate = new Date(daily.sunset[0]);
            const srEl = document.getElementById('today-sunrise'); if(srEl) srEl.innerText = srDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
            const ssEl = document.getElementById('today-sunset'); if(ssEl) ssEl.innerText = ssDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
            const diffMs = ssDate - srDate; const diffHrs = Math.floor(diffMs / 3600000); const diffMins = Math.floor((diffMs % 3600000) / 60000);
            const dlEl = document.getElementById('today-daylight'); if(dlEl) { let dlText = state.lang === 'bn' ? `${diffHrs.toLocaleString('bn-BD')} ঘ. ${diffMins.toLocaleString('bn-BD')} মি.` : `${diffHrs}h ${diffMins}m`; dlEl.innerText = dlText; }

            // ---- Live Sun Countdown Logic (Premium Layout) ----
            clearInterval(state.sunCountdownInterval);
            const cdContainer = document.getElementById('sun-countdown-container');
            const cdIconBg = document.getElementById('sun-countdown-icon-bg');
            const cdIcon = document.getElementById('sun-countdown-icon');
            const cdLabel = document.getElementById('sun-countdown-label');
            const cdTimerBlocks = document.getElementById('sun-countdown-timer-blocks');
            const cdPulseColor = document.getElementById('sun-countdown-pulse');
            const cdPulseCore = document.getElementById('sun-countdown-pulse-core');
            const cdBgGlow = document.getElementById('sun-countdown-bg-glow');

            if(cdContainer) {
                if (state.selectedDate === getTodayString()) {
                    cdContainer.classList.remove('hidden');

                    const updateTimer = () => {
                        const now = new Date();
                        const todaySunrise = new Date(daily.sunrise[0]);
                        const todaySunset = new Date(daily.sunset[0]);
                        const tomorrowSunrise = daily.sunrise[1] ? new Date(daily.sunrise[1]) : new Date(todaySunrise.getTime() + 86400000);

                        let targetTime, isSunsetTarget;

                        if (now < todaySunrise) {
                            targetTime = todaySunrise;
                            isSunsetTarget = false;
                        } else if (now >= todaySunrise && now < todaySunset) {
                            targetTime = todaySunset;
                            isSunsetTarget = true;
                        } else {
                            targetTime = tomorrowSunrise;
                            isSunsetTarget = false;
                        }

                        // Set Colors & Text based on Target (Fixed Icons and Colors)
                        if (isSunsetTarget) {
                            cdContainer.style.borderColor = 'rgba(99, 102, 241, 0.2)'; // Indigo hue for approaching night
                            cdBgGlow.className = 'absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-indigo-500 opacity-[0.05] z-0 pointer-events-none';
                            cdIconBg.className = 'relative flex items-center justify-center h-10 w-10 rounded-[1rem] shadow-md flex-shrink-0 z-10 bg-gradient-to-br from-indigo-400 to-purple-600 text-white before:absolute before:inset-0 before:rounded-[1rem] before:bg-indigo-500 before:animate-ping before:opacity-30';
                            cdIcon.className = 'ph-fill ph-moon-stars text-xl group-hover:animate-pulse transition-transform';
                            cdLabel.innerText = state.lang === 'bn' ? 'সূর্যাস্ত হতে বাকি' : 'TIME UNTIL SUNSET';
                            if(cdPulseColor) cdPulseColor.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75';
                            if(cdPulseCore) cdPulseCore.className = 'relative inline-flex rounded-full h-2 w-2 bg-indigo-500';
                        } else {
                            cdContainer.style.borderColor = 'rgba(249, 115, 22, 0.2)'; // Orange hue for approaching day
                            cdBgGlow.className = 'absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-orange-500 opacity-[0.05] z-0 pointer-events-none';
                            cdIconBg.className = 'relative flex items-center justify-center h-10 w-10 rounded-[1rem] shadow-md flex-shrink-0 z-10 bg-gradient-to-br from-orange-400 to-red-500 text-white before:absolute before:inset-0 before:rounded-[1rem] before:bg-orange-500 before:animate-ping before:opacity-30';
                            cdIcon.className = 'ph-fill ph-sun-horizon text-xl group-hover:-translate-y-0.5 transition-transform';
                            cdLabel.innerText = state.lang === 'bn' ? 'সূর্যোদয় হতে বাকি' : 'TIME UNTIL SUNRISE';
                            if(cdPulseColor) cdPulseColor.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75';
                            if(cdPulseCore) cdPulseCore.className = 'relative inline-flex rounded-full h-2 w-2 bg-orange-500';
                        }

                        const diff = targetTime - now;

                        // Render Blocks
                        const pad = (num) => num.toString().padStart(2, '0');
                        const toBn = (n) => pad(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);

                        let hStr = '00', mStr = '00', sStr = '00';

                        if (diff > 0) {
                            const h = Math.floor(diff / 3600000);
                            const m = Math.floor((diff % 3600000) / 60000);
                            const s = Math.floor((diff % 60000) / 1000);
                            hStr = state.lang === 'bn' ? toBn(h) : pad(h);
                            mStr = state.lang === 'bn' ? toBn(m) : pad(m);
                            sStr = state.lang === 'bn' ? toBn(s) : pad(s);
                        } else if (state.lang === 'bn') {
                            hStr = '০০'; mStr = '০০'; sStr = '০০';
                        }

                        const uH = state.lang === 'bn' ? 'ঘ' : 'h';
                        const uM = state.lang === 'bn' ? 'মি' : 'm';
                        const uS = state.lang === 'bn' ? 'সে' : 's';

                        const blockClass = "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md px-1.5 py-0.5 shadow-sm text-sm sm:text-base tabular-nums flex items-baseline gap-0.5";
                        const unitClass = "text-[9px] text-gray-500 dark:text-gray-400 uppercase font-bold";
                        const colonClass = "text-gray-300 dark:text-gray-600 font-bold mx-0.5 animate-pulse";

                        cdTimerBlocks.innerHTML = `
                            <div class="${blockClass}"><span>${hStr}</span><span class="${unitClass}">${uH}</span></div>
                            <span class="${colonClass}">:</span>
                            <div class="${blockClass}"><span>${mStr}</span><span class="${unitClass}">${uM}</span></div>
                            <span class="${colonClass}">:</span>
                            <div class="${blockClass} text-${isSunsetTarget?'indigo':'orange'}-600 dark:text-${isSunsetTarget?'indigo':'orange'}-400"><span>${sStr}</span><span class="${unitClass}">${uS}</span></div>
                        `;
                    };

                    updateTimer();
                    state.sunCountdownInterval = setInterval(updateTimer, 1000);
                } else {
                    cdContainer.classList.add('hidden');
                }
            }
        }

        let uv = daily.uv_index_max?.[0]; 
        const uvL = document.getElementById('uv-level');
        const uvA = document.getElementById('uv-advice');
        const isNight = current.is_day === 0;

        if (isNight) {
            if (document.getElementById('uv-val')) document.getElementById('uv-val').innerText = "0.0";
            if (uvL) { uvL.innerText = state.lang === 'bn' ? "রাত" : "NIGHT"; uvL.className = `text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-widest shadow-inner border border-indigo-900/50 bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300`; }
            if (uvA) uvA.innerHTML = state.lang === 'bn' ? '<i class="ph-fill ph-moon-stars mr-1"></i> রাতে ইউভি রশ্মি থাকে না। কোনো সুরক্ষার প্রয়োজন নেই।' : '<i class="ph-fill ph-moon-stars mr-1"></i> No UV radiation at night. Sun protection is not required.';
        } else if (uv === undefined || uv === null) {
            if (document.getElementById('uv-val')) document.getElementById('uv-val').innerText = "--";
            if (uvL) { uvL.innerText = "N/A"; uvL.className = `text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-widest shadow-inner border border-black/5 dark:border-white/5 bg-gray-200 text-gray-500`; }
            if (uvA) uvA.innerText = t.uvAdvice.na;
        } else {
            if (document.getElementById('uv-val')) document.getElementById('uv-val').innerText = uv.toFixed(1);
            const uvInfo = getUVInstruction(uv, state.lang);
            if (uvL) { uvL.innerText = uvInfo.status.toUpperCase(); uvL.className = `text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-widest shadow-inner border border-black/5 dark:border-white/5 ${uvInfo.bg}`; }
            if (uvA) uvA.innerText = uvInfo.instruction;
        }

        const totalRain = daily.precipitation_sum?.[0] ?? 0;
        if (document.getElementById('today-rain-val')) document.getElementById('today-rain-val').innerText = totalRain.toFixed(1);

        // ADD RAINFALL PROBABILITY LOGIC HERE
        let maxProb = 0;
        if (state.data.hourly && state.data.hourly.precipitation_probability) {
            let startIndex = 0;
            if (state.selectedDate === getTodayString()) {
                const now = new Date();
                const pad = n => n.toString().padStart(2, '0');
                const currentHourLocal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
                startIndex = Math.max(0, state.data.hourly.time.findIndex(x => x === currentHourLocal));
            } else {
                startIndex = Math.max(0, state.data.hourly.time.findIndex(x => x.startsWith(state.selectedDate)));
            }
            const probs = state.data.hourly.precipitation_probability.slice(startIndex, startIndex + 24);
            if(probs.length) maxProb = Math.max(...probs);
        }

        const rainInfo = getRainfallInstruction(totalRain, state.lang);
        const rainDescText = document.getElementById('rain-desc-text');

        if (rainDescText) { 
            const toBnNumLocal = (num) => num.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
            const probText = state.lang === 'bn' ? `বৃষ্টির সম্ভাবনা: ${toBnNumLocal(maxProb)}%` : `Rain chance: ${maxProb}%`;
            const statusText = state.lang === 'bn' ? `স্ট্যাটাস: ${rainInfo.status}` : `Status: ${rainInfo.status}`;

            rainDescText.innerHTML = `
                <span class="block text-blue-500 dark:text-blue-400 font-black mb-1">${probText}</span>
                <span class="block text-gray-700 dark:text-gray-300">${statusText}</span>
            `;
            rainDescText.removeAttribute('data-i18n'); // prevent override
        }

        const fStatus = document.getElementById('flood-status');
        const flL = document.getElementById('fl-low'); const flM = document.getElementById('fl-mod'); const flH = document.getElementById('fl-high');
        const fIcon = document.getElementById('flood-icon-container'); const fIconEl = document.getElementById('flood-icon');
        if (flL && flM && flH) { flL.style.opacity="0.3"; flM.style.opacity="0.3"; flH.style.opacity="0.3"; }

        if (fStatus && fIcon) {
            let rbLight = document.getElementById('rain-bar-light'); let rbMod = document.getElementById('rain-bar-mod'); let rbHeavy = document.getElementById('rain-bar-heavy');
            if(totalRain > 50) {
                fStatus.innerText = t.danger; fStatus.className = "text-2xl font-black uppercase text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-rose-600 tracking-tight";
                if (flL && flM && flH) { flL.style.opacity="1"; flM.style.opacity="1"; flH.style.opacity="1"; }
                fIcon.className = "p-4 rounded-2xl bg-gradient-to-br from-red-100 to-rose-200 dark:from-red-900/40 dark:to-rose-900/40 shadow-inner border border-red-200 dark:border-red-800/50 transition-colors"; if(fIconEl) fIconEl.className = 'ph-fill ph-waves text-4xl text-red-500';
                if(rbLight) rbLight.style.width="33%"; if(rbMod) rbMod.style.width="33%"; if(rbHeavy) rbHeavy.style.width="34%";
            } else if(totalRain > 20) {
                fStatus.innerText = t.warning; fStatus.className = "text-2xl font-black uppercase text-transparent bg-clip-text bg-gradient-to-r from-yellow-500 to-orange-500 tracking-tight";
                if (flL && flM) { flL.style.opacity="1"; flM.style.opacity="1"; }
                fIcon.className = "p-4 rounded-2xl bg-gradient-to-br from-yellow-100 to-orange-200 dark:from-yellow-900/40 dark:to-orange-900/40 shadow-inner border border-yellow-200 dark:border-yellow-800/50 transition-colors"; if(fIconEl) fIconEl.className = 'ph-fill ph-drop text-4xl text-yellow-600';
                if(rbLight) rbLight.style.width="50%"; if(rbMod) rbMod.style.width="50%"; if(rbHeavy) rbHeavy.style.width="0%";
            } else {
                fStatus.innerText = t.safe; fStatus.className = "text-2xl font-black uppercase text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-500 tracking-tight";
                if (flL) flL.style.opacity="1";
                fIcon.className = "p-4 rounded-2xl bg-gradient-to-br from-green-100 to-emerald-200 dark:from-green-900/40 dark:to-emerald-900/40 shadow-inner border border-green-200 dark:border-green-800/50 transition-colors"; if(fIconEl) fIconEl.className = 'ph-fill ph-shield-check text-4xl text-green-500';
                let rWidth = totalRain > 0 ? Math.max(10, (totalRain/20)*100) : 0;
                if(rbLight) rbLight.style.width=`${rWidth}%`; if(rbMod) rbMod.style.width="0%"; if(rbHeavy) rbHeavy.style.width="0%";
            }
        }
    }

    if (document.getElementById('gauge-wind-val')) { 
        const wd = current.wind_direction_10m ?? 0;
        document.getElementById('gauge-wind-val').innerHTML = `${(current.wind_speed_10m??0).toFixed(1)} <i class="ph-bold ph-arrow-up inline-block text-[1rem] text-indigo-500 dark:text-indigo-300 ml-0.5 transition-transform duration-1000" style="transform: rotate(${wd}deg)" title="${wd}°" aria-hidden="true"></i>`; 
    }
    if (document.getElementById('gauge-humidity-val')) { document.getElementById('gauge-humidity-val').innerText = `${current.relative_humidity_2m ?? 0}%`; }
    if (document.getElementById('cloud-cover-val')) { document.getElementById('cloud-cover-val').innerText = `${current.cloud_cover ?? 0}`; }

    updateWeatherNews(); // Generate the news report
}

function updateWeatherNews() {
    if (!state.data || !state.data.current) return;
    const current = state.data.current;
    const daily = state.data.daily;

    let dateStr = "";
    let timeStr = "";
    let rawTimeStr = "";

    if (state.viewingHourIndex !== undefined) {
        const viewingDate = new Date(state.data.hourly.time[state.viewingHourIndex]);
        dateStr = viewingDate.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
        timeStr = viewingDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit' });
        rawTimeStr = timeStr;
    } else {
        const selectedD = new Date(state.selectedDate);
        dateStr = selectedD.toLocaleDateString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
        timeStr = state.selectedDate === getTodayString() ? (state.lang === 'bn' ? "বর্তমান সময়" : "Current Time") : (state.lang === 'bn' ? "সারাদিন" : "All day");
        rawTimeStr = new Date().toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit' });
    }

    const meta = getWeatherMeta(current.weather_code, current.is_day);
    const temp = state.isFahrenheit ? cToF(current.temperature_2m) : current.temperature_2m;
    const fl = state.isFahrenheit ? cToF(current.apparent_temperature) : current.apparent_temperature;
    const humidity = current.relative_humidity_2m ?? 0;
    const pressure = Math.round(current.surface_pressure ?? 1013);

    let dailyIdx = daily.time.findIndex(x => x === state.selectedDate);
    if (dailyIdx === -1) dailyIdx = 0;

    const tMax = state.isFahrenheit ? cToF(daily.temperature_2m_max[dailyIdx]) : daily.temperature_2m_max[dailyIdx];
    const tMin = state.isFahrenheit ? cToF(daily.temperature_2m_min[dailyIdx]) : daily.temperature_2m_min[dailyIdx];
    const rain = daily.precipitation_sum[dailyIdx] || 0;
    const wind = daily.wind_speed_10m_max[dailyIdx] || 0;
    const uv = daily.uv_index_max ? daily.uv_index_max[dailyIdx] : 0;
    const isNight = current.is_day === 0;

    let srStr = "--:--";
    let ssStr = "--:--";
    let daylightStrBn = "--";
    let daylightStrEn = "--";

    if(daily.sunrise?.[dailyIdx] && daily.sunset?.[dailyIdx]) {
        const srDate = new Date(daily.sunrise[dailyIdx]);
        const ssDate = new Date(daily.sunset[dailyIdx]);
        srStr = srDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
        ssStr = ssDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });

        const diffMs = ssDate - srDate;
        const diffHrs = Math.floor(diffMs / 3600000);
        const diffMins = Math.floor((diffMs % 3600000) / 60000);

        daylightStrBn = `${diffHrs.toLocaleString('bn-BD')} ঘণ্টা ${diffMins.toLocaleString('bn-BD')} মিনিট`;
        daylightStrEn = `${diffHrs}h ${diffMins}m`;
    }

    const loc = state.locationName.split(',')[0]; 
    const fullLoc = state.locationName;
    const condition = meta.label;

    let htmlContent = "";
    let plainText = "";

    const uvInfo = getUVInstruction(uv, state.lang);
    const rainInfo = getRainfallInstruction(rain, state.lang);

    if (state.lang === 'bn') {
        const toBnNum = (num) => num ? num.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : "০";
        const toBnFloat = (num) => num ? num.toFixed(1).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : "০.০";

        let floodTextBn = ""; let floodHtmlBn = "";
        if(rain > 50) { 
            floodTextBn = `সতর্কতা: ভারী বৃষ্টির কারণে আপনার এলাকায় জলমগ্নতা বা বন্যার তীব্র ঝুঁকি রয়েছে। (বৃষ্টিপাতের পরিমাণের উপর ভিত্তি করে এটি একটি প্রাথমিক ধারণা মাত্র)`; 
            floodHtmlBn = `<span class="text-red-600 dark:text-red-400 font-black">সতর্কতা:</span> ভারী বৃষ্টির কারণে জলমগ্নতা বা বন্যার তীব্র ঝুঁকি রয়েছে। <br/><span class="text-[10px] text-gray-500 font-normal italic">*বৃষ্টিপাতের পরিমাণের উপর ভিত্তি করে এটি একটি প্রাথমিক ধারণা মাত্র</span>`; 
        }
        else if(rain > 20) { 
            floodTextBn = `সাবধানে থাকবেন: বৃষ্টির কারণে কিছু নিচু জায়গায় পানি জমতে পারে। (বৃষ্টিপাতের পরিমাণের উপর ভিত্তি করে এটি একটি প্রাথমিক ধারণা মাত্র)`; 
            floodHtmlBn = `<span class="text-yellow-600 dark:text-yellow-400 font-black">সাবধানে থাকবেন:</span> বৃষ্টির কারণে কিছু নিচু জায়গায় পানি জমতে পারে। <br/><span class="text-[10px] text-gray-500 font-normal italic">*বৃষ্টিপাতের পরিমাণের উপর ভিত্তি করে এটি একটি প্রাথমিক ধারণা মাত্র</span>`; 
        }
        else { 
            floodTextBn = `বর্তমানে বন্যার কোনো ঝুঁকি নেই, পরিস্থিতি স্বাভাবিক।`; 
            floodHtmlBn = `বর্তমানে বন্যার <span class="text-green-600 dark:text-green-400 font-black">কোনো ঝুঁকি নেই</span>, পরিস্থিতি স্বাভাবিক।`; 
        }

        plainText = `${fullLoc}-এর আবহাওয়ার আপডেট (${dateStr}, সময়: ${timeStr}):\n\n`;
        plainText += `আজ আপনার এলাকার আকাশ প্রধানত ${condition} থাকবে। এখন তাপমাত্রা ${toBnFloat(temp)}°C হলেও, তা ${toBnFloat(fl)}°C এর মতো মনে হতে পারে। `;
        plainText += `বাতাসে আর্দ্রতা আছে ${toBnNum(humidity)}% এবং বায়ুর চাপ ${toBnNum(pressure)} hPa।\n\n`;
        plainText += `সারাদিনে তাপমাত্রা সর্বোচ্চ ${toBnFloat(tMax)}°C পর্যন্ত উঠতে পারে এবং সর্বনিম্ন ${toBnFloat(tMin)}°C-এ নামতে পারে। `;
        if (rain > 0) plainText += `আজ প্রায় ${toBnFloat(rain)} মিলিমিটার বৃষ্টির সম্ভাবনা আছে (${rainInfo.status})। ${rainInfo.instruction} `;
        else plainText += `আজ বৃষ্টির কোনো সম্ভাবনা নেই, নিশ্চিন্তে ঘুরতে পারেন। `;
        plainText += `বাতাস ঘণ্টায় সর্বোচ্চ ${toBnFloat(wind)} কিলোমিটার বেগে বইতে পারে।\n\n`;
        plainText += `🌅 আজ সূর্যোদয় হয়েছে ${srStr}-এ এবং সূর্যাস্ত হবে ${ssStr}-এ। সারাদিনে আপনি প্রায় ${daylightStrBn} দিনের আলো পাবেন।\n\n`;

        if (isNight) {
            plainText += `🌙 এখন রাত, তাই সূর্যের ক্ষতিকর রশ্মির (ইউভি ইনডেক্স) কোনো প্রভাব নেই।\n\n`;
        } else if(uv > 0) {
            plainText += `☀️ রোদের তীব্রতা (ইউভি ইনডেক্স): সর্বোচ্চ ${toBnFloat(uv)} (${uvInfo.status})। ${uvInfo.instruction}\n\n`;
        }

        plainText += `🌊 বন্যা পরিস্থিতি: ${floodTextBn}`;

        let uvHtml = '';
        if(isNight) {
            uvHtml = `<p class="text-sm text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200 dark:border-white/5"><span class="font-black flex items-center gap-2 mb-1"><i class="ph-fill ph-moon-stars text-indigo-500 text-lg" aria-hidden="true"></i> রাতের সময়:</span> সূর্যের ক্ষতিকর রশ্মির কোনো প্রভাব নেই।</p>`;
        } else if(uv > 0) {
             uvHtml = `<p class="text-sm text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200 dark:border-white/5"><span class="font-black flex items-center gap-2 mb-1"><i class="ph-fill ph-sun text-yellow-500 text-lg" aria-hidden="true"></i> রোদের তীব্রতা (ইউভি ইনডেক্স):</span> সর্বোচ্চ <span class="${uvInfo.color} font-black">${toBnFloat(uv)} (${uvInfo.status})</span>। ${uvInfo.instruction}</p>`;
        }

        htmlContent = `
            <h3 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mb-4 leading-tight tracking-tight">${loc}-এর আবহাওয়ার আপডেট</h3>
            <div class="flex items-center gap-2 mb-5 text-[10px] sm:text-xs font-bold text-blue-600 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-900/30 px-3.5 py-1.5 rounded-full w-fit border border-blue-100 dark:border-blue-800 shadow-sm">
                <i class="ph-fill ph-calendar-blank" aria-hidden="true"></i> ${dateStr} <span class="text-gray-300 dark:text-gray-600 mx-1">|</span> <i class="ph-fill ph-clock" aria-hidden="true"></i> ${timeStr}
            </div>
            <p class="text-sm sm:text-base font-medium text-gray-700 dark:text-gray-300 leading-loose text-justify relative">
                <i class="ph-fill ph-quotes text-3xl sm:text-4xl text-blue-200 dark:text-gray-700/50 absolute -top-2 -left-2 sm:-top-3 sm:-left-3 pointer-events-none" aria-hidden="true"></i>
                <span class="font-black text-gray-900 dark:text-gray-100 uppercase tracking-widest mr-2 ml-6 sm:ml-8 relative z-10">${loc} —</span>
                <span class="relative z-10">আজ আপনার এলাকার আকাশ প্রধানত <span class="font-black ${meta.type==='clear-day'?'text-orange-600 dark:text-orange-400':'text-indigo-600 dark:text-indigo-400'}">${condition}</span> থাকবে। 
                এখন তাপমাত্রা <span class="font-black text-gray-900 dark:text-white">${toBnFloat(temp)}°C</span> হলেও, তা ${toBnFloat(fl)}°C এর মতো মনে হতে পারে। 
                বাতাসে আর্দ্রতা আছে <span class="font-black text-teal-600 dark:text-teal-400">${toBnNum(humidity)}%</span> এবং বায়ুর চাপ <span class="font-black text-purple-600 dark:text-purple-400">${toBnNum(pressure)} hPa</span>।
                <br/><br/>
                সারাদিনে তাপমাত্রা সর্বোচ্চ <span class="text-red-600 dark:text-red-400 font-black">${toBnFloat(tMax)}°C</span> পর্যন্ত উঠতে পারে এবং সর্বনিম্ন <span class="text-blue-600 dark:text-blue-400 font-black">${toBnFloat(tMin)}°C</span>-এ নামতে পারে।  
                ${rain > 0 ? `আজ প্রায় <span class="text-blue-600 dark:text-blue-400 font-black">${toBnFloat(rain)} মিলিমিটার</span> বৃষ্টির সম্ভাবনা আছে (<span class="font-black text-gray-800 dark:text-gray-200">${rainInfo.status}</span>)। ${rainInfo.instruction}` : '<span class="text-green-600 dark:text-green-400 font-black">আজ বৃষ্টির কোনো সম্ভাবনা নেই</span>, নিশ্চিন্তে ঘুরতে পারেন।'} 
                বাতাস ঘণ্টায় সর্বোচ্চ <span class="text-teal-600 dark:text-teal-400 font-black">${toBnFloat(wind)}</span> কিলোমিটার বেগে বইতে পারে।</span>
            </p>

            <div class="mt-5 pt-5 border-t border-gray-200 dark:border-white/10 space-y-3 relative z-10 bg-white/30 dark:bg-black/20 p-4 rounded-2xl shadow-inner">
                <div class="flex flex-col gap-2 mb-2">
                    <p class="text-sm text-gray-700 dark:text-gray-300"><span class="font-black"><i class="ph-fill ph-sun-horizon text-orange-500" aria-hidden="true"></i> সূর্যোদয়:</span> ${srStr}</p>
                    <p class="text-sm text-gray-700 dark:text-gray-300"><span class="font-black"><i class="ph-fill ph-moon-stars text-indigo-500" aria-hidden="true"></i> সূর্যাস্ত:</span> ${ssStr}</p>
                    <p class="text-sm text-gray-700 dark:text-gray-300"><span class="font-black"><i class="ph-fill ph-clock text-blue-500" aria-hidden="true"></i> দিনের আলো:</span> ${daylightStrBn}</p>
                </div>
                ${uvHtml}
                <p class="text-sm text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200 dark:border-white/5"><span class="font-black flex items-center gap-2 mb-1"><i class="ph-fill ph-waves text-cyan-500 text-lg" aria-hidden="true"></i> বন্যা পরিস্থিতি:</span> ${floodHtmlBn}</p>
            </div>
        `;
    } else {

        let floodTextEn = ""; let floodHtmlEn = "";
        if(rain > 50) { 
            floodTextEn = `Alert: Severe risk of flooding or waterlogging due to heavy rain. (Preliminary estimation)`; 
            floodHtmlEn = `<span class="text-red-600 dark:text-red-400 font-black">Alert:</span> Severe risk of flooding or waterlogging. <br/><span class="text-xs text-gray-500 font-normal italic">*Preliminary estimation based on expected rainfall</span>`; 
        }
        else if(rain > 20) { 
            floodTextEn = `Be aware: Potential waterlogging in some areas due to rain. (Preliminary estimation)`; 
            floodHtmlEn = `<span class="text-yellow-600 dark:text-yellow-400 font-black">Be aware:</span> Potential waterlogging in some areas. <br/><span class="text-xs text-gray-500 font-normal italic">*Preliminary estimation based on expected rainfall</span>`; 
        }
        else { 
            floodTextEn = `No risk of flooding today. Everything looks normal.`; 
            floodHtmlEn = `<span class="text-green-600 dark:text-green-400 font-black">No risk of flooding today.</span> Everything looks normal.`; 
        }

        plainText = `Weather Update for ${fullLoc} (${dateStr}, ${timeStr}):\n\n`;
        plainText += `Expect mostly ${condition} skies. Right now, it's ${temp.toFixed(1)}°C, but it feels more like ${fl.toFixed(1)}°C. `;
        plainText += `The humidity is at ${humidity}% with an atmospheric pressure of ${pressure} hPa.\n\n`;
        plainText += `Today's temperature will reach a high of ${tMax.toFixed(1)}°C and a low of ${tMin.toFixed(1)}°C. `;
        if (rain > 0) plainText += `We might see about ${rain.toFixed(1)} mm of rain today (${rainInfo.status}). ${rainInfo.instruction} `;
        else plainText += `No rain is expected today, so leave your umbrella at home. `;
        plainText += `Winds could reach speeds up to ${wind.toFixed(1)} km/h.\n\n`;
        plainText += `🌅 Sunrise: ${srStr} | 🌇 Sunset: ${ssStr} (Total Daylight: ${daylightStrEn})\n\n`;

        if (isNight) {
            plainText += `🌙 Night time: No UV exposure.\n\n`;
        } else if(uv > 0) {
             plainText += `☀️ UV Index: Max ${uv.toFixed(1)} (${uvInfo.status}). ${uvInfo.instruction}\n\n`;
        }

        plainText += `🌊 Flood Status: ${floodTextEn}`;

        let uvHtml = '';
        if(isNight) {
            uvHtml = `<p class="text-sm text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200 dark:border-white/5"><span class="font-black flex items-center gap-2 mb-1"><i class="ph-fill ph-moon-stars text-indigo-500 text-lg" aria-hidden="true"></i> Night Time:</span> No UV radiation. Safe to be outside.</p>`;
        } else if(uv > 0) {
             uvHtml = `<p class="text-sm text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200 dark:border-white/5"><span class="font-black flex items-center gap-2 mb-1"><i class="ph-fill ph-sun text-yellow-500 text-lg" aria-hidden="true"></i> UV Index:</span> Max <span class="${uvInfo.color} font-black">${uv.toFixed(1)} (${uvInfo.status})</span>. ${uvInfo.instruction}</p>`;
        }

        htmlContent = `
            <h3 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mb-4 leading-tight tracking-tight">Weather Update for ${loc}</h3>
            <div class="flex items-center gap-2 mb-5 text-[10px] sm:text-xs font-bold text-blue-600 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-900/30 px-3.5 py-1.5 rounded-full w-fit border border-blue-100 dark:border-blue-800 shadow-sm">
                <i class="ph-fill ph-calendar-blank" aria-hidden="true"></i> ${dateStr} <span class="text-gray-300 dark:text-gray-600 mx-1">|</span> <i class="ph-fill ph-clock" aria-hidden="true"></i> ${timeStr}
            </div>
            <p class="text-sm sm:text-base font-medium text-gray-700 dark:text-gray-300 leading-loose text-justify relative">
                <i class="ph-fill ph-quotes text-3xl sm:text-4xl text-blue-200 dark:text-gray-700/50 absolute -top-2 -left-2 sm:-top-3 sm:-left-3 pointer-events-none" aria-hidden="true"></i>
                <span class="font-black text-gray-900 dark:text-gray-100 uppercase tracking-widest mr-2 ml-6 sm:ml-8 relative z-10">${loc.toUpperCase()} —</span>
                <span class="relative z-10">Expect mostly <span class="font-black ${meta.type==='clear-day'?'text-orange-600 dark:text-orange-400':'text-indigo-600 dark:text-indigo-400'}">${condition}</span> skies. 
                Right now, it's <span class="font-black text-gray-900 dark:text-white">${temp.toFixed(1)}°C</span>, but it feels more like ${fl.toFixed(1)}°C. 
                The humidity is at <span class="font-black text-teal-600 dark:text-teal-400">${humidity}%</span> with an atmospheric pressure of <span class="font-black text-purple-600 dark:text-purple-400">${pressure} hPa</span>.
                <br/><br/>
                Today's temperature will reach a high of <span class="text-red-600 dark:text-red-400 font-black">${tMax.toFixed(1)}°C</span> and a low of <span class="text-blue-600 dark:text-blue-400 font-black">${tMin.toFixed(1)}°C</span>. 
                ${rain > 0 ? `We might see about <span class="text-blue-600 dark:text-blue-400 font-black">${rain.toFixed(1)} mm</span> of rain today (<span class="font-black text-gray-800 dark:text-gray-200">${rainInfo.status}</span>). ${rainInfo.instruction}` : '<span class="text-green-600 dark:text-green-400 font-black">No rain is expected today</span>, so leave your umbrella at home.'} 
                Winds could reach speeds up to <span class="text-teal-600 dark:text-teal-400 font-black">${wind.toFixed(1)}</span> km/h.</span>
            </p>

            <div class="mt-5 pt-5 border-t border-gray-200 dark:border-white/10 space-y-3 relative z-10 bg-white/30 dark:bg-black/20 p-4 rounded-2xl shadow-inner">
                <div class="flex flex-col gap-2 mb-2">
                    <p class="text-sm text-gray-700 dark:text-gray-300"><span class="font-black"><i class="ph-fill ph-sun-horizon text-orange-500" aria-hidden="true"></i> Sunrise:</span> ${srStr}</p>
                    <p class="text-sm text-gray-700 dark:text-gray-300"><span class="font-black"><i class="ph-fill ph-moon-stars text-indigo-500" aria-hidden="true"></i> Sunset:</span> ${ssStr}</p>
                    <p class="text-sm text-gray-700 dark:text-gray-300"><span class="font-black"><i class="ph-fill ph-clock text-blue-500" aria-hidden="true"></i> Daylight:</span> ${daylightStrEn}</p>
                </div>
                ${uvHtml}
                <p class="text-sm text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200 dark:border-white/5"><span class="font-black flex items-center gap-2 mb-1"><i class="ph-fill ph-waves text-cyan-500 text-lg" aria-hidden="true"></i> Flood Status:</span> ${floodHtmlEn}</p>
            </div>
        `;
    }

    const newsEl = document.getElementById('weather-news-content');
    if(newsEl) {
        newsEl.innerHTML = htmlContent;
        newsEl.setAttribute('data-raw-text', plainText);
    }

    const timeTag = document.getElementById('news-time-tag');
    if(timeTag) timeTag.innerText = rawTimeStr;
}

function renderHourlyTimeline() {
    const h = state.data.hourly; const daily = state.data.daily; const container = document.getElementById('hourly-timeline');
    if (!container || !h || !h.time) return;
    container.innerHTML = '';

    let startIndex = 0;
    if (state.selectedDate === getTodayString()) {
        const now = new Date();
        const pad = n => n.toString().padStart(2, '0');
        const currentHourISO = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
        startIndex = Math.max(0, h.time.findIndex(x => x === currentHourISO));
    } else {
        startIndex = Math.max(0, h.time.findIndex(x => x.startsWith(state.selectedDate)));
    }

    let timelineItems = [];
    for(let i = startIndex; i < startIndex + 24; i++) {
        if(!h.time[i]) break;
        timelineItems.push({ type: 'hour', date: new Date(h.time[i]), index: i });
    }

    if(daily && daily.sunrise && daily.sunset) {
        const minD = timelineItems[0].date; const maxD = timelineItems[timelineItems.length-1].date;
        for(let d=0; d<2; d++) {
            if(daily.sunrise[d]) { let sr = new Date(daily.sunrise[d]); if(sr >= minD && sr <= maxD) timelineItems.push({ type: 'sun', isRise: true, date: sr }); }
            if(daily.sunset[d]) { let ss = new Date(daily.sunset[d]); if(ss >= minD && ss <= maxD) timelineItems.push({ type: 'sun', isRise: false, date: ss }); }
        }
    }

    timelineItems.sort((a,b) => a.date - b.date);

    timelineItems.forEach((item, arrIdx) => {
        if(item.type === 'hour') {
            let i = item.index;
            const dDate = new Date(h.time[i]);
            const timeStr = dDate.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric' });
            const isNight = h.time[i].includes("T18") || h.time[i].includes("T19") || h.time[i].includes("T2") || h.time[i].includes("T0");
            const meta = getWeatherMeta(h.weather_code[i] ?? 0, isNight ? 0 : 1);
            let tVal = state.isFahrenheit ? cToF(h.temperature_2m[i]??0) : (h.temperature_2m[i]??0);
            let rainProb = h.precipitation_probability ? h.precipitation_probability[i] : 0;

            const isSelected = state.viewingHourIndex !== undefined ? (i === state.viewingHourIndex) : (i === startIndex);
            const isNowText = (state.selectedDate === getTodayString() && i === startIndex);

            const bgClass = isSelected ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-lg shadow-purple-500/30 ring-2 ring-white/30 dark:ring-indigo-400/30 scale-[1.05] z-10 my-1 mx-0.5 cursor-pointer' : 'bg-white/60 dark:bg-black/30 text-gray-800 dark:text-white border border-white/60 dark:border-white/10 shadow-sm hover:bg-white dark:hover:bg-white/10 hover:scale-[1.02] mt-1 cursor-pointer';
            const rainColor = isSelected ? 'text-indigo-100 bg-black/20' : 'text-blue-600 dark:text-blue-400 bg-black/5 dark:bg-white/10';
            const iconColor = isSelected ? 'text-white drop-shadow-sm' : `text-[${meta.color}] drop-shadow-sm`;

            const html = `
                <div onclick="selectHour(${i})" class="flex-shrink-0 w-[6.5rem] py-5 px-3 rounded-[1.8rem] flex flex-col items-center justify-center gap-2.5 transition-all duration-300 ${bgClass} select-none backdrop-blur-md">
                    <span class="text-xs font-black ${isSelected?'':'opacity-70'} uppercase tracking-widest">${isNowText ? (state.lang==='bn'?'এখন':'Now') : timeStr}</span>
                    <i class="${meta.icon} text-[2.5rem] my-1 ${iconColor}" style="${isSelected ? '' : `color: ${meta.color}`}"></i>
                    <span class="text-xl font-black">${tVal.toFixed(0)}°</span>
                    <div class="flex items-center gap-1.5 text-[10px] font-bold ${rainColor} px-2.5 py-1 rounded-full shadow-inner"><i class="ph-fill ph-drop text-xs"></i> ${rainProb}%</div>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', html);
        } else {
            const timeStr = item.date.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' });
            const label = item.isRise ? (state.lang==='bn'?'সূর্যোদয়':'Sunrise') : (state.lang==='bn'?'সূর্যাস্ত':'Sunset');
            const icon = item.isRise ? 'ph-fill ph-sun-horizon text-orange-500' : 'ph-fill ph-moon-stars text-indigo-400';
            const bgCol = item.isRise ? 'bg-gradient-to-b from-orange-50/90 to-white/70 dark:from-orange-900/30 dark:to-black/30 border-orange-200 dark:border-orange-800/50 shadow-sm' : 'bg-gradient-to-b from-indigo-50/90 to-white/70 dark:from-indigo-900/30 dark:to-black/30 border-indigo-200 dark:border-indigo-800/50 shadow-sm';
            const labelIcon = item.isRise ? 'ph-bold ph-sun-horizon' : 'ph-bold ph-moon-stars';

            const html = `
                <div class="flex-shrink-0 w-[6.5rem] py-5 px-3 rounded-[1.8rem] flex flex-col items-center justify-center gap-2 transition-all ${bgCol} border shadow-sm select-none backdrop-blur-md mt-1 hover:scale-[1.02]">
                    <span class="text-[10px] font-black text-gray-600 dark:text-gray-400 uppercase tracking-widest flex items-center gap-1"><i class="${labelIcon}"></i> ${label}</span>
                    <i class="${icon} text-[2.5rem] my-2 drop-shadow-md"></i>
                    <span class="text-sm font-black text-gray-900 dark:text-gray-100">${timeStr}</span>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', html);
        }
    });
}

function selectHour(idx) {
    if (window.isDraggingCarousel) return;

    const h = state.data.hourly;
    if(!h || !h.time[idx]) return;

    let startIndex = 0;
    if (state.selectedDate === getTodayString()) {
        const now = new Date();
        const pad = n => n.toString().padStart(2, '0');
        const currentHourISO = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
        startIndex = Math.max(0, h.time.findIndex(x => x === currentHourISO));
    } else {
        startIndex = Math.max(0, h.time.findIndex(x => x.startsWith(state.selectedDate)));
    }

    const isNowCard = (state.selectedDate === getTodayString() && idx === startIndex);

    // Store original live current data before changing it
    if (!state.originalCurrent) {
        state.originalCurrent = JSON.parse(JSON.stringify(state.data.current));
    }

    if (isNowCard) {
        // Restore live real-time data
        state.data.current = JSON.parse(JSON.stringify(state.originalCurrent));
        state.viewingHourIndex = undefined;
    } else {
        const hour = new Date(h.time[idx]).getHours();
        const isDay = (hour >= 6 && hour < 18) ? 1 : 0;

        // Update current viewing data
        state.data.current = {
            time: h.time[idx],
            temperature_2m: h.temperature_2m[idx] ?? 0,
            apparent_temperature: h.apparent_temperature[idx] ?? 0,
            is_day: isDay,
            precipitation: h.precipitation[idx] ?? 0,
            weather_code: h.weather_code[idx] ?? 0,
            wind_speed_10m: h.wind_speed_10m[idx] ?? 0,
            wind_direction_10m: h.wind_direction_10m[idx] ?? 0,
            relative_humidity_2m: h.relative_humidity_2m[idx] ?? 0,
            surface_pressure: h.surface_pressure[idx] ?? 0,
            cloud_cover: h.cloud_cover[idx] ?? 0
        };
        state.viewingHourIndex = idx;
    }

    state.tempAnimateDone = false; 

    updateDashboardUI();

    const container = document.getElementById('hourly-timeline');
    const scrollPos = container ? container.scrollLeft : 0;
    renderHourlyTimeline();
    if(document.getElementById('hourly-timeline')) {
        document.getElementById('hourly-timeline').scrollLeft = scrollPos;
    }
}

function renderWeeklyForecast() {
    const daily = state.data.daily; const container = document.getElementById('weekly-forecast-container');
    if (!daily || !daily.time || !container) return;
    const t = translations[state.lang]; container.innerHTML = '';

    const todayStr = getTodayString();

    for (let i = 0; i < daily.time.length; i++) {
        const dateStr = daily.time[i];
        const dateObj = new Date(dateStr + 'T00:00:00');
        const isActualToday = dateStr === todayStr;
        const isSelected = dateStr === state.selectedDate;
        const dayName = isActualToday ? t.today : t.days[dateObj.getDay()];
        const meta = getWeatherMeta(daily.weather_code?.[i] ?? 0, 1); 
        let maxT = state.isFahrenheit ? cToF(daily.temperature_2m_max?.[i]??0) : (daily.temperature_2m_max?.[i]??0);
        let minT = state.isFahrenheit ? cToF(daily.temperature_2m_min?.[i]??0) : (daily.temperature_2m_min?.[i]??0);

        const baseClass = isSelected ? 'ring-2 ring-indigo-400 shadow-lg shadow-indigo-500/20 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-900/30 dark:to-black/50 scale-[1.03] z-10' : 'bg-white/60 dark:bg-black/30 border border-white/70 dark:border-white/10 hover:bg-white dark:hover:bg-white/20 hover:scale-[1.02] shadow-sm cursor-pointer';

        const cardHTML = `
            <div onclick="selectDay('${dateStr}')" class="flex-shrink-0 w-32 sm:w-36 border rounded-3xl p-5 flex flex-col items-center justify-between gap-4 transition-all duration-300 select-none backdrop-blur-md my-1 ${baseClass}">
                <span class="text-sm font-black ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-600 dark:text-gray-400'} uppercase tracking-widest">${dayName}</span>
                <i class="${meta.icon} text-5xl drop-shadow-md" style="color: ${meta.color}"></i>
                <div class="flex flex-col items-center leading-tight w-full bg-gray-100/80 dark:bg-black/40 py-2.5 rounded-2xl shadow-inner border border-white/40 dark:border-white/5 mt-1">
                    <span class="font-black text-gray-900 dark:text-white text-xl">${maxT.toFixed(0)}°</span>
                    <span class="text-gray-500 dark:text-gray-400 font-bold text-xs mt-0.5">${minT.toFixed(0)}°</span>
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', cardHTML);
    }
}

function selectDay(dateStr) {
    if (window.isDraggingCarousel) return;
    if (state.selectedDate === dateStr && state.viewingHourIndex === undefined) return; 

    state.selectedDate = dateStr;
    document.querySelectorAll('.date-input').forEach(input => input.value = state.selectedDate);
    state.viewingHourIndex = undefined;
    state.originalCurrent = null;
    state.tempAnimateDone = false;

    // Re-trigger visual animations
    document.querySelectorAll('.stagger-item').forEach(el => { 
        el.classList.remove('animating-in'); 
        void el.offsetWidth; 
        el.classList.add('animating-in'); 
    });

    fetchWeather();
}

// --- Premium Background Logic (Optimized for Mobile GPU) ---
function getWeatherMeta(code, isDay) {
    const w = translations[state.lang].weather; let meta = { label: w.unknown, icon: 'ph-fill ph-cloud', color: '#9ca3af', type: 'cloudy' };
    if (code === 0) meta = { label: w.clear, icon: isDay ? 'ph-fill ph-sun' : 'ph-fill ph-moon', color: isDay ? '#f59e0b' : '#94a3b8', type: isDay ? 'clear-day' : 'clear-night' };
    else if ([1, 2, 3].includes(code)) meta = { label: w.partlyCloudy, icon: isDay ? 'ph-fill ph-cloud-sun' : 'ph-fill ph-cloud-moon', color: '#64748b', type: 'cloudy' };
    else if ([45, 48].includes(code)) meta = { label: w.foggy, icon: 'ph-fill ph-cloud-fog', color: '#94a3b8', type: 'cloudy' };
    else if ([51, 53, 55, 56, 57].includes(code)) meta = { label: w.drizzle, icon: 'ph-fill ph-cloud-rain', color: '#3b82f6', type: 'rain' };
    else if ([61, 63, 65, 66, 67].includes(code)) meta = { label: w.rain, icon: 'ph-fill ph-cloud-rain', color: '#2563eb', type: 'rain' };
    else if ([71, 73, 75, 77].includes(code)) meta = { label: w.snow, icon: 'ph-fill ph-snowflake', color: '#94a3b8', type: 'snow' };
    else if ([80, 81, 82].includes(code)) meta = { label: w.showers, icon: 'ph-fill ph-cloud-rain', color: '#4f46e5', type: 'rain' };
    else if ([95, 96, 99].includes(code)) meta = { label: w.thunderstorm, icon: 'ph-fill ph-cloud-lightning', color: '#7c3aed', type: 'thunderstorm' };
    return meta;
}

function updateBackgroundFx(code, isDay, temp) {
    const container = document.getElementById('weather-canvas-container'); 
    if (!container) return;
    container.innerHTML = ''; 
    const meta = getWeatherMeta(code, isDay); const isDark = document.documentElement.classList.contains('dark');
    const isMobile = window.innerWidth < 768; 

    if (temp > 35) {
        container.className = isDark ? 'bg-gradient-to-br from-rose-950 via-orange-950 to-red-950 fixed inset-0 z-[-1]' : 'bg-gradient-to-br from-orange-100 via-rose-100 to-red-100 fixed inset-0 z-[-1]'; 
    } else if (temp < 15) {
        container.className = isDark ? 'bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 fixed inset-0 z-[-1]' : 'bg-gradient-to-br from-cyan-50 via-blue-100 to-indigo-100 fixed inset-0 z-[-1]'; 
    } else {
        if (meta.type === 'clear-day') container.className = isDark ? 'bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 fixed inset-0 z-[-1]' : 'bg-gradient-to-br from-blue-50 via-sky-100 to-indigo-50 fixed inset-0 z-[-1]'; 
        else if (meta.type === 'clear-night') container.className = !isDark ? 'bg-gradient-to-br from-blue-50 to-indigo-100 fixed inset-0 z-[-1]' : 'bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 fixed inset-0 z-[-1]'; 
        else if (meta.type === 'rain' || meta.type === 'thunderstorm') container.className = isDark ? 'bg-gradient-to-br from-slate-950 via-gray-900 to-zinc-900 fixed inset-0 z-[-1]' : 'bg-gradient-to-br from-slate-300 via-gray-300 to-slate-400 fixed inset-0 z-[-1]'; 
        else container.className = isDark ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-gray-900 fixed inset-0 z-[-1]' : 'bg-gradient-to-br from-slate-100 via-gray-100 to-slate-200 fixed inset-0 z-[-1]'; 
    }

    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const blobColors = {
        'clear-day': ['#fcd34d', '#7dd3fc', '#93c5fd'],
        'clear-night': ['#4f46e5', '#818cf8', '#1e1b4b'],
        'cloudy': ['#94a3b8', '#cbd5e1', '#64748b'],
        'rain': ['#3b82f6', '#6366f1', '#475569'],
        'thunderstorm': ['#818cf8', '#a855f7', '#334155'],
        'snow': ['#e0f2fe', '#bae6fd', '#f8fafc']
    };
    const currentColors = blobColors[meta.type] || blobColors['cloudy'];
    const blobCount = isMobile ? 2 : 3;

    for(let i=0; i<blobCount; i++) {
        const blob = document.createElement('div');
        blob.className = `bg-mesh-blob animate-blob-spin ${i===1 ? 'animate-float-delayed' : ''} ${i===2 ? 'animate-pulse-glow' : ''}`;
        blob.style.backgroundColor = currentColors[i];
        blob.style.width = `${Math.random() * 50 + 50}vw`;
        blob.style.height = `${Math.random() * 50 + 50}vw`;
        blob.style.top = `${Math.random() * 100 - 30}vh`;
        blob.style.left = `${Math.random() * 100 - 30}vw`;
        blob.style.animationDelay = `-${Math.random() * 15}s`;
        container.appendChild(blob);
    }

    if (meta.type === 'rain' || meta.type === 'thunderstorm') {
        let dropCount = (code === 65 || code >= 80) ? 120 : 60; 
        if (isMobile) dropCount = Math.floor(dropCount / 3); 

        for (let i = 0; i < dropCount; i++) { 
            const drop = document.createElement('div'); 
            drop.className = 'particle drop'; 
            drop.style.left = `${Math.random() * 100}vw`; 
            drop.style.top = `-${Math.random() * 20}vh`; 
            drop.style.height = `${Math.random() * 30 + 15}px`; 
            drop.style.width = `${Math.random() * 2 + 1}px`; 
            drop.style.animationDuration = `${Math.random() * 0.3 + 0.4}s`; 
            drop.style.animationDelay = `${Math.random() * 2}s`; 
            drop.style.opacity = `${Math.random() * 0.5 + 0.3}`; 
            container.appendChild(drop); 
        }
        if(meta.type === 'thunderstorm') { 
            const flash = document.createElement('div'); 
            flash.className = 'lightning-overlay bg-white dark:bg-gray-100 animate-lightning'; 
            container.appendChild(flash); 
        }
    } else if(meta.type === 'cloudy') {
        const cloudCount = isMobile ? 5 : 12;
        for (let i = 0; i < cloudCount; i++) {
            const cloud = document.createElement('div');
            cloud.className = 'cloud-particle';
            cloud.style.top = `${Math.random() * 70}vh`; 
            const size = Math.random() * 150 + 100;
            cloud.style.width = `${size}px`;
            cloud.style.height = `${size * 0.6}px`;
            cloud.style.animationDuration = `${Math.random() * 60 + 40}s`; 
            cloud.style.animationDelay = `-${Math.random() * 60}s`; 
            container.appendChild(cloud);
        }
    } else if(meta.type === 'snow') {
        const snowCount = isMobile ? 20 : 60;
        for (let i = 0; i < snowCount; i++) { const flake = document.createElement('div'); flake.className = 'particle snowflake rounded-full'; flake.style.left = `${Math.random() * 100}vw`; flake.style.top = `-${Math.random() * 20}vh`; const size = Math.random() * 4 + 2; flake.style.height = `${size}px`; flake.style.width = `${size}px`; flake.style.animationDuration = `${Math.random() * 4 + 4}s`; flake.style.animationDelay = `${Math.random() * 5}s`; flake.style.opacity = `${Math.random() * 0.6 + 0.4}`; container.appendChild(flake); }
    } else if (meta.type === 'clear-night' || (isDark && meta.type === 'clear-day')) {
        const starCount = isMobile ? 30 : 80;
        for (let i = 0; i < starCount; i++) { const star = document.createElement('div'); star.className = 'particle star rounded-full'; star.style.left = `${Math.random() * 100}vw`; star.style.top = `${Math.random() * 100}vh`; const size = Math.random() * 2 + 1; star.style.width = `${size}px`; star.style.height = `${size}px`; star.style.animationDuration = `${Math.random() * 3 + 2}s`; star.style.animationDelay = `${Math.random() * 4}s`; container.appendChild(star); }
    }
}

// --- Charts ---
function initOrUpdateCharts() {
    if (typeof Chart === 'undefined') return;
    const hourly = state.data.hourly; if(!hourly || !hourly.time) return; const t = translations[state.lang];
    const currentHourISO = state.data.current.time ? state.data.current.time.substring(0, 13) + ":00" : hourly.time[12];
    let startIndex = Math.max(0, hourly.time.findIndex(x => x.startsWith(currentHourISO)));
    const labels = hourly.time.slice(startIndex, startIndex + 24).map(timeStr => new Date(timeStr).toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric' }));
    const tempsC = hourly.temperature_2m.slice(startIndex, startIndex + 24); const winds = hourly.wind_speed_10m.slice(startIndex, startIndex + 24);
    const temps = state.isFahrenheit ? tempsC.map(cToF) : tempsC;
    const chartFont = state.lang === 'bn' ? '"Hind Siliguri"' : 'Inter'; const isDark = document.documentElement.classList.contains('dark');
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0, 0, 0, 0.05)'; const textColor = isDark ? 'rgba(255,255,255,0.8)' : 'rgba(0, 0, 0, 0.7)';

    // Premium Chart styling
    Chart.defaults.font.family = chartFont;
    const commonOptions = {
        animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : {duration:400}, 
        responsive: true, maintainAspectRatio: false, 
        plugins: { 
            legend: { display: false }, 
            tooltip: { backgroundColor: isDark?'rgba(15,23,42,0.95)':'rgba(255,255,255,0.95)', titleColor: isDark?'#fff':'#000', bodyColor: isDark?'#e2e8f0':'#1e293b', borderColor: isDark?'rgba(255,255,255,0.2)':'rgba(0,0,0,0.1)', borderWidth: 1, padding: 14, cornerRadius: 14, titleFont: { size: 13, weight: 'bold' }, bodyFont: { size: 14, weight: 'bold' }, displayColors: false, shadowOffsetX: 0, shadowOffsetY: 8, shadowBlur: 15, shadowColor: 'rgba(0,0,0,0.2)' } 
        }, 
        scales: { 
            x: { grid: { display: false }, ticks: { color: textColor, maxTicksLimit: 6, font: { weight: '600' } }, border: { display: false } }, 
            y: { grid: { color: gridColor, borderDash: [6, 6] }, ticks: { color: textColor, font: { weight: '600' } }, border: { display: false } } 
        }, 
        interaction: { mode: 'index', intersect: false } 
    };

    const tempCtx = document.getElementById('tempChart');
    if (tempCtx) {
        let tempGradient = tempCtx.getContext('2d').createLinearGradient(0, 0, 0, 300); tempGradient.addColorStop(0, 'rgba(249, 115, 22, 0.5)'); tempGradient.addColorStop(1, 'rgba(249, 115, 22, 0.0)');
        if (charts.temp) charts.temp.destroy(); 
        charts.temp = new Chart(tempCtx, { type: 'line', data: { labels, datasets: [{ label: `${t.chart.temp} (${state.isFahrenheit ? '°F' : '°C'})`, data: temps, borderColor: '#f97316', backgroundColor: tempGradient, borderWidth: 4, tension: 0.4, fill: true, pointBackgroundColor: '#fff', pointBorderColor: '#f97316', pointBorderWidth: 2, pointRadius: 0, pointHoverRadius: 7, pointHitRadius: 12 }] }, options: { ...commonOptions, plugins: { ...commonOptions.plugins, title: { display: true, text: t.chart.temp, color: textColor, font: { size: 15, weight: '800', family: chartFont }, padding: {bottom: 20} } } } }); 
    }

    const windCtx = document.getElementById('windChart');
    if (windCtx) {
        let windGradient = windCtx.getContext('2d').createLinearGradient(0, 0, 0, 300); windGradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)'); windGradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');
        if (charts.wind) charts.wind.destroy(); 
        charts.wind = new Chart(windCtx, { type: 'line', data: { labels, datasets: [{ label: `${t.chart.wind} (km/h)`, data: winds, borderColor: '#6366f1', backgroundColor: windGradient, borderWidth: 4, tension: 0.4, fill: true, pointBackgroundColor: '#fff', pointBorderColor: '#6366f1', pointBorderWidth: 2, pointRadius: 0, pointHoverRadius: 7, pointHitRadius: 12 }] }, options: { ...commonOptions, plugins: { ...commonOptions.plugins, title: { display: true, text: t.chart.wind, color: textColor, font: { size: 15, weight: '800', family: chartFont }, padding: {bottom: 20} } } } }); 
    }
}

// --- Helpers UI ---
function showError(msg) { 
    const banner = document.getElementById('error-banner'); 
    if(banner) { 
        document.getElementById('error-message').innerText = msg; 
        banner.classList.remove('hidden'); 
        banner.classList.add('scale-100'); 
        setTimeout(() => banner.classList.add('hidden'), 5000); 
    } 
}
function hideError() { const banner = document.getElementById('error-banner'); if(banner) banner.classList.add('hidden'); }

function copyWeatherNews(btn) {
    const content = document.getElementById('weather-news-content');
    if(!content) return;

    // Extract plain text for copying, removing extra spaces and newlines
    let rawText = content.getAttribute('data-raw-text');
    if (!rawText) {
        // Fallback if attribute is missing
        rawText = content.innerText.replace(/\n\s*\n/g, '\n\n').trim();
    }

    navigator.clipboard.writeText(rawText).then(() => {
        // Show toast notification at the top
        const toast = document.getElementById('copy-toast');
        if(toast) {
            toast.classList.remove('opacity-0', 'pointer-events-none', '-translate-y-full');
            toast.classList.add('opacity-100', 'translate-y-0');
            setTimeout(() => {
                toast.classList.add('opacity-0', 'pointer-events-none', '-translate-y-full');
                toast.classList.remove('opacity-100', 'translate-y-0');
            }, 2000);
        }

        // Change icon and text on the button
        if(btn) {
            const iconEl = btn.querySelector('i');
            const textEl = btn.querySelector('span');
            if(iconEl && textEl) {
                const originalClass = iconEl.className;
                const originalText = textEl.innerText;

                iconEl.className = 'ph-bold ph-check text-sm sm:text-base text-green-600 dark:text-green-400 transition-colors';
                textEl.innerText = state.lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!';
                textEl.classList.add('text-green-600', 'dark:text-green-400');

                setTimeout(() => {
                    iconEl.className = originalClass;
                    textEl.innerText = originalText;
                    textEl.classList.remove('text-green-600', 'dark:text-green-400');
                }, 2000);
            }
        }
    }).catch(err => {
        console.error('Failed to copy: ', err);
        showError(state.lang==='bn'?"কপি করা যায়নি!":"Failed to copy!");
    });
}
document.addEventListener('keydown', event => {
    if (event.target.matches('[role="button"][tabindex="0"]') &&
        ['Enter',' '].includes(event.key)) {
        event.preventDefault();
        event.target.click();
    }
});

const links = [...document.querySelectorAll('.forecast-nav a')];
function highlightSection() {
    if (!links[0].offsetWidth) return;
    const active = links.filter(link =>
        document.querySelector(link.hash).getBoundingClientRect().top <= 125
    ).pop() || links[0];
    if(active.hasAttribute('aria-current')) return;
    for (const link of links) {
        if (link === active) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
    }
}
let pendingScroll = false;
window.addEventListener('scroll', () => {
    if (pendingScroll) return;
    pendingScroll = true;
    requestAnimationFrame(() => { highlightSection(); pendingScroll = false; });
}, {passive:true});
window.addEventListener('load', highlightSection);

document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const dialogs = [
        ['install-modal',closeInstallModal], ['details-modal',closeDetailsModal],
        ['briefing-modal',closeBriefingModal], ['compare-modal',closeCompareModal]
    ];
    dialogs.find(([id])=> document.getElementById(id)?.classList.contains('flex'))?.[1]();
});

document.getElementById('city-input').addEventListener('input',cancelSearch);
document.body.append(document.getElementById('copy-toast'));
for (const input of document.querySelectorAll('#compare-modal select')) {
    input.addEventListener('change',()=>{
        document.getElementById('cmp-error').textContent = '';
        document.getElementById('cmp-results').classList.add('hidden');
    });
}
for (const dialog of document.querySelectorAll('[role=dialog]')) {
    let opener;
    const heading = dialog.querySelector('h2');
    if (heading) {
        heading.id ||= dialog.id+'-title';
        dialog.setAttribute('aria-labelledby',heading.id);
    } else dialog.setAttribute('aria-label','Weather Live BD');
    let visible = false;
    new MutationObserver(()=>{
        const open = !dialog.classList.contains('hidden');
        if (open === visible) return;
        visible = open;
        if (open) {
            opener = document.activeElement;
            dialog.querySelector('.overflow-y-auto')?.scrollTo(0,0);
            dialog.querySelector('button')?.focus({preventScroll:true});
        } else opener?.focus({preventScroll:true});
    }).observe(dialog,{attributes:true,attributeFilter:['class']});
    dialog.addEventListener('keydown',event=>{
        if (event.key !== 'Tab') return;
        const controls = [...dialog.querySelectorAll('button,select,input,a[href],[tabindex="0"]')].filter(el=>el.offsetWidth && !el.disabled);
        const start = controls[0], end = controls.at(-1);
        if (event.shiftKey ? document.activeElement===start : document.activeElement===end) {
            event.preventDefault();
            (event.shiftKey ? end : start)?.focus();
        }
    });
}
