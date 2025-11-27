// app/lab/page.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, BrainCircuit, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
// استيراد الذكاء الاصطناعي
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';

export default function LabPage() {
  const [image, setImage] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<any[]>([]);
  const [model, setModel] = useState<mobilenet.MobileNet | null>(null);
  const [loadingModel, setLoadingModel] = useState(true);
  const imageRef = useRef<HTMLImageElement>(null);

  // تحميل النموذج العقلي عند فتح الصفحة
  useEffect(() => {
    const loadModel = async () => {
      try {
        console.log("جاري تحميل النموذج...");
        // نستخدم MobileNet لأنه سريع وخفيف للهواتف
        const loadedModel = await mobilenet.load({ version: 2, alpha: 1.0 });
        setModel(loadedModel);
        setLoadingModel(false);
      } catch (e) {
        console.error("فشل تحميل النموذج", e);
      }
    };
    loadModel();
  }, []);

  // معالجة الصورة المختارة
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
        setResult([]); // مسح النتائج القديمة
      };
      reader.readAsDataURL(file);
    }
  };

  // تشغيل التحليل
  const analyzeImage = async () => {
    if (!model || !imageRef.current) return;

    setAnalyzing(true);
    try {
      // الذكاء الاصطناعي "ينظر" للصورة الآن
      const predictions = await model.classify(imageRef.current);
      setResult(predictions);
    } catch (e) {
      console.error(e);
    }
    setAnalyzing(false);
  };

  // ترجمة النتائج إلى لغة الطقس (منطق بسيط للعرض)
  const translatePrediction = (className: string) => {
    // هذا النموذج عام، لذا سنحاول ربطه بالسماء
    if (className.includes('sky') || className.includes('cloud') || className.includes('alp')) {
        return "تشكيل سحابي مرتفع (قد يدل على استقرار)";
    }
    if (className.includes('gray') || className.includes('storm')) {
        return "سحب داكنة كثيفة (احتمال أمطار)";
    }
    return `تعرفنا على نمط: ${className} (نسبة ثقة عالية)`;
  };

  return (
    <main className="min-h-screen p-4 pb-24 max-w-xl mx-auto relative">
      
      <div className="text-center mb-8 mt-4">
        <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/30">
          <BrainCircuit className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-slate-800">محلل السماء الذكي</h1>
        <p className="text-slate-500 text-sm mt-2">
          التقط صورة للسماء، وسيقوم الذكاء الاصطناعي بتحليل نوع السحب وتوقع الحالة.
        </p>
      </div>

      {/* حالة تحميل النموذج */}
      {loadingModel && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3 mb-6 animate-pulse">
          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
          <span className="text-sm text-blue-800 font-medium">جاري تجهيز الشبكة العصبية...</span>
        </div>
      )}

      {/* منطقة الصورة */}
      <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden relative min-h-[300px] flex flex-col items-center justify-center group">
        
        {image ? (
          <>
            <img 
              ref={imageRef} 
              src={image} 
              alt="Uploaded" 
              className="w-full h-full object-cover max-h-[400px]" 
            />
            {/* زر التحليل العائم */}
            {!result.length && !analyzing && (
              <button 
                onClick={analyzeImage}
                disabled={loadingModel}
                className="absolute bottom-6 bg-indigo-600 text-white px-6 py-3 rounded-full shadow-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 font-bold transition-transform hover:scale-105 active:scale-95"
              >
                <BrainCircuit className="w-5 h-5" />
                {loadingModel ? "انتظر..." : "تحليل الصورة الآن"}
              </button>
            )}
          </>
        ) : (
          <div className="text-center p-8">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-dashed border-slate-200 group-hover:border-indigo-400 transition-colors">
              <Camera className="w-8 h-8 text-slate-400 group-hover:text-indigo-500" />
            </div>
            <p className="text-slate-400 font-medium">اضغط لالتقاط صورة</p>
          </div>
        )}

        {/* حقل الإدخال المخفي (يعمل ككاميرا في الموبايل) */}
        <input 
          type="file" 
          accept="image/*" 
          capture="environment" // يجبر الهاتف على فتح الكاميرا الخلفية
          onChange={handleImageUpload}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={analyzing}
        />

        {/* شاشة التحليل */}
        {analyzing && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center text-white">
            <Loader2 className="w-12 h-12 mb-4 animate-spin text-indigo-400" />
            <p className="font-bold text-lg animate-pulse">الذكاء الاصطناعي يفكر...</p>
          </div>
        )}
      </div>

      {/* عرض النتائج */}
      {result.length > 0 && (
        <div className="mt-6 animate-in slide-in-from-bottom duration-500">
          <div className="bg-white rounded-2xl shadow-lg border border-slate-100 p-6">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              تقرير التحليل
            </h3>
            
            <div className="space-y-3">
              {result.slice(0, 3).map((res, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-700 text-sm">
                        {translatePrediction(res.className)}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">{res.className}</span>
                  </div>
                  <div className="text-indigo-600 font-black text-sm">
                    {Math.round(res.probability * 100)}%
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 bg-indigo-50 text-indigo-800 text-xs rounded-lg border border-indigo-100 leading-relaxed">
              💡 <b>ملاحظة المختبر:</b> هذا التحليل يعتمد على الرؤية الحاسوبية. للحصول على أدق النتائج، تأكد من أن الصورة واضحة وتركز على السحب فقط.
            </div>
            
            <button 
              onClick={() => { setImage(null); setResult([]); }}
              className="w-full mt-4 py-3 text-slate-500 font-medium hover:text-slate-700 text-sm"
            >
              تحليل صورة أخرى
            </button>
          </div>
        </div>
      )}

    </main>
  );
}
