import React, { useState, useEffect } from 'react';
import { X, Heart, MessageCircle, MapPin, ShieldCheck, Star, Calendar, Eye, Share2, Clipboard, Edit, Trash, ShoppingCart, Truck, Store, ArrowLeft, Send } from 'lucide-react';
import { Product, User } from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  activeUser: User;
  isStarred: boolean;
  onToggleStar: (productId: number) => void;
  onContactSeller: (sellerId: number, productId: number) => void;
  onUpdateStatus?: (productId: number, newStatus: string) => void;
  onDeleteProduct?: (productId: number) => void;
  onAddToCart?: (product: Product) => void;
  isInCart?: boolean;
  onPurchaseSuccess?: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  activeUser,
  isStarred,
  onToggleStar,
  onContactSeller,
  onUpdateStatus,
  onDeleteProduct,
  onAddToCart,
  isInCart = false,
  onPurchaseSuccess,
}) => {
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [sellerReviews, setSellerReviews] = useState<any[]>([]);
  const isOwner = product ? product.seller_id === activeUser.user_id : false;

  // Checkout states for Buy Now
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'form' | 'success'>('form');
  const [deliveryMethod, setDeliveryMethod] = useState<'面交' | '寄送'>('面交');
  const [meetupSpot, setMeetupSpot] = useState('');
  const [recipientName, setRecipientName] = useState(activeUser?.name || '');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [myshipStoreName, setMyshipStoreName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (product) {
      // Fetch seller profile ratings & comments count from api if possible, or mock
      fetch(`/api/reviews/${product.seller_id}`)
        .then((r) => r.json())
        .then((data) => setSellerReviews(data || []))
        .catch((e) => console.error(e));

      // Reset checkout states
      setMeetupSpot(product.meetup_location || '中央大學後門');
      setRecipientName(activeUser?.name || '');
      setRecipientPhone('');
      setMyshipStoreName('');
      setShowCheckout(false);
      setCheckoutStep('form');
    }
  }, [product, activeUser]);

  if (!product) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/product/${product.product_id}`);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const formattedDate = new Date(product.created_at).toLocaleDateString('zh-TW', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4 overflow-y-auto">
      <div 
        id="product-detail-modal"
        className="bg-slate-50 w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] min-h-[320px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Keep both elements scrollable as a single unit while keeping footer sticky */}
        <div className="flex-grow overflow-y-auto min-h-0">
          {/* Visual Header Slider background with capped responsive height to prevent squishing text */}
          <div className="relative h-44 sm:h-60 md:h-72 w-full bg-slate-100 group shrink-0">
            <img
              src={product.image}
              alt={product.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />

            {/* Close trigger overlay */}
            <button
              id="close-detail-modal-btn"
              onClick={onClose}
              className="absolute top-4 left-4 p-2.5 rounded-full bg-slate-950/40 hover:bg-slate-950/60 text-white backdrop-blur-md transition-all duration-200 shadow-md"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Mini action utility row top-right */}
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <button
                id="share-detail-btn"
                onClick={handleCopyLink}
                className="p-2.5 rounded-full bg-slate-950/40 hover:bg-slate-950/60 text-white backdrop-blur-md transition-all duration-200 shadow-md flex items-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                {copyFeedback && <span className="text-xs bg-emerald-600 px-1.5 py-0.5 rounded text-white animate-fade-in">已複製</span>}
              </button>
              
              <button
                id="favorite-detail-btn"
                onClick={() => onToggleStar(product.product_id)}
                className={`p-2.5 rounded-full backdrop-blur-md transition-all duration-200 shadow-md ${
                  isStarred 
                    ? 'bg-rose-600 text-white hover:bg-rose-700' 
                    : 'bg-slate-950/40 text-white hover:bg-slate-950/60'
                }`}
              >
                <Heart className="w-4 h-4" fill={isStarred ? 'currentColor' : 'none'} />
              </button>
            </div>

            <div className="absolute bottom-3 left-3 bg-slate-950/60 text-white text-xs px-2.5 py-1 rounded-full backdrop-blur-md font-mono">
              {product.category}
            </div>
          </div>

          {/* Informational scroll contents (part of wrapper scrollable element now) */}
          <div className="p-6 space-y-6">
          {showCheckout ? (
            /* ==================== DIRECT CHECKFLOW FORM ==================== */
            checkoutStep === 'form' ? (
              <div className="space-y-5 animate-fade-in text-left">
                {/* Header title */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowCheckout(false)}
                      className="p-1.5 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold transition-colors flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>返回商品</span>
                    </button>
                    <h2 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                      <ShoppingCart className="w-4 h-4 text-emerald-600 animate-pulse" />
                      快速直接購買結帳
                    </h2>
                  </div>
                  <span className="text-[10px] text-slate-400">NCU 閃電安全交易</span>
                </div>

                {/* Compact Product overview Card */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-100 flex gap-3.5">
                  <img src={product.image} className="w-16 h-16 object-cover rounded-xl shrink-0" referrerPolicy="no-referrer" />
                  <div className="flex-grow flex flex-col justify-between py-0.5">
                    <div>
                      <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-md">{product.category}</span>
                      <h4 className="text-xs font-bold text-slate-850 mt-1 line-clamp-1">{product.title}</h4>
                    </div>
                    <span className="text-xs font-black text-rose-600">${product.price.toLocaleString()} 元</span>
                  </div>
                </div>

                {/* Delivery Option Toggle */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">1. 選擇配送／物流方式</span>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('面交')}
                      className={`p-3.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1.2 cursor-pointer transition-all ${
                        deliveryMethod === '面交'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-500/10'
                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <MapPin className="w-5 h-5 text-emerald-600" />
                      <span className="text-xs font-bold">校內安全面交 ($0 免運)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('寄送')}
                      className={`p-3.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1.2 cursor-pointer transition-all ${
                        deliveryMethod === '寄送'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-500/10'
                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <Truck className="w-5 h-5 text-indigo-500" />
                      <span className="text-xs font-bold">7-11 賣貨便寄送 ($35 起)</span>
                    </button>
                  </div>
                </div>

                {/* Sub-panels based on Method */}
                {deliveryMethod === '面交' ? (
                  <div className="bg-white p-4 rounded-2xl border border-slate-150 space-y-3 shadow-3xs">
                    <div>
                      <span className="text-xs font-bold text-slate-600">中大建議安全面交據點</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">為防範交易風險，推薦於校園明亮、公共常態據點交收物資</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pb-1">
                      {['宵夜街', '女十四宿舍', '管院', '文學院', '中央大學後門', '校園公眾座位'].map((spot) => (
                        <button
                          key={spot}
                          type="button"
                          onClick={() => setMeetupSpot(spot)}
                          className={`py-1.5 px-3 rounded-full text-[11px] font-bold transition-all border cursor-pointer ${
                            meetupSpot.includes(spot)
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {spot}
                        </button>
                      ))}
                    </div>
                    
                    <div className="pt-1.5">
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">您的姓名／稱呼</label>
                      <input
                        type="text"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="例：李同學"
                        className="w-full bg-slate-50 text-slate-800 text-xs px-3.5 py-2.5 rounded-xl border border-slate-150 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="bg-white p-4 rounded-2xl border border-slate-150 space-y-3.5 shadow-3xs">
                    <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100/55 flex items-start gap-2">
                      <span className="text-base">🏪</span>
                      <div className="text-[10.5px] text-slate-600 leading-normal">
                        <span className="font-extrabold text-indigo-700 block">7-11 賣貨便寄送須知：</span>
                        賣家出貨、買家貨到付款！本單完成後，收件資訊會發送給賣家。請填寫身分證上的姓名以便超商核對手續。
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">收件人中文全名</label>
                        <input
                          type="text"
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder="例如王小明"
                          className="w-full bg-slate-50 text-slate-800 text-xs px-3.5 py-2.5 rounded-xl border border-slate-150 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">收件人手機號碼</label>
                        <input
                          type="text"
                          value={recipientPhone}
                          onChange={(e) => setRecipientPhone(e.target.value)}
                          placeholder="例：0912345678"
                          className="w-full bg-slate-50 text-slate-800 text-xs px-3.5 py-2.5 rounded-xl border border-slate-150 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">欲取貨的 7-11 門市店名或店號 (MyShip Store)</label>
                      <input
                        type="text"
                        value={myshipStoreName}
                        onChange={(e) => setMyshipStoreName(e.target.value)}
                        placeholder="例：中大門市 (店號 181345) / 縣市路街門市"
                        className="w-full bg-slate-50 text-slate-800 text-xs px-3.5 py-2.5 rounded-xl border border-slate-150 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <span className="text-[9.5px] text-slate-400 block mt-1">
                        ※ 7-11 賣貨便運費依超商收費為主（預設為 35-60 元常溫運費），取貨付款即可。
                      </span>
                    </div>
                  </div>
                )}

                {/* Checkout pricing and checkout CTA */}
                <div className="pt-3 border-t border-slate-100 flex justify-between items-center bg-slate-50/50 p-3 rounded-2xl">
                  <div>
                    <p className="text-[10px] text-slate-400">直接購買應付金額</p>
                    <p className="text-base font-black text-rose-600">${product.price.toLocaleString()} 元</p>
                    <p className="text-[8.5px] text-slate-400">{deliveryMethod === '面交' ? '無額外手續面交費' : '運費於到店取貨時自付'}</p>
                  </div>

                  <button
                    onClick={async () => {
                      if (!recipientName.trim()) {
                        alert('請輸入收件人姓名/稱呼！');
                        return;
                      }
                      if (deliveryMethod === '寄送') {
                        if (!recipientPhone.trim() || recipientPhone.length < 9) {
                          alert('請輸入正確的手提電話號碼以便接收簡訊！');
                          return;
                        }
                        if (!myshipStoreName.trim()) {
                          alert('請填寫欲寄送到的 7-11 門市以便賣家寄件！');
                          return;
                        }
                      }

                      setIsSubmitting(true);
                      try {
                        const finalLoc = deliveryMethod === '面交' 
                          ? `中央面交 [約於 ${meetupSpot}]`
                          : `7-11 賣貨便寄送 [門市: ${myshipStoreName}]`;

                        const res = await fetch('/api/cart/checkout', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            product_ids: [product.product_id],
                            deliveryMethod: deliveryMethod === '面交' ? '校內安全面交' : '7-11 賣貨便寄送',
                            location: finalLoc,
                            recipientName,
                            recipientPhone: recipientPhone || undefined,
                          })
                        });
                        const data = await res.json();
                        if (data.success) {
                          setCheckoutStep('success');
                        } else {
                          alert(data.error || '結帳失敗，請稍後再試！');
                        }
                      } catch (err) {
                        console.error(err);
                      } finally {
                        setIsSubmitting(false);
                      }
                    }}
                    disabled={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-5 py-3 rounded-xl shadow-md transition-all shrink-0 active:scale-95 disabled:bg-slate-350 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? '正在安全提交...' : '確認下單 (直接購買)'}
                  </button>
                </div>
              </div>
            ) : (
              /* Success visual card */
              <div className="py-6 text-center space-y-5 animate-fade-in">
                <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center text-rose-500 text-2xl mx-auto shadow-sm animate-bounce">
                  ✨
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black text-slate-800">🎉 直接購買下單成功！</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto leading-normal">
                    已為您自動發送通知並建立與賣家 <span className="font-bold text-slate-700">{product.seller_name}</span> 的「即時聊聊點對點通訊」，詳細配送資訊已一併送出！
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-150 text-left text-xs max-w-sm mx-auto space-y-1.5 text-slate-600">
                  <p className="font-bold text-slate-700 border-b pb-1.5 mb-1.5 flex items-center gap-1">
                    <span>🛍️</span>
                    <span>交易物資明細</span>
                  </p>
                  <p>● 商品標題：{product.title}</p>
                  <p>● 協議金額：${product.price.toLocaleString()} 元</p>
                  <p>● 交易方式：{deliveryMethod === '面交' ? '在校面交' : '7-11 賣貨便 (常溫寄件)'}</p>
                  {deliveryMethod === '面交' ? (
                    <p>● 約定據點：中央大學 {meetupSpot}</p>
                  ) : (
                    <p>● 收發超商：7-11 {myshipStoreName}</p>
                  )}
                  <p>● 收件買家：{recipientName}</p>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => {
                      onClose();
                      onPurchaseSuccess?.();
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-6 py-2.5 rounded-xl transition-all shadow-md cursor-pointer active:scale-95"
                  >
                    完成，回到校園平台
                  </button>
                </div>
              </div>
            )
          ) : (
            /* ==================== PRODUCT ORIGINAL GENERAL DETAILS RENDER ==================== */
            <>
              {/* Header Title + Pricing Block */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                    {product.condition}
                  </span>
                  {product.is_negotiable ? (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-blue-50 text-blue-700 border border-blue-100">
                      可議價
                    </span>
                  ) : (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-600">
                      不可議價
                    </span>
                  )}
                  {product.urgent && (
                    <span className="text-xs font-semibold animate-pulse px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-100">
                      急售 🔥
                    </span>
                  )}
                </div>

                <h1 className="text-lg font-bold text-slate-800 leading-snug">
                  {product.title}
                </h1>

                <div className="pt-2 flex items-baseline gap-2">
                  <span className="text-xl font-black text-rose-600">
                    ${product.price.toLocaleString()} 元
                  </span>
                  {product.original_price && product.original_price > product.price && (
                    <span className="text-xs text-slate-400 line-through">
                      原價 ${product.original_price.toLocaleString()} 元
                    </span>
                  )}
                </div>
              </div>

              {/* Quick Specifications block */}
              <div className="grid grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-100">
                <div className="flex items-center gap-2.5 text-slate-600">
                  <div className="p-2 rounded-xl bg-slate-50 text-emerald-500">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <p className="text-slate-400">面交地點／方式</p>
                    <p className="font-bold text-slate-800">{product.meetup_location || '未指定或賣貨便'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 text-slate-600">
                  <div className="p-2 rounded-xl bg-slate-50 text-indigo-500">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <p className="text-slate-400">刊登時間</p>
                    <p className="font-medium text-slate-800">{formattedDate}</p>
                  </div>
                </div>
              </div>

              {/* Main Description */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  商品描述 & 狀態說明
                </h3>
                <div className="bg-white p-4 rounded-2xl border border-slate-100 text-slate-700 text-xs whitespace-pre-line leading-relaxed">
                  {product.description || '該賣家很懶，尚未留下詳細規格描述。不過您可以直接進行聊聊詢問！'}
                </div>
              </div>

              {/* Seller profile block ( Fills Screen 4 details ) */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  賣家資訊
                </h3>
                <div className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <img
                        src={product.seller_id === activeUser.user_id ? activeUser.avatar : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150'}
                        alt={product.seller_name}
                        className="w-12 h-12 rounded-full object-cover ring-2 ring-emerald-50"
                      />
                      {product.seller_verified && (
                        <div className="absolute -bottom-1 -right-1 bg-emerald-600 text-white rounded-full p-0.5 text-[8px]" title="校園 Email 驗證合法信譽度">
                          ✅
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-800 text-sm">{product.seller_name || '校園賣家'}</span>
                        <span className="text-[9px] text-emerald-600 font-semibold bg-emerald-50 px-1 py-0.2 rounded-sm flex items-center gap-0.5">
                          <ShieldCheck className="w-3 h-3" />
                          電子信箱認證
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        NCU 校園在校生 · 已交易 {product.seller_id === activeUser.user_id ? activeUser.transaction_count : 28} 次
                      </p>
                    </div>
                  </div>

                  {/* Rating block */}
                  <div className="text-right flex flex-col items-end">
                    <div className="flex items-center gap-1 text-amber-500 font-bold text-xs bg-amber-50 px-2 py-1 rounded-lg">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span>{product.seller_id === activeUser.user_id ? activeUser.rating : '4.8'}</span>
                    </div>
                    <p className="text-[9px] text-slate-400 mt-1">回覆速度：特快</p>
                  </div>
                </div>
              </div>

              {/* Mock Sellers Review records if exists */}
              {sellerReviews.length > 0 && (
                <div className="space-y-2 border-t pt-4">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    買家歷史評價
                  </h3>
                  <div className="space-y-2.5">
                    {sellerReviews.map((rev) => (
                      <div key={rev.review_id} className="bg-white p-3.5 rounded-xl border border-slate-50 flex gap-3">
                        <img src={rev.reviewer_avatar} alt={rev.reviewer_name} className="w-9 h-9 rounded-full object-cover" />
                        <div className="flex-grow space-y-1">
                          <div className="flex justify-between">
                            <span className="font-semibold text-xs text-slate-705">{rev.reviewer_name}</span>
                            <span className="text-amber-500 text-xs">★ {rev.rating}</span>
                          </div>
                          <p className="text-slate-500 text-[11px] leading-relaxed">{rev.comment}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        </div>

        {/* Sticky Action Footer zone */}
        <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          {showCheckout ? (
            /* Inside checkout, let general buttons hide - checkout processes independently */
            <div className="flex justify-between w-full items-center">
              <button
                onClick={() => setShowCheckout(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 py-2 px-3 border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                關閉結帳
              </button>
              <div className="text-[10px] text-slate-400">
                NCU 信譽交易加密層防護
              </div>
            </div>
          ) : (
            isOwner ? (
              <div className="flex items-center justify-between w-full gap-3">
                <div className="flex-grow flex items-center gap-1.5">
                  <span className="text-xs text-slate-400 font-medium whitespace-nowrap">更換商品狀態：</span>
                  <select
                    id="owner-status-select"
                    value={product.status}
                    onChange={(e) => onUpdateStatus?.(product.product_id, e.target.value)}
                    className="bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full"
                  >
                    <option value="販售中">販售中 (Selling)</option>
                    <option value="已預訂">已預訂 (Reserved)</option>
                    <option value="面交中">面交中 (Meetup)</option>
                    <option value="已售出">已售出 (Sold)</option>
                    <option value="已下架">已下架 (Hidden)</option>
                  </select>
                </div>

                <button
                  id="owner-delete-product-btn"
                  onClick={() => {
                    if (confirm('確定要永久刪除此項商品公告嗎？這將無法撤銷。')) {
                      onDeleteProduct?.(product.product_id);
                      onClose();
                    }
                  }}
                  className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-50 border border-rose-100 transition-colors cursor-pointer"
                  title="刪除商品"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center w-full gap-2">
                {/* Save star button */}
                <button
                  id="footer-save-btn"
                  onClick={() => onToggleStar(product.product_id)}
                  className={`py-3 px-3.5 rounded-2xl flex items-center justify-center gap-1 font-medium text-xs transition-colors border cursor-pointer ${
                    isStarred
                      ? 'bg-rose-50 text-rose-600 border-rose-150'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={isStarred ? 'currentColor' : 'none'} />
                  <span className="hidden sm:inline">{isStarred ? '已收藏' : '收藏'}</span>
                </button>

                {/* Instant coordinate contact chat */}
                <button
                  id="footer-chat-btn"
                  onClick={() => onContactSeller(product.seller_id, product.product_id)}
                  className="py-3 px-3.5 rounded-2xl border border-emerald-200 hover:border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-all shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>聊聊</span>
                </button>

                {/* Shopping Cart button */}
                <button
                  id="footer-add-to-cart-btn"
                  disabled={product.status === '已售出' || product.status === '已下架'}
                  onClick={() => {
                    onAddToCart?.(product);
                  }}
                  className={`py-3 px-3.5 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    product.status === '已售出' || product.status === '已下架'
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                      : isInCart
                      ? 'bg-amber-100/70 border-amber-300 text-amber-800'
                      : 'bg-white text-slate-700 border-slate-250 hover:bg-amber-50 hover:border-amber-350 hover:text-amber-800'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{isInCart ? '已加購物車' : '加購物車'}</span>
                </button>

                {/* Buy Now button */}
                <button
                  id="footer-buy-now-btn"
                  disabled={product.status === '已售出' || product.status === '已下架'}
                  onClick={() => {
                    setShowCheckout(true);
                    setCheckoutStep('form');
                  }}
                  className="flex-grow py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-colors flex items-center justify-center gap-1 shadow-md shadow-emerald-600/10 cursor-pointer disabled:bg-slate-350 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  <span>直接購買</span>
                </button>
              </div>
            )
          )}
        </div>

      </div>
    </div>
  );
};
