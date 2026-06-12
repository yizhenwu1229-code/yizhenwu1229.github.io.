import React, { useState, useEffect } from 'react';
import { User, Product, Review, Notification } from '../types';
import { ShieldCheck, Star, Edit3, Settings, Grid, Heart, BellRing, ClipboardCheck, LayoutList, LogOut, ChevronRight, UserCheck, MessageSquare, AlertCircle } from 'lucide-react';
import { ProductCard } from './ProductCard';

interface ProfilePanelProps {
  activeUser: User;
  onLogout: () => void;
  onSelectProduct: (p: Product) => void;
  onSwitchUser: (userId: number) => void;
  allUsers: User[];
}

const PRESET_AVATARS = [
  { name: '企管女生 👩‍🎓', url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150' },
  { name: '資工男生 👨‍🎓', url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150' },
  { name: '地科女生 👩‍🔬', url: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150' },
  { name: '電機男生 🧑‍💻', url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150' },
  { name: '科三女孩 🎒', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150' },
  { name: '百花川男孩 🛹', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150' },
];

export const ProfilePanel: React.FC<ProfilePanelProps> = ({
  activeUser,
  onLogout,
  onSelectProduct,
  onSwitchUser,
  allUsers,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'my_products' | 'my_favorites' | 'history' | 'notifications'>('my_products');
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [favoriteProducts, setFavoriteProducts] = useState<Product[]>([]);
  const [personalNotifications, setPersonalNotifications] = useState<Notification[]>([]);
  const [receivedReviews, setReceivedReviews] = useState<Review[]>([]);
  const [isEditing, setIsEditing] = useState(false);

  // Edit fields
  const [editName, setEditName] = useState(activeUser.name);
  const [editAvatar, setEditAvatar] = useState(activeUser.avatar || '');
  const [editLocation, setEditLocation] = useState(activeUser.meetup_location || '中央大學後門');
  const [editTime, setEditTime] = useState(activeUser.preferred_time || '平日下午為主');
  const [editShowFullName, setEditShowFullName] = useState(activeUser.show_full_name || false);

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewTargetUserId, setReviewTargetUserId] = useState<number>(2); // Default mock to Lin
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewComment, setNewReviewComment] = useState('');

  // Fetch contextual statistics
  const loadProfileContextData = async () => {
    try {
      // 1. Fetch products owned by me
      const resProj = await fetch(`/api/products?allStatuses=true`);
      const allP = await resProj.json();
      setMyProducts(allP.filter((p: Product) => p.seller_id === activeUser.user_id));

      // 2. Fetch my starred bookmark items
      const resFav = await fetch('/api/favorites');
      const favP = await resFav.json();
      setFavoriteProducts(favP);

      // 3. Fetch notifications
      const resNotif = await fetch('/api/notifications');
      const notifData = await resNotif.json();
      setPersonalNotifications(notifData.list || []);

      // 4. Fetch received reviews
      const resRev = await fetch(`/api/reviews/${activeUser.user_id}`);
      const revData = await resRev.json();
      setReceivedReviews(revData || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadProfileContextData();
    setEditName(activeUser.name);
    setEditAvatar(activeUser.avatar || '');
    setEditLocation(activeUser.meetup_location || '中央大學後門');
    setEditTime(activeUser.preferred_time || '平日下午為主');
    setEditShowFullName(activeUser.show_full_name || false);
  }, [activeUser]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          meetup_location: editLocation,
          preferred_time: editTime,
          show_full_name: editShowFullName,
          avatar: editAvatar,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setIsEditing(false);
        // Refresh session
        window.location.reload();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('ℹ️ 圖片檔案過大，請選擇 2MB 以下的圖片以利高速載入。');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const max_size = 300;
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
            const compressed = canvas.toDataURL('image/jpeg', 0.8);
            setEditAvatar(compressed);
          } else {
            setEditAvatar(result);
          }
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_user_id: reviewTargetUserId,
          rating: newReviewRating,
          comment: newReviewComment,
          response_speed: 5,
          meetup_punctuality: 5,
          description_accuracy: 5,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setReviewModalOpen(false);
        setNewReviewComment('');
        loadProfileContextData();
        alert('評價送出成功！對方分數已即時重新加權更新。');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearNotifications = async () => {
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' });
      loadProfileContextData();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div id="profile-panel-container" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* 1. Left Section - User general metadata cards */}
      <div className="space-y-4">
        
        {/* Profile Details Main Screen */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs space-y-4 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-500 to-teal-500" />
          
          <div className="relative pt-4 flex flex-col items-center">
            <img
              src={activeUser.avatar}
              alt={activeUser.name}
              className="w-16 h-16 rounded-full object-cover ring-4 ring-emerald-50"
            />
            {activeUser.verified && (
              <span className="absolute bottom-10 right-[42%] bg-emerald-600 outline outline-2 outline-white text-white rounded-full p-0.5 text-[9px]">
                ✅
              </span>
            )}

            <div className="mt-3 flex items-center gap-1.5 justify-center">
              <span className="font-extrabold text-slate-800 text-sm">{activeUser.name}</span>
              <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-100 px-1.5 rounded-sm">
                學校認證成員
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1 truncate max-w-full">{activeUser.email}</p>
          </div>

          {/* Rating block */}
          <div className="flex justify-center items-center gap-1 text-slate-500 text-xs">
            <div className="flex items-center gap-0.5 text-amber-500 font-extrabold bg-amber-50 px-2 py-0.5 rounded">
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              <span>{activeUser.rating}</span>
            </div>
            <span>·</span>
            <span>{myProducts.length} 刊登項</span>
            <span>·</span>
            <span>{activeUser.transaction_count} 面交筆</span>
          </div>

          {/* Location and time schedules */}
          <div className="border-t border-slate-50 pt-3 text-left space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">偏好面交：</span>
              <span className="font-semibold text-slate-700">{activeUser.meetup_location || '未設定'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">面交時段：</span>
              <span className="font-semibold text-slate-700">{activeUser.preferred_time || '未設定'}</span>
            </div>
          </div>

          {/* Edit profiles button */}
          <button
            id="register-edit-profile-btn"
            onClick={() => setIsEditing(!isEditing)}
            className="w-full py-2 px-4 rounded-xl font-semibold text-xs border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>編輯個人面交偏好</span>
          </button>
        </div>

        {/* Profile Editor form */}
        {isEditing && (
          <form
            id="profile-editor-form"
            onSubmit={handleUpdateProfile}
            className="bg-white rounded-2xl border border-emerald-500/20 p-5 shadow-md space-y-4 animate-fade-in"
          >
            <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <span>✏️ 編輯個人設置</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-slate-500 font-bold block">1. 姓名或暱稱更改</label>
                <input
                  id="edit-profile-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="請輸入欲變更顯示的姓名"
                  className="w-full bg-slate-50 py-1.5 px-3 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1 bg-slate-50/40 p-2.5 rounded-xl border border-slate-100">
                <label className="text-slate-500 font-bold block mb-1">2. 個人頭像照片設定</label>
                <div className="flex gap-2 items-center mb-2">
                  <img
                    src={editAvatar}
                    alt="預覽"
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/10 shrink-0"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150';
                    }}
                  />
                  <div className="flex flex-col gap-1.5 flex-grow">
                    <input
                      id="edit-profile-avatar"
                      type="text"
                      placeholder="或貼上自訂圖片網址"
                      value={editAvatar}
                      onChange={(e) => setEditAvatar(e.target.value)}
                      className="w-full bg-white border border-slate-200 py-1.5 px-2.5 rounded-lg focus:outline-none text-[10px] focus:ring-1 focus:ring-emerald-500"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] text-slate-400 font-bold shrink-0">或上傳照片:</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfileImageUpload}
                        className="text-[9px] text-slate-500 file:mr-2 file:py-0.5 file:px-2 file:rounded-md file:border-0 file:text-[9px] file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer w-full"
                      />
                    </div>
                  </div>
                </div>
                
                <span className="text-[10px] text-slate-400 block mb-1 font-semibold">精選校產風格學員頭像快選：</span>
                <div className="grid grid-cols-3 gap-1 px-0.5">
                  {PRESET_AVATARS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setEditAvatar(p.url)}
                      className={`p-1 rounded-md text-[10px] border text-center font-bold truncate transition-all cursor-pointer ${
                        editAvatar === p.url
                          ? 'bg-emerald-700 text-white font-black'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-500 font-bold block">3. 面交地點偏好</label>
                <select
                  id="edit-profile-location"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full bg-slate-50 py-1.5 px-2 rounded-lg focus:outline-none"
                >
                  <option value="中央大學後門">中央大學後門</option>
                  <option value="女十四宿舍">女十四宿舍</option>
                  <option value="宵夜街">宵夜街</option>
                  <option value="管院">管院</option>
                  <option value="文學院">文學院</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-500">時段偏好</label>
                <input
                  id="edit-profile-time"
                  type="text"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  placeholder="例如：平日晚上七點後，雙方約定"
                  className="w-full bg-slate-50 py-1.5 px-3 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1 pb-1">
                <input
                  id="edit-profile-show-fullname"
                  type="checkbox"
                  checked={editShowFullName}
                  onChange={(e) => setEditShowFullName(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 accent-emerald-600 cursor-pointer rounded focus:ring-emerald-500"
                />
                <label htmlFor="edit-profile-show-fullname" className="text-slate-600 select-none cursor-pointer font-semibold leading-normal">
                  向外界顯示我的全名 (例如: {editName})
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="w-1/2 py-2 bg-slate-100 text-slate-600 rounded-lg"
                >
                  取消
                </button>
                <button
                  id="submit-edit-profile-btn"
                  type="submit"
                  className="w-1/2 py-2 bg-emerald-600 text-white rounded-lg text-xs font-extrabold"
                >
                  保存
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Quick Menu Buttons row */}
        <div className="bg-white rounded-2xl border border-slate-150 p-3 shadow-xs space-y-1 text-slate-700 text-xs">
          <button
            id="write-review-manual-btn"
            onClick={() => setReviewModalOpen(true)}
            className="w-full p-2.5 rounded-xl hover:bg-slate-50 text-left flex items-center justify-between text-indigo-700 font-bold bg-indigo-50/50"
          >
            <div className="flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <span>填寫互評機制表 (Review Form)</span>
            </div>
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            id="logout-btn"
            onClick={onLogout}
            className="w-full p-2.5 rounded-xl text-rose-600 hover:bg-rose-50 text-left flex items-center gap-1.5 font-bold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>登出系統 (Switch/Log out)</span>
          </button>
        </div>

      </div>

      {/* 2. Right Section (2/3 width) - Content sub-tabs container */}
      <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 p-6 shadow-xs flex flex-col h-[73vh]">
        
        {/* Navigation Selector pill row */}
        <div className="flex border-b border-slate-50 pb-3 gap-1.5 overflow-x-auto">
          <button
            id="subtab-my-products"
            onClick={() => setActiveSubTab('my_products')}
            className={`py-2 px-4 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'my_products' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
            }`}
          >
            <LayoutList className="w-4 h-4" />
            <span>我的架上商品 ({myProducts.length})</span>
          </button>

          <button
            id="subtab-my-favorites"
            onClick={() => setActiveSubTab('my_favorites')}
            className={`py-2 px-4 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'my_favorites' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>收藏清單 ({favoriteProducts.length})</span>
          </button>

          <button
            id="subtab-notifications"
            onClick={() => setActiveSubTab('notifications')}
            className={`py-2 px-4 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'notifications' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span>降價與即時通知 ({personalNotifications.filter((n) => !n.is_read).length})</span>
          </button>

          <button
            id="subtab-history"
            onClick={() => setActiveSubTab('history')}
            className={`py-2 px-4 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'history' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>歷史互評紀錄 ({receivedReviews.length})</span>
          </button>
        </div>

        {/* Detailed lists inner scrolls */}
        <div className="flex-grow overflow-y-auto pt-4 space-y-4">
          
          {/* Subtab A: Owned postings */}
          {activeSubTab === 'my_products' && (
            myProducts.length === 0 ? (
              <div className="text-center py-20 text-slate-400 space-y-2">
                <p className="text-xs font-medium">您未曾在中大交易平台刊登任何物品</p>
                <p className="text-[10px]">點擊分頁的「上架」按鈕，立即展開高效率 AI 智慧刊登！</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {myProducts.map((p) => (
                  <ProductCard
                    key={p.product_id}
                    product={p}
                    isStarred={favoriteProducts.some((fav) => fav.product_id === p.product_id)}
                    onToggleStar={async (id, e) => {
                      e.stopPropagation();
                      await fetch('/api/favorites/toggle', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ product_id: id }),
                      });
                      loadProfileContextData();
                    }}
                    onClick={onSelectProduct}
                  />
                ))}
              </div>
            )
          )}

          {/* Subtab B: Starred list */}
          {activeSubTab === 'my_favorites' && (
            favoriteProducts.length === 0 ? (
              <div className="text-center py-20 text-slate-400 space-y-2">
                <p className="text-xs font-medium">收藏清單中空空如也</p>
                <p className="text-[10px]">若是找到心儀好物，點選愛心圖案，降價時系統將發出即時通知喔！</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {favoriteProducts.map((p) => (
                  <ProductCard
                    key={p.product_id}
                    product={p}
                    isStarred={true}
                    onToggleStar={async (id, e) => {
                      e.stopPropagation();
                      await fetch('/api/favorites/toggle', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ product_id: id }),
                      });
                      loadProfileContextData();
                    }}
                    onClick={onSelectProduct}
                  />
                ))}
              </div>
            )
          )}

          {/* Subtab C: Immediate system logs */}
          {activeSubTab === 'notifications' && (
            <div className="space-y-2.5">
              <div className="flex justify-between items-center text-xs pb-1.5 border-b border-slate-50">
                <span className="text-slate-400">降價提醒與系統訊息</span>
                {personalNotifications.length > 0 && (
                  <button
                    id="clear-all-notifs"
                    onClick={handleClearNotifications}
                    className="text-emerald-700 hover:text-emerald-800 font-extrabold cursor-pointer"
                  >
                    全部標示為已讀
                  </button>
                )}
              </div>

              {personalNotifications.length === 0 ? (
                <div className="text-center py-20 text-slate-400">
                  <p className="text-xs font-medium">目前沒有新的面交或降價通知</p>
                </div>
              ) : (
                personalNotifications.map((notif) => (
                  <div
                    id={`notification-box-${notif.id}`}
                    key={notif.id}
                    className={`p-3.5 rounded-2xl border transition-colors flex gap-3 items-start ${
                      notif.is_read ? 'bg-slate-50/50 border-slate-100 text-slate-500' : 'bg-emerald-50/20 border-emerald-100 text-slate-800'
                    }`}
                  >
                    <div className="text-lg">📢</div>
                    <div className="flex-grow text-xs leading-normal">
                      <p className="font-extrabold text-slate-800 flex items-center justify-between">
                        <span>{notif.title}</span>
                        {!notif.is_read && <span className="bg-rose-500 text-white text-[8px] font-black scale-90 px-1 py-0.2 rounded-full">New</span>}
                      </p>
                      <p className="mt-1 text-slate-600 font-medium leading-relaxed">{notif.content}</p>
                      <p className="text-[9px] text-slate-400 mt-1.5">
                        {new Date(notif.created_at).toLocaleString('zh-TW')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Subtab D: Historic review logs */}
          {activeSubTab === 'history' && (
            receivedReviews.length === 0 ? (
              <div className="text-center py-20 text-slate-400 space-y-1">
                <p className="text-xs font-medium">尚無收到任何面交評語評價</p>
                <p className="text-[10px]">成功完成 面交/交易 後，可以隨時邀請同學在我的面頁填寫誠實反饋！</p>
              </div>
            ) : (
              <div className="space-y-3">
                {receivedReviews.map((rev) => (
                  <div key={rev.review_id} className="bg-white p-4 rounded-xl border border-slate-100 space-y-2 flex gap-3">
                    <img
                      src={rev.reviewer_avatar}
                      alt={rev.reviewer_name}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="flex-grow space-y-1 text-xs">
                      <div className="flex justify-between items-center text-slate-400">
                        <span className="font-semibold text-slate-800 text-xs">{rev.reviewer_name}</span>
                        <span>{new Date(rev.created_at).toLocaleDateString('zh-TW')}</span>
                      </div>
                      <div className="bg-amber-50 text-amber-600 flex items-center gap-0.5 max-w-fit px-1.5 py-0.2 rounded font-extrabold">
                        ★ {rev.rating} 星等評價
                      </div>
                      <p className="text-slate-600 leading-relaxed pt-1 font-medium italic">「 {rev.comment} 」</p>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

        </div>

      </div>

      {/* POPUP: Review Creation System dialog Form ( Figma screen 9 ) */}
      {reviewModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
          <form
            id="review-popup-form"
            onSubmit={handlePostReview}
            className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-50 space-y-4 animate-scale-up"
          >
            <div className="flex justify-between items-center pb-2 border-b border-slate-50">
              <h3 className="font-extrabold text-slate-800 text-sm">互評機制系統 (Leave Review)</h3>
              <button
                id="close-review-modal-btn"
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="text-slate-500 font-bold block">1. 選擇評價對象</label>
                <select
                  id="review-target-user-select"
                  value={reviewTargetUserId}
                  onChange={(e) => setReviewTargetUserId(parseInt(e.target.value))}
                  className="w-full bg-slate-50 py-2 px-3 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700"
                >
                  {allUsers
                    .filter((u) => u.user_id !== activeUser.user_id)
                    .map((u) => (
                      <option key={u.user_id} value={u.user_id}>
                        {u.name} (學號成員)
                      </option>
                    ))}
                </select>
              </div>

              {/* Interactive rating stars */}
              <div className="space-y-1.5 text-center py-2 bg-slate-50/50 rounded-2xl">
                <span className="text-slate-500 font-bold block">2. 填寫校園互評分數</span>
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      id={`star-${star}`}
                      key={star}
                      type="button"
                      onClick={() => setNewReviewRating(star)}
                      className="transition-transform active:scale-90 p-1 cursor-pointer"
                    >
                      <Star className={`w-8 h-8 ${newReviewRating >= star ? 'text-amber-500 fill-amber-500' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-amber-600 font-bold">
                  {newReviewRating === 5 ? '🏆 非常滿意！極力推薦同學面交' : newReviewRating === 4 ? '👍 滿意，非常愉快' : '🤝 正常，符合預期描述'}
                </p>
              </div>

              {/* Accuracy stats details */}
              <div className="grid grid-cols-3 gap-2 text-center text-[10px] text-slate-500">
                <div className="bg-slate-50 p-1.5 rounded-lg">
                  <p className="font-extrabold text-slate-700">回覆速度</p>
                  <p className="text-emerald-600 mt-0.5">★★★★★</p>
                </div>
                <div className="bg-slate-50 p-1.5 rounded-lg">
                  <p className="font-extrabold text-slate-700">面交準時</p>
                  <p className="text-emerald-600 mt-0.5">★★★★★</p>
                </div>
                <div className="bg-slate-50 p-1.5 rounded-lg">
                  <p className="font-extrabold text-slate-700">符合描述</p>
                  <p className="text-emerald-600 mt-0.5">★★★★★</p>
                </div>
              </div>

              {/* Feedbacks comment */}
              <div className="space-y-1">
                <label className="text-slate-500 font-bold block">3. 留言面交感受內容</label>
                <textarea
                  id="review-comment-textarea"
                  value={newReviewComment}
                  onChange={(e) => setNewReviewComment(e.target.value)}
                  placeholder="學術交流、交易流程順利... 等等面交具體心聲 (選填)"
                  rows={3}
                  className="w-full bg-slate-50 py-2.5 px-3 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 border-0"
                />
              </div>
            </div>

            <button
              id="submit-review-btn"
              type="submit"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-md transition-colors"
            >
              送出校園評分資料 (Submit)
            </button>
          </form>
        </div>
      )}

    </div>
  );
};
