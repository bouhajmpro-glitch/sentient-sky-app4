// app/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { CloudSun, Wind, Droplets, Navigation, Search, Loader2, MapPin, BookOpen, Edit2, Check } from 'lucide-react';
import { getWeather, searchCities, getLocationByIP, getCityNameFromCoords, WeatherData, CityResult } from './weather';

// استيراد الخريطة بشكل ديناميكي (مع وقف التنفيذ على الخادم)
const WeatherMap = dynamic(() => import('./Map'), { 
  ssr: false,
  loading: () => <div className="h-[500px] w-full bg-slate-900 animate-pulse rounded-2xl flex items-center justify-center text-slate-500">جاري تحميل الرادار...</div>
});

// محرك القصص
const generateStory = (data: WeatherData): string => {
  const { temp, windSpeed, description, isDay } = data;
  let mood = "";
  let advice = "";

  if (temp > 30) {
    mood = "أجواء حارة تسيطر على المنطقة.";
    advice = "ننصحك بتجنب أشعة الشمس المباشرة.";
  } else if (temp < 10) {
    mood = "برودة ملحوظة في الأجواء.";
    advice = "ارتدِ ملابس دافئة.";
  } else {
    mood = "درجات حرارة معتدلة.";
    advice = "الأجواء مثالية للأنشطة الخارجية.";
  }

  if (description.includes("مطر") || description.includes("رذاذ")) {
    mood = "تتساقط زخات من المطر.";
    advice = "لا تنسَ المظلة.";
  } else if (description.includes("صافية")) {
    mood = isDay ? "السماء صافية والشمس مشرقة." : "ليلة صافية وهادئة.";
    advice = isDay ? "استفد من ضوء النهار." : "وقت ممتاز للراحة.";
  }

  if (windSpeed > 25) advice += " الرياح نشطة قليلاً.";

  return `${mood} ${advice}`;
};

// مكون تعديل الاسم
const EditableLocation = ({ city, onSave }: { city: string, onSave: (newName: string) => void }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(city);

  useEffect(() => { setTempName(city); }, [city]);

  const handleSave = () => {
    setIsEditing(false);
    onSave(tempName);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-2 bg-white/50 rounded-full px-2 py-1 border border-blue-300">
        <input 
          autoFocus
          type="text" 
          value={tempName} 
          onChange={(e) => setTempName(e.target.value)}
          className="bg-transparent outline-none text-blue-800 font-bold text-sm w-32 text-center"
        />
        <button onClick={handleSave} className="p-1 bg-green-500 text-white rounded-full hover:bg-green-600">
          <Check className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="group flex items-center gap-2 px-4 py-1.5 bg-blue-100 text-blue-700 rounded-full text-sm font-bold mb-4 border border-blue-200 shadow-sm cursor-pointer hover:bg-blue-200 transition-colors" onClick={() => setIsEditing(true)}>
      <MapPin className="w-4 h-4" />
      <span>{city}</span>
      <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
    </div>
  );
};

