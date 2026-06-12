import React, { useState } from 'react';
import { Camera, Sparkles, Plus, CheckCircle, ShieldAlert, ArrowRight, ArrowLeft, Send, Check, MapPin, GraduationCap } from 'lucide-react';
import { Product, User } from '../types';

interface UploadStepFormProps {
  activeUser: User;
  onPublishSuccess: () => void;
  onNavigateHome: () => void;
}

export const UploadStepForm: React.FC<UploadStepFormProps> = ({
  activeUser,
  onPublishSuccess,
  onNavigateHome,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiMessageIndex, setAiMessageIndex] = useState(0);

  // Form Fields State
  const [image, setImage] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState<number | ''>('');
  const [category, setCategory] = useState('電子產品');
  const [condition, setCondition] = useState<'全新' | '九成新' | '八成新以下'>('九成新');
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [meetupLocation, setMeetupLocation] = useState('中央大學後門');
  const [isGraduationSale, setIsGraduationSale] = useState(false);
  const [urgent, setUrgent] = useState(false);

  // Pre-configured Quick testing template items
  const demoItems = [
    {
      id: 'airpods',
      name: 'AirPods Pro 2',
      image: 'https://images.unsplash.com/photo-1588449668338-d1517689ee66?w=400',
      label: '藍牙降噪耳機',
    },
    {
      id: 'macbook',
      name: 'MacBook Air M1',
      image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400',
      label: '蘋果輕薄筆電',
    },
    {
      id: 'giant_bike',
      name: 'Giant 捷安特通勤車',
      image: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=400',
      label: '上下課代步神器',
    },
  ];

  // AI status dialog rolling lines
  const aiLoadingMessages = [
    '🔍 正在由多模態模型辨識您的商品圖片結構...',
    '⚖️ 正在分析各大校園二手社團/Facebook 歷史面交成交中位數定價...',
    '✍️ 正在自動撰寫富含細節的高吸引力台灣繁體中文文案...',
    '🏫 正在為您智慧匹配中央大學最熱門的高信譽面交地點...',
  ];

  const handleSelectDemoItem = (itemType: string, imageUrl: string) => {
    setImage(imageUrl);
    triggerAiAnalysis(itemType, '');
  };

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const max_size = 600; // downscale limit
          let width = img.width;
          let height = img.height;
          
          if (width > height) {
            if (width > max_size) {
              height = Math.round((height * max_size) / width);
              width = max_size;
            }
          } else {
            if (height > max_size) {
              width = Math.round((width * max_size) / height);
              height = max_size;
            }
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.75);
            setImage(compressedBase64);
            triggerAiAnalysis('custom', compressedBase64);
          } else {
            const base64String = reader.result as string;
            setImage(base64String);
            triggerAiAnalysis('custom', base64String);
          }
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerAiAnalysis = async (sampleType: string, base64: string) => {
    setIsAiLoading(true);
    setAiMessageIndex(0);

    const msgInterval = setInterval(() => {
      setAiMessageIndex((prev) => (prev + 1) % aiLoadingMessages.length);
    }, 1200);

    try {
      const res = await fetch('/api/gemini/analyze-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sampleType,
          imageBase64: base64 || undefined,
          textHint: title,
        }),
      });

      const data = await res.json();
      clearInterval(msgInterval);

      if (data) {
        setTitle(data.title || '');
        setCategory(data.category || '電子產品');
        setCondition(data.condition || '九成新');
        setPrice(data.price || '');
        setDescription(data.description || '');
        setMeetupLocation(data.meetup_location || '中央大學後門');
      }
    } catch (e) {
      console.error(e);
      clearInterval(msgInterval);
    } finally {
      setIsAiLoading(false);
      setStep(2); // Automatically advance after AI generating success
    }
  };

  // Submit complete forms
  const handleSubmitPublish = async () => {
    if (!title || price === '' || !category) {
      alert('請務必填寫商品名稱與售價資訊！');
      return;
    }

    try {
      const payload = {
        title,
        description,
        price,
        category,
        meetup_location: meetupLocation,
        image: image || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=400',
        is_negotiable: isNegotiable,
        condition,
        is_graduation_sale: isGraduationSale,
        urgent,
      };

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        setStep(4);
      } else {
        alert(data.error || '刊登商品失敗');
      }
    } catch (e) {
      console.error(e);
      alert('網路出錯，請稍後再試！');
    }
  };

  const categoriesList = ['教科書', '電子產品', '生活用品', '家具', '交通工具', '美妝穿搭', '其他'];
  const campusLocationsList = ['宵夜街', '女十四宿舍', '管院', '文學院', '中央大學後門', '7-11 賣貨便 (寄送)', '面交與寄送皆可'];

  return (
    <div id="upload-form-container" className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-lg p-6">
      
      {/* 1. Header Step Progress Tracker */}
      <div className="mb-8 border-b border-slate-50 pb-5">
        <div className="flex justify-between items-center max-w-md mx-auto relative">
          <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-100 -translate-y-1/2 z-0" />
          
          {[1, 2, 3, 4].map((s) => (
            <div key={s} className="relative z-10 flex flex-col items-center gap-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-sm transition-all duration-300 ${
                step === s
                  ? 'bg-emerald-600 text-white ring-4 ring-emerald-50'
                  : step > s
                    ? 'bg-emerald-100 text-emerald-600'
                    : 'bg-white text-slate-400 border border-slate-200'
              }`}>
                {step > s ? <Check className="w-4 h-4" /> : s}
              </div>
              <span className={`text-[10px] font-medium transition-colors ${step === s ? 'text-emerald-700 font-bold' : 'text-slate-400'}`}>
                {s === 1 ? '上傳相片' : s === 2 ? '商品資料' : s === 3 ? '面交地點' : '成功刊登'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Loading block animation for AI */}
      {isAiLoading && (
        <div className="p-12 text-center flex flex-col items-center justify-center space-y-4 min-h-[40vh] animate-fade-in bg-slate-50 rounded-2xl">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-emerald-100 border-t-emerald-600 animate-spin" />
            <Sparkles className="w-6 h-6 text-amber-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-800 text-sm">AI 智慧辨識估價與文案撰寫中...</h3>
            <p className="text-slate-500 text-xs px-6 leading-relaxed max-w-sm">
              {aiLoadingMessages[aiMessageIndex]}
            </p>
          </div>
          <p className="text-[10px] text-slate-400">Gemini model: gemini-3.5-flash</p>
        </div>
      )}

      {/* STEP 1: Upload phase with Demo shortcuts */}
      {!isAiLoading && step === 1 && (
        <div className="space-y-6 animate-fade-in">
          <div className="text-center max-w-md mx-auto">
            <h2 className="text-base font-bold text-slate-800">第一步：上傳二手商品照片</h2>
            <p className="text-slate-400 text-xs mt-1">
              系統將使用 Gemini AI 智慧讀圖、辨識類別、建議最適定價與撰寫好讀文案
            </p>
          </div>

          {/* Core Upload drag-n-drop simulated box */}
          <div className="border-2 border-dashed border-slate-200 hover:border-emerald-500/50 rounded-2xl p-8 text-center bg-slate-50/50 hover:bg-emerald-50/5 transition-all duration-300 relative group flex flex-col items-center justify-center gap-3">
            <input
              id="file-input-uploader"
              type="file"
              accept="image/*"
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
              onChange={handleCustomImageUpload}
              title="Drag or click here"
            />
            
            <div className="p-4 bg-white rounded-full text-slate-400 group-hover:text-emerald-600 shadow-md group-hover:scale-105 transition-all">
              <Camera className="w-6 h-6" />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700">拖曳圖片至此處，或點擊進行照片上傳</p>
              <p className="text-[10px] text-slate-400 mt-1">支援 PNG, JPG 等常見規格 (限 10MB)</p>
            </div>
          </div>

          {/* Quick Select demo templates to mock the AI Listing features */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 justify-center">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              無本機图片？點選以下預載快照測試「AI 智慧辨識」
            </h3>

            <div className="grid grid-cols-3 gap-3">
              {demoItems.map((item) => (
                <button
                  id={`demo-upload-${item.id}`}
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectDemoItem(item.id, item.image)}
                  className="bg-slate-50 hover:bg-emerald-50 hover:ring-2 hover:ring-emerald-500/30 p-2 rounded-xl text-center border border-slate-100 transition-all text-slate-700 cursor-pointer group flex flex-col items-center gap-1.5"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-12 h-12 rounded-lg object-cover ring-1 ring-slate-100 group-hover:scale-105 transition-transform"
                  />
                  <div>
                    <p className="font-semibold text-[11px] leading-tight text-slate-800">{item.name}</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">{item.label}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick skip trigger form directly */}
          <div className="pt-2 border-t border-slate-50 text-center">
            <button
              id="skip-ai-btn"
              type="button"
              onClick={() => setStep(2)}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium flex items-center gap-1 mx-auto py-1.5 px-3 rounded-lg hover:bg-slate-50"
            >
              <span>使用空白資料手動填寫資料</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Custom content customization form */}
      {!isAiLoading && step === 2 && (
        <div className="space-y-5 animate-fade-in">
          <div>
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">
              第二步：填寫修訂商品詳情資訊
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">請確認 AI 智慧產生的標題與細部規格</p>
          </div>

          <div className="space-y-4">
            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">商品名稱 (Title) <span className="text-rose-500">*</span></label>
              <input
                id="input-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：iPad Pro 11吋 128G 太空灰"
                className="w-full bg-slate-50 px-4 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none border-0 text-slate-800"
              />
            </div>

            {/* Price section */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">售價 (NTD) <span className="text-rose-500">*</span></label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">$</span>
                  <input
                    id="input-price"
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value ? parseInt(e.target.value) : '')}
                    placeholder="例如：3500"
                    className="w-full bg-slate-50 pl-7 pr-4 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none border-0 text-slate-800 font-bold"
                  />
                </div>
              </div>

              {/* Negotiability and conditions */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">是否接受議價？</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="negotiable-true"
                    type="button"
                    onClick={() => setIsNegotiable(true)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                      isNegotiable
                        ? 'bg-emerald-50 border-emerald-500/30 text-emerald-700'
                        : 'bg-slate-50 border-slate-100 text-slate-400'
                    }`}
                  >
                    接受議價
                  </button>
                  <button
                    id="negotiable-false"
                    type="button"
                    onClick={() => setIsNegotiable(false)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                      !isNegotiable
                        ? 'bg-slate-200 border-slate-300 text-slate-700'
                        : 'bg-slate-50 border-slate-100 text-slate-400'
                    }`}
                  >
                    不接受
                  </button>
                </div>
              </div>
            </div>

            {/* Classification Category & conditions */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">商品類別</label>
                <select
                  id="select-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-50 px-3 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none border-0 text-slate-700"
                >
                  {categoriesList.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">商品新舊狀況</label>
                <select
                  id="select-condition"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as any)}
                  className="w-full bg-slate-50 px-3 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none border-0 text-slate-700"
                >
                  <option value="全新">全新 (Brand New)</option>
                  <option value="九成新">九成新 (Like New)</option>
                  <option value="八成新以下">八成新以下 (Used / Fair)</option>
                </select>
              </div>
            </div>

            {/* Description textbox areas */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">商品描述 (Description)</label>
              <textarea
                id="textarea-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="描寫一下購買管道、使用頻率、是否在保固期限、以及面交可配合的特定校內細節項目..."
                className="w-full bg-slate-50 px-4 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none border-0 text-slate-800 leading-relaxed font-sans"
              />
            </div>

            {/* Special Marketing check flags - Graduation and Urgent */}
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div
                id="checkbox-graduation"
                onClick={() => setIsGraduationSale(!isGraduationSale)}
                className={`p-3.5 rounded-2xl border cursor-pointer flex gap-2.5 items-center transition-all ${
                  isGraduationSale ? 'bg-indigo-50 border-indigo-200 text-indigo-900 shadow-sm' : 'bg-white border-slate-100 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <GraduationCap className={`w-5 h-5 ${isGraduationSale ? 'text-indigo-600' : 'text-slate-400'}`} />
                <div className="text-left">
                  <p className="text-xs font-extrabold">學長姐畢業出清專賣</p>
                  <p className="text-[9px] opacity-70">集中到「畢業清倉專區」中曝曬</p>
                </div>
              </div>

              <div
                id="checkbox-urgent"
                onClick={() => setUrgent(!urgent)}
                className={`p-3.5 rounded-2xl border cursor-pointer flex gap-2.5 items-center transition-all ${
                  urgent ? 'bg-rose-50 border-rose-200 text-rose-900 shadow-sm' : 'bg-white border-slate-100 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Sparkles className={`w-5 h-5 ${urgent ? 'text-rose-500' : 'text-slate-400'}`} />
                <div className="text-left">
                  <p className="text-xs font-extrabold">標註為急售品 🔥</p>
                  <p className="text-[9px] opacity-70">加上特殊火燄徽章加速清倉</p>
                </div>
              </div>
            </div>
          </div>

          {/* Flow button controls step 2 */}
          <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
            <button
              id="back-step1"
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 hover:bg-slate-50 rounded-xl"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>返回重上相片</span>
            </button>

            <button
              id="next-step3"
              type="button"
              disabled={!title || price === ''}
              onClick={() => setStep(3)}
              className={`px-5 py-2.5 text-xs font-bold rounded-xl flex items-center gap-1.5 ${
                title && price !== ''
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md'
                  : 'bg-slate-150 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>設定面交地點</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Map / Location visual selection */}
      {!isAiLoading && step === 3 && (
        <div className="space-y-5 animate-fade-in text-center">
          <div className="max-w-md mx-auto">
            <h2 className="text-sm font-bold text-slate-550 uppercase tracking-wider">
              第三步：選定面交地 (Campus Meetup Location)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              為確保交易安全，請限於中央大學的公開、多人安全的校園據點面交
            </p>
          </div>

          {/* Mock Map / Spot layout details */}
          <div className="h-44 bg-slate-100 border border-slate-200 rounded-2xl relative overflow-hidden flex items-center justify-center">
            {/* Background design elements to make it look like a vector map */}
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#059669_1px,transparent_1px)] [background-size:16px_16px]" />
            <div className="absolute top-1/4 left-1/4 w-36 h-0.5 bg-emerald-600/30 -rotate-12" />
            <div className="absolute top-1/2 left-1/3 w-32 h-0.5 bg-emerald-600/30 rotate-45" />
            <div className="absolute bottom-1/4 right-1/4 w-44 h-0.5 bg-emerald-600/30 -rotate-45" />

            <div className="absolute text-center space-y-2 z-10 px-4">
              <MapPin className="w-8 h-8 mx-auto text-emerald-600 animate-bounce" />
              <p className="text-xs font-semibold text-slate-700 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-full border shadow-sm">
                已聚焦：中央大學 {meetupLocation} 📍
              </p>
            </div>
          </div>

          {/* Quick Click Meetup buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {campusLocationsList.map((spot) => {
              const isSelected = meetupLocation === spot;
              return (
                <button
                  id={`spot-selector-${spot}`}
                  key={spot}
                  type="button"
                  onClick={() => setMeetupLocation(spot)}
                  className={`py-3 px-2 rounded-xl border text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-white hover:bg-slate-50 border-slate-250 text-slate-600'
                  }`}
                >
                  {spot}
                </button>
              );
            })}
          </div>

          {/* Action buttons step 3 */}
          <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
            <button
              id="back-step2"
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 hover:bg-slate-50 rounded-xl"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>回上一步商品欄位</span>
            </button>

            <button
              id="submit-publish-btn"
              type="button"
              onClick={handleSubmitPublish}
              className="px-6 py-2.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md flex items-center gap-1.5 active:scale-95"
            >
              <span>確認並刊登物品</span>
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Absolute Success confetti blocks */}
      {!isAiLoading && step === 4 && (
        <div className="py-10 text-center space-y-6 animate-scale-up">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-sm ring-8 ring-emerald-50/50">
            <CheckCircle className="w-12 h-12" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-800">🎉 商品發佈刊登成功！</h1>
            <p className="text-xs text-slate-400 leading-snug max-w-sm mx-auto">
              您的二手好物「{title}」已經順利上架至中大二手市場，在校成員皆可以立即觀覽與發起私訊面交議價了。
            </p>
          </div>

          <div className="max-w-xs mx-auto space-y-3 pt-3">
            <button
              id="view-my-listings-shortcut"
              onClick={() => {
                onPublishSuccess();
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-700 hover:shadow-lg text-white font-bold py-3 px-4 rounded-xl text-xs transition-all shadow-md active:scale-95 cursor-pointer"
            >
              查看我的商品管理 (My Listings)
            </button>

            <button
              id="go-back-shopping"
              onClick={onNavigateHome}
              className="w-full bg-slate-50 hover:bg-slate-100/80 text-slate-700 font-medium py-3 px-4 rounded-xl text-xs transition-colors border border-slate-150 cursor-pointer"
            >
              返回首頁逛逛其他
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
