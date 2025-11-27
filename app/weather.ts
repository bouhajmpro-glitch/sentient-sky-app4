// app/weather.ts

export interface WeatherData {
  temp: number;
  humidity: number;
  windSpeed: number;
  pressure: number;
  description: string;
  isDay: boolean;
  city: string;
}

export interface CityResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
}

// 1. جلب الطقس
export async function getWeather(lat: number, lon: number, cityName: string): Promise<WeatherData> {
  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,is_day,pressure_msl,surface_pressure,wind_speed_10m,weather_code&timezone=auto`
    );

    if (!response.ok) throw new Error('فشل الاتصال');

    const data = await response.json();
    const current = data.current;

    const getWeatherDesc = (code: number) => {
      if (code === 0) return "سماء صافية";
      if (code <= 3) return "غائم جزئياً";
      if (code <= 48) return "ضباب";
      if (code <= 55) return "رذاذ";
      if (code <= 65) return "مطر";
      if (code <= 77) return "ثلوج";
      if (code >= 95) return "عاصفة رعدية";
      return "متقلب";
    };

    return {
      temp: Math.round(current.temperature_2m),
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m,
      pressure: Math.round(current.surface_pressure),
      description: getWeatherDesc(current.weather_code),
      isDay: current.is_day === 1,
      city: cityName
    };
  } catch (error) {
    return {
      temp: 0, humidity: 0, windSpeed: 0, pressure: 0,
      description: "غير متاح", isDay: true, city: "غير معروف"
    };
  }
}

// 2. البحث
export async function searchCities(query: string): Promise<CityResult[]> {
  if (query.length < 2) return [];
  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=5&language=ar&format=json`
    );
    const data = await response.json();
    if (!data.results) return [];
    return data.results.map((city: any) => ({
      id: city.id,
      name: city.name,
      latitude: city.latitude,
      longitude: city.longitude,
      country: city.country || ''
    }));
  } catch (error) {
    return [];
  }
}

// 3. IP
export async function getLocationByIP(): Promise<{ lat: number, lon: number, city: string } | null> {
  try {
    const response = await fetch('https://ipapi.co/json/');
    const data = await response.json();
    if (data.latitude && data.longitude) {
      return {
        lat: data.latitude,
        lon: data.longitude,
        city: data.city || data.region || 'موقعك التقريبي'
      };
    }
    return null;
  } catch (error) {
    return null;
  }
}

// 4. (المحاولة القصوى) تحليل العنوان الخام
export async function getCityNameFromCoords(lat: number, lon: number): Promise<string> {
  let displayName = "";
  let city = "";

  try {
    const nomResp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=ar&zoom=18`,
      { headers: { 'User-Agent': 'WeatherApp/1.0' } }
    );
    const nomData = await nomResp.json();
    
    if (nomData) {
      // نحاول الحصول على المدينة كمرجع
      city = nomData.address?.town || nomData.address?.city || nomData.address?.state || "";

      // نأخذ "اسم العرض" الكامل ونقوم بتقطيعه
      // عادة يكون: "مقهى النور, شارع الحسن الثاني, الحي الإداري, تاونات, المغرب"
      if (nomData.display_name) {
        const parts = nomData.display_name.split(',').map((p: string) => p.trim());
        
        // نأخذ أول جزئين (عادة يكونان أدق شيء: اسم الشارع أو المعلم)
        // بشرط ألا يكونا نفس اسم المدينة
        const part1 = parts[0];
        const part2 = parts[1];

        if (part1 && part1 !== city && isNaN(Number(part1))) {
           displayName = part1;
           // نضيف الجزء الثاني إذا كان مفيداً
           if (part2 && part2 !== city && isNaN(Number(part2))) {
             // displayName += `، ${part2}`; // اختياري: يمكن تفعيله لزيادة التفاصيل
           }
        }
      }
    }
  } catch (e) { console.log("Nominatim failed"); }

  // ب) محاولة Open-Meteo للمدينة إذا فشل Nominatim
  if (!city) {
    try {
      const omResp = await fetch(
        `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&count=1&language=ar&format=json`
      );
      const omData = await omResp.json();
      if (omData.results && omData.results.length > 0) {
        city = omData.results[0].name;
      }
    } catch (e) {}
  }

  // الدمج النهائي
  if (displayName && city) {
      // تجنب التكرار (تاونات، تاونات)
      if (displayName.includes(city)) return city;
      return `${displayName}، ${city}`;
  }
  
  if (displayName) return displayName;
  if (city) return city;

  return "موقعك الحالي";
}