// مكون عرض الطقس الرئيسي
const WeatherHero = ({ data, onCityRename }: { data: WeatherData, onCityRename: (n: string) => void }) => {
  return (
    <div className="glass-card p-8 text-center relative overflow-hidden transition-all duration-500 hover:shadow-2xl">
      <div className="relative z-10 flex flex-col items-center">
        <EditableLocation city={data.city} onSave={onCityRename} />
        <div className="flex items-center justify-center mb-2 animate-float">
          <CloudSun className={`w-32 h-32 ${data.isDay ? 'text-amber-500' : 'text-blue-400'} drop-shadow-lg`} />
        </div>
        <h1 className="text-8xl font-bold text-slate-800 tracking-tighter mb-2">{data.temp}°</h1>
        <p className="text-2xl text-slate-600 font-medium mb-6">{data.description}</p>
        <div className="grid grid-cols-3 gap-8 w-full max-w-md mt-4 border-t border-slate-200/50 pt-6">
          <div className="flex flex-col items-center">
            <Wind className="w-6 h-6 text-blue-500 mb-2" />
            <span className="font-bold text-slate-700">{data.windSpeed} كم/س</span>
          </div>
          <div className="flex flex-col items-center">
            <Droplets className="w-6 h-6 text-cyan-500 mb-2" />
            <span className="font-bold text-slate-700">{data.humidity}%</span>
          </div>
          <div className="flex flex-col items-center">
            <Navigation className="w-6 h-6 text-violet-500 mb-2" />
            <span className="font-bold text-slate-700">{data.pressure}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function Home() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [locationStatus, setLocationStatus] = useState('جاري تحديد موقعك...');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityResult[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [dailyStory, setDailyStory] = useState("");
  const [coords, setCoords] = useState({ lat: 33.5731, lon: -7.5898 });

  // حفظ الموقع
  const saveLastLocation = (lat: number, lon: number, name: string) => {
    localStorage.setItem('lastLat', lat.toString());
    localStorage.setItem('lastLon', lon.toString());
    localStorage.setItem('lastName', name);
  };

  // إعادة تسمية المدينة
  const handleRename = (newName: string) => {
    if (weather) {
      setWeather({ ...weather, city: newName });
      localStorage.setItem('lastName', newName);
    }
  };

  // جلب الطقس وتحديث الحالة
  const fetchWeatherForCity = useCallback(async (lat: number, lon: number, name: string) => {
    setLoading(true);
    setCoords({ lat, lon });
    const data = await getWeather(lat, lon, name);
    setWeather(data);
    setDailyStory(generateStory(data));
    setLoading(false);
    setShowSearch(false);
    setSearchQuery('');
    saveLastLocation(lat, lon, name);
  }, []);

  // تحديد الموقع الذكي (تم استخدام useCallback لمنع التكرار)
  const smartLocate = useCallback(async () => {
    setLoading(true);
    setLocationStatus('نبحث عنك عبر الأقمار الصناعية...');

    const lastLat = localStorage.getItem('lastLat');
    const lastLon = localStorage.getItem('lastLon');
    const lastName = localStorage.getItem('lastName');

    if (lastLat && lastLon && lastName) {
       const lat = parseFloat(lastLat);
       const lon = parseFloat(lastLon);
       setCoords({ lat, lon });
       const data = await getWeather(lat, lon, lastName);
       setWeather(data);
       setDailyStory(generateStory(data));
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          if (lastName && lastLat && Math.abs(position.coords.latitude - parseFloat(lastLat)) < 0.01) {
             fetchWeatherForCity(position.coords.latitude, position.coords.longitude, lastName);
          } else {
             const realCityName = await getCityNameFromCoords(position.coords.latitude, position.coords.longitude);
             fetchWeatherForCity(position.coords.latitude, position.coords.longitude, realCityName);
          }
        },
        async () => {
          const ipLocation = await getLocationByIP();
          if (ipLocation) {
             fetchWeatherForCity(ipLocation.lat, ipLocation.lon, ipLocation.city);
          } else if (!lastLat) {
             fetchWeatherForCity(33.5731, -7.5898, 'الدار البيضاء');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
       const ipLocation = await getLocationByIP();
       if (ipLocation) {
          fetchWeatherForCity(ipLocation.lat, ipLocation.lon, ipLocation.city);
       }
    }
  }, [fetchWeatherForCity]);

  // التشغيل مرة واحدة فقط
  useEffect(() => {
    smartLocate();
  }, [smartLocate]);

  // البحث التلقائي
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.length > 2) {
        const results = await searchCities(searchQuery);
        setSearchResults(results);
      } else {
        setSearchResults([]);
      }
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  if (loading && !weather) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
          <p className="text-slate-600 font-medium animate-pulse">{locationStatus}</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-5xl mx-auto relative" dir="rtl">
      <header className="flex justify-between items-center mb-8 relative z-50">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
            <CloudSun className="text-white w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 hidden md:block">السماء الواعية</h1>
        </div>
        
        <div className="flex gap-3 items-center bg-white p-1.5 rounded-full shadow-sm border border-slate-100">
          <div className="relative">
             <input 
                type="text" 
                placeholder="ابحث عن مدينة..." 
                className={`transition-all duration-300 outline-none text-sm px-4 py-2 bg-transparent ${showSearch ? 'w-48 md:w-64' : 'w-0 overflow-hidden opacity-0'} `}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
             />
             <button 
                onClick={() => setShowSearch(!showSearch)}
                className="p-2 bg-slate-100 rounded-full hover:bg-blue-50 hover:text-blue-600 transition-colors text-slate-600"
             >
               <Search className="w-5 h-5" />
             </button>

             {showSearch && searchResults.length > 0 && (
               <div className="absolute top-12 left-0 w-64 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden py-2">
                 {searchResults.map((city) => (
                   <button 
                    key={city.id}
                    onClick={() => fetchWeatherForCity(city.latitude, city.longitude, city.name)}
                    className="w-full text-right px-4 py-2.5 hover:bg-blue-50 text-slate-700 text-sm transition-colors flex items-center justify-between"
                   >
                     <span>{city.name}</span>
                     <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded">{city.country}</span>
                   </button>
                 ))}
               </div>
             )}
          </div>
          <button onClick={smartLocate} className="p-2 bg-blue-600 text-white rounded-full shadow-md hover:bg-blue-700 transition-colors" title="تحديث موقعي">
            <Navigation className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {weather && <WeatherHero data={weather} onCityRename={handleRename} />}
          
          {/* الخريطة */}
          <div className="mt-6">
            <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-600" /> 
              خريطة الرصد المباشر
            </h2>
            <WeatherMap lat={coords.lat} lon={coords.lon} city={weather?.city || ''} />
          </div>
        </div>

        <div className="space-y-6">
           <div className="glass-card p-6 border-l-4 border-l-indigo-500 transition-all hover:scale-[1.02]">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              <h3 className="text-lg font-bold text-slate-800">خلاصة اليوم</h3>
            </div>
            <p className="text-slate-700 leading-relaxed text-base font-medium">
              {dailyStory}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
