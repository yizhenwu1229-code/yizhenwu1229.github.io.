import React, { useState, useEffect } from 'react';
import {
  Search,
  PlusCircle,
  MessageCircle,
  User as UserIcon,
  Sparkles,
  MapPin,
  GraduationCap,
  Flame,
  BadgeAlert,
  SlidersHorizontal,
  Bell,
  Check,
  RotateCcw,
  BookOpen,
  Laptop,
  Home,
  Utensils,
  Maximize2,
  ArrowRight,
  ArrowLeft,
  ShoppingCart,
  Trash2,
  Truck
} from 'lucide-react';
import { User, Product, FilterParams } from './types';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ChatInterface } from './components/ChatInterface';
import { UploadStepForm } from './components/UploadStepForm';
import { ProfilePanel } from './components/ProfilePanel';
import { auth as clientAuth, googleProvider, signInWithPopup, isFirebaseConfigured } from './firebase';

const categoriesList = ['教科書', '電子產品', '生活用品', '家具', '交通工具', '美妝穿搭', '其他'];

const DEFAULT_PRESET_USERS = [
  { user_id: 1, name: '李明學', email: 'chili@ncu.edu.tw', verified: true, rating: 4.9, transaction_count: 42, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', show_full_name: false },
  { user_id: 2, name: '林建國', email: 'jianguo@ncu.edu.tw', verified: true, rating: 4.8, transaction_count: 28, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', show_full_name: false },
  { user_id: 3, name: '陳雅婷', email: 'yating@ncu.edu.tw', verified: true, rating: 4.7, transaction_count: 15, avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', show_full_name: false },
  { user_id: 4, name: '黃信宏', email: 'hsinghung@ncu.edu.tw', verified: true, rating: 4.5, transaction_count: 8, avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', show_full_name: false },
  { user_id: 5, name: '王家豪', email: 'seniorwang@ncu.edu.tw', verified: true, rating: 4.9, transaction_count: 72, avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150', show_full_name: false }
];

export default function App() {
  const [isSessionChecking, setIsSessionChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'catalog' | 'upload' | 'chat' | 'profile' | 'cart'>('home');
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);

  // Shopping Cart client-side states
  const [cartItems, setCartItems] = useState<Product[]>([]);
  const [cartCheckoutSuccess, setCartCheckoutSuccess] = useState(false);
  const [cartDelivery, setCartDelivery] = useState<'面交' | '寄送'>('面交');
  const [cartSpot, setCartSpot] = useState('中央大學後門');
  const [cartName, setCartName] = useState('');
  const [cartPhone, setCartPhone] = useState('');
  const [cartStore, setCartStore] = useState('');
  const [cartIsSubmitting, setCartIsSubmitting] = useState(false);

  // Search, Catalog and filter controls
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('全部');
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [graduationSaleProducts, setGraduationSaleProducts] = useState<Product[]>([]);
  const [urgentProducts, setUrgentProducts] = useState<Product[]>([]);

  // Advanced Filters State (Figma Screen 2)
  const [filterMinPrice, setFilterMinPrice] = useState<number>(0);
  const [filterMaxPrice, setFilterMaxPrice] = useState<number>(10000);
  const [filterCondition, setFilterCondition] = useState<'不限' | '全新' | '九成新' | '八成新以下'>('不限');
  const [filterLocation, setFilterLocation] = useState<'不限' | '宵夜街' | '女十四宿舍' | '管院' | '文學院' | '中央大學後門'>('不限');
  const [filterNegotiable, setFilterNegotiable] = useState<'all' | 'yes' | 'no'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | '販售中' | '已預訂' | '面交中' | '已售出'>('all');
  const [filterSortBy, setFilterSortBy] = useState<'newest' | 'price_low' | 'price_high' | 'popular' | 'urgent'>('newest');

  // Interactive details overlays state
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [starredIds, setStarredIds] = useState<number[]>([]);
  
  // Instant chat coordinator props pass
  const [chatInitialProductId, setChatInitialProductId] = useState<number | undefined>(undefined);
  const [chatInitialSellerId, setChatInitialSellerId] = useState<number | undefined>(undefined);

  // Verification state for unregistered guests
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regEmail, setRegEmail] = useState('');
  const [regName, setRegName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCode, setRegCode] = useState('');
  const [sentCode, setSentCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isRegVerified, setIsRegVerified] = useState(false);

  // Active notifications count
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  // Custom modal states to bypass iframe prompt/confirm/alert blocks
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState('');
  const [googleNameInput, setGoogleNameInput] = useState('');
  const [googlePasswordInput, setGooglePasswordInput] = useState('');
  const [showCustomAlert, setShowCustomAlert] = useState<string | null>(null);
  const [googleLoginError, setGoogleLoginError] = useState<string | null>(null);

  // Fetch Session User & preloaded catalog
  const loadSessionAndCatalog = async () => {
    try {
      // 1. Fetch Session user
      const resSession = await fetch('/api/auth/session');
      const userSession = await resSession.json();
      if (userSession?.user) {
        setActiveUser(userSession.user);
      } else {
        setActiveUser(null);
      }

      // 2. Fetch all products
      const resProj = await fetch('/api/products?allStatuses=true');
      const listed = await resProj.json();
      setAllProducts(listed || []);

      // Filter lists for homepage spotlights
      setUrgentProducts(listed.filter((p: Product) => p.urgent && p.status === '販售中'));
      setGraduationSaleProducts(listed.filter((p: Product) => p.is_graduation_sale && p.status === '販售中'));

      // 3. Fetch starred list to render hearts
      const resFav = await fetch('/api/favorites');
      const favData = await resFav.json();
      setStarredIds(favData.map((p: Product) => p.product_id) || []);

      // 4. Load notification unread count
      const resNotif = await fetch('/api/notifications');
      const notifs = await resNotif.json();
      setUnreadNotificationsCount(notifs.unreadCount || 0);

      // Load Shopping Cart list from backend
      await loadCart();

      // Load testing users
      setAllUsers([
        { user_id: 1, name: '李明學', email: 'chili@ncu.edu.tw', verified: true, rating: 4.9, transaction_count: 42, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', show_full_name: false },
        { user_id: 2, name: '林建國', email: 'jianguo@ncu.edu.tw', verified: true, rating: 4.8, transaction_count: 28, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', show_full_name: false },
        { user_id: 3, name: '陳雅婷', email: 'yating@ncu.edu.tw', verified: true, rating: 4.7, transaction_count: 15, avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', show_full_name: false },
        { user_id: 4, name: '黃信宏', email: 'hsinghung@ncu.edu.tw', verified: true, rating: 4.5, transaction_count: 8, avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', show_full_name: false },
        { user_id: 5, name: '王家豪', email: 'seniorwang@ncu.edu.tw', verified: true, rating: 4.9, transaction_count: 72, avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150', show_full_name: false }
      ]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSessionChecking(false);
    }
  };

  const loadCart = async () => {
    try {
      const res = await fetch('/api/cart');
      const data = await res.json();
      setCartItems(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddToCart = async (product: Product) => {
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: product.product_id })
      });
      const data = await res.json();
      if (data.success) {
        alert('📦 已將商品成功加入個人購物車！');
        loadCart();
      } else {
        alert(data.error || '加入購物車失敗');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveFromCart = async (productId: number) => {
    try {
      const res = await fetch(`/api/cart/${productId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        loadCart();
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (activeUser) {
      setCartName(activeUser.name || '');
    }
  }, [activeUser]);

  useEffect(() => {
    loadSessionAndCatalog();
  }, []);

  // Update dynamic searches
  useEffect(() => {
    let result = [...allProducts];

    // Filter by category
    if (selectedCategory !== '全部') {
      result = result.filter(p => p.category === selectedCategory);
    }

    // Filter by keyword
    if (searchKeyword.trim()) {
      const kw = searchKeyword.toLowerCase();
      result = result.filter(
        p => p.title.toLowerCase().includes(kw) || p.description.toLowerCase().includes(kw)
      );
    }

    setFilteredProducts(result);
  }, [allProducts, selectedCategory, searchKeyword]);

  // Execute advanced queries matching Figma Filters screen (Screen 2)
  const handleApplyAdvancedFilters = async () => {
    try {
      const parts = [
        `minPrice=${filterMinPrice}`,
        `maxPrice=${filterMaxPrice}`,
        `condition=${filterCondition}`,
        `meetupLocation=${filterLocation}`,
        `isNegotiable=${filterNegotiable === 'yes' ? 'yes' : filterNegotiable === 'no' ? 'no' : 'all'}`,
        `status=${filterStatus}`,
        `sortBy=${filterSortBy}`,
        `allStatuses=true`
      ];

      if (searchKeyword.trim()) parts.push(`keyword=${searchKeyword}`);
      if (selectedCategory !== '全部') parts.push(`category=${selectedCategory}`);

      const queryUrl = `/api/products?${parts.join('&')}`;
      const res = await fetch(queryUrl);
      const data = await res.json();
      setFilteredProducts(data || []);
      setActiveTab('catalog'); // Swap to catalog with filtered items
    } catch (e) {
      console.error(e);
    }
  };

  const resetAllFilters = () => {
    setFilterMinPrice(0);
    setFilterMaxPrice(10000);
    setFilterCondition('不限');
    setFilterLocation('不限');
    setFilterNegotiable('all');
    setFilterStatus('all');
    setFilterSortBy('newest');
    setSearchKeyword('');
    setSelectedCategory('全部');
    setFilteredProducts(allProducts);
  };

  const handleToggleStar = async (productId: number) => {
    try {
      const res = await fetch('/api/favorites/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: productId }),
      });
      const data = await res.json();
      if (data.success) {
        setStarredIds((prev) =>
          prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]
        );
        // Refresh starred datasets
        const resFav = await fetch('/api/favorites');
        const favData = await resFav.json();
        setStarredIds(favData.map((p: Product) => p.product_id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Switch seller action triggers Chat Interface redirecting
  const handleContactSeller = (sellerId: number, productId: number) => {
    setChatInitialSellerId(sellerId);
    setChatInitialProductId(productId);
    setSelectedProduct(null); // Close detail overlays
    setActiveTab('chat'); // Open the chat screen instantly !
  };

  const handleUpdateProductStatus = async (productId: number, newStatus: string) => {
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus as any }),
      });
      const data = await res.json();
      if (data.success) {
        loadSessionAndCatalog();
        // Sync selected modal details instantly
        setSelectedProduct((prev) => prev ? { ...prev, status: newStatus as any } : null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteProduct = async (productId: number) => {
    try {
      const res = await fetch(`/api/products/${productId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadSessionAndCatalog();
        setSelectedProduct(null);
        alert('商品已成功刪除下架。');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Swapper switch mock account logic
  const handleSwitchMockUser = async (userId: number) => {
    try {
      const selectedDevUser = allUsers.find(u => u.user_id === userId);
      if (selectedDevUser) {
        await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: selectedDevUser.email }),
        });
        loadSessionAndCatalog();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Register interactive mails flow (Figma Registration)
  const handleSendVerifyMail = async () => {
    if (!regEmail || !regEmail.includes('@')) {
      alert('請先輸入有效的學校/常用信箱！');
      return;
    }
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail }),
      });
      const data = await res.json();
      if (data.success) {
        setIsVerifying(true);
        setSentCode(data.code);
        alert(`【模擬校園郵局】驗證碼已寄出！模擬驗證碼為：【${data.code}】。請將其輸入於下方。`);
      }
    } catch (e) {
      console.log(e);
    }
  };

  const handleConfirmCodeVerify = async () => {
    if (regCode === sentCode) {
      setIsRegVerified(true);
      setIsVerifying(false);
      alert('信箱驗證成功！大授「✅ 校園認證」標章。請繼續填入密碼與姓名完成註冊。');
    } else {
      alert('驗證碼不匹配、請核對！');
    }
  };

  const handleCompleteRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName || !regPassword) {
      alert('請輸入姓名與密碼！');
      return;
    }
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail,
          name: regName,
          password: regPassword,
          meetup_location: '中央大學後門',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveUser(data.user);
        setRegisterOpen(false);
        alert(`註冊認證成功！恭喜 ${data.user.name} 加入中央校園二手交易圈。`);
        loadSessionAndCatalog();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleGoogleSignIn = async (emailInput?: string, nameInput?: string, passwordInput?: string) => {
    const email = (emailInput || googleEmailInput || '').trim();
    const name = (nameInput || googleNameInput || '').trim() || email.split('@')[0];
    const password = (passwordInput || googlePasswordInput || '').trim();

    if (!email) {
      setGoogleLoginError('請輸入您的 Google 電子信箱！');
      return;
    }
    if (!email.includes('@') || email.length < 5) {
      setGoogleLoginError('電子郵件格式不正確，例如：user@gmail.com');
      return;
    }
    // Only check password when signing in with the manual Form (i.e., not a preset user click)
    if (!emailInput) {
      if (!password) {
        setGoogleLoginError('請輸入您的 Google 帳戶密碼！');
        return;
      }
      if (password.length < 6) {
        setGoogleLoginError('密碼長度不足，為保護帳戶安全，密碼必須至少為 6 位字元！');
        return;
      }
    }

    setGoogleLoginError(null);

    try {
      const res = await fetch('/api/auth/google-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name,
          password,
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
          uid: `google-uid-mock-${Date.now()}`
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveUser(data.user);
        setRegisterOpen(false);
        setGoogleEmailInput('');
        setGoogleNameInput('');
        setGooglePasswordInput('');
        loadSessionAndCatalog();
      } else {
        setGoogleLoginError(data.error || '登入失敗，請確認您的帳號或密碼是否正確！');
      }
    } catch (e) {
      console.error(e);
      setGoogleLoginError('登入發生內部錯誤，請重試！');
    }
  };

  const handleLogProfileOut = () => {
    setShowLogoutModal(true);
  };

  const confirmLogoutAction = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      console.error('Logout failed:', e);
    } finally {
      // Unconditionally clear state to force logout
      setActiveUser(null);
      setGoogleEmailInput('');
      setGooglePasswordInput('');
      setGoogleNameInput('');
      setShowLogoutModal(false);
      loadSessionAndCatalog();
    }
  };

  if (isSessionChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center font-sans animate-fade-in">
        <div className="flex flex-col items-center gap-4 text-emerald-800 animate-pulse">
          <div className="bg-emerald-700 text-white w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shadow-lg border border-emerald-600/20">
            🏫
          </div>
          <div>
            <h1 className="font-extrabold text-sm tracking-widest text-emerald-800 text-center">中大二手交易平台</h1>
            <p className="text-[10px] text-emerald-600 text-center font-mono mt-1 w-48 mx-auto">載入安全校園環境中 ...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!activeUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 font-sans relative overflow-hidden animate-fade-in animate-duration-300">
        {/* Decorative campus background elements */}
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-emerald-100 opacity-40 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-indigo-100 opacity-40 blur-3xl pointer-events-none" />

        <div className="bg-white w-full max-w-sm rounded-[32px] border border-slate-100/85 p-8 shadow-[0_24px_60px_rgba(0,0,0,0.04)] flex flex-col items-center z-10">
          
          {/* Logo element resembling Google branding layout */}
          <div className="flex flex-col items-center mb-6 text-center select-none">
            <div className="flex gap-1 items-center justify-center mb-2.5 text-[28px] font-black tracking-tight leading-none pointer-events-none">
              <span className="text-[#4285F4]">G</span>
              <span className="text-[#EA4335]">o</span>
              <span className="text-[#FBBC05]">o</span>
              <span className="text-[#4285F4]">g</span>
              <span className="text-[#34A853]">l</span>
              <span className="text-[#EA4335]">e</span>
            </div>
            <h1 className="text-lg font-black text-slate-800 tracking-tight mb-1">使用 Google 帳戶登入</h1>
            <p className="text-[11px] text-slate-400 font-bold">
              以繼續前往 <span className="font-extrabold text-emerald-700">中大二手交易市場</span>
            </p>
          </div>

          {/* Custom Google Account Sign-In Form (Embedded to bypass iframe sandbox Blocks) */}
          <div className="w-full space-y-3 mb-4.5">
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1 select-none text-left">
                Google 電子信箱
              </label>
              <input
                type="email"
                placeholder="請輸入電子郵件 (例如 @gmail.com 或校園信箱)"
                value={googleEmailInput}
                onChange={(e) => setGoogleEmailInput(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 focus:bg-white text-xs text-slate-700 font-extrabold rounded-xl transition-all outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1 select-none text-left">
                Google 帳戶密碼
              </label>
              <input
                type="password"
                placeholder="請輸入密碼"
                value={googlePasswordInput}
                onChange={(e) => setGooglePasswordInput(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 focus:bg-white text-xs text-slate-700 font-extrabold rounded-xl transition-all outline-none"
              />
            </div>

            {googleLoginError && (
              <p className="text-[9px] text-rose-600 font-extrabold bg-rose-50 px-3 py-2 rounded-xl border border-rose-100 text-left">
                ⚠️ {googleLoginError}
              </p>
            )}

            <button
              id="google-primary-login-btn"
              onClick={() => handleGoogleSignIn()}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold rounded-2xl shadow-sm hover:shadow active:scale-95 transition-all cursor-pointer text-xs border border-emerald-600/30 mt-2"
            >
              <svg className="w-4 h-4 shrink-0 bg-white p-0.5 rounded-full" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5.04c1.62 0 3.08.56 4.22 1.66l3.15-3.15C17.45 1.84 14.95 1 12 1 7.35 1 3.4 3.65 1.57 7.5l3.85 2.99C6.4 7.04 8.98 5.04 12 5.04z" />
                <path fill="#4285F4" d="M23.18 12.27c0-.75-.07-1.47-.18-2.18H12v4.13h6.27c-.27 1.41-1.07 2.61-2.27 3.41v2.84h3.67c2.14-1.97 3.51-4.87 3.51-8.2z" />
                <path fill="#FBBC05" d="M5.42 10.49a7.35 7.35 0 0 1 0-4.32L1.57 3.18A11.95 11.95 0 0 0 0 12c0 3.24.8 6.29 2.22 8.95l3.83-2.98a7.29 7.29 0 0 1-.63-7.48z" />
                <path fill="#34A853" d="M12 23c3.24 0 5.96-1.08 7.95-2.91l-3.67-2.84c-1.02.68-2.33 1.09-4.28 1.09-3.02 0-5.6-2-6.51-4.7l-3.83 2.98C3.4 20.35 7.35 23 12 23z" />
              </svg>
              <span>登入此 Google 帳號</span>
            </button>
          </div>

          <p className="text-[9px] text-slate-300 select-none mt-5 text-center leading-normal">
            此為中央校園安全防護環境。<br />
            任何登入狀態皆依據校園學術規範保護。
          </p>

        </div>
      </div>
    );
  }

  return (
    <div id="campus-app-root" className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      
      {/* 1. Header Branded Navigation (Campus UI styling) */}
      <header className="sticky top-0 z-40 bg-emerald-700 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          
          {/* Brand log */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => { setActiveTab('home'); resetAllFilters(); }}>
              <div className="bg-white p-1.5 rounded-xl shadow-inner text-emerald-700 font-black text-xs">
                🏫 NCU
              </div>
              <div>
                <h1 className="font-black text-sm md:text-base tracking-wide flex items-center gap-1.5 font-sans">
                  中大二手交易平台
                  <span className="text-[10px] bg-emerald-600/60 py-0.5 px-2 rounded font-medium border border-emerald-500/30">
                    校園限定
                  </span>
                </h1>
                <p className="text-[9px] text-emerald-100 font-mono tracking-tight">
                  Campus Second-hand Market · Verified & Safe
                </p>
              </div>
            </div>

            {/* Notification and upload trigger icons right header */}
            <div className="flex items-center gap-3.5 md:hidden">
              <button
                id="header-notif-btn"
                onClick={() => { setActiveTab('profile'); }}
                className="relative p-1.5 text-emerald-100 hover:text-white transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-0 right-0 bg-rose-500 text-white font-bold text-[8px] px-1 py-0.1 rounded-full animate-bounce">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Quick Search and publish Actions bar */}
          <div className="flex items-center gap-2">
            <div className="bg-emerald-850/60 rounded-xl px-3 py-1.5 flex items-center gap-2 w-full md:w-56 focus-within:bg-emerald-900 transition-all border border-emerald-600/30">
              <Search className="w-4 h-4 text-emerald-200 shrink-0" />
              <input
                id="app-keyword-search"
                type="text"
                placeholder="搜尋教科書、電子產品、腳踏車..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="bg-transparent border-0 text-[11px] text-white focus:outline-none focus:ring-0 w-full placeholder-emerald-200/50 fill-none"
              />
            </div>

            <button
              id="header-upload-tab-btn"
              onClick={() => setActiveTab('upload')}
              className="bg-white hover:bg-emerald-50 text-emerald-800 font-extrabold text-[11px] px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>智能上架</span>
            </button>

            {/* Toggle standard school registration modal */}
            {!activeUser?.verified && (
              <button
                id="activate-verify-btn"
                onClick={() => setRegisterOpen(true)}
                className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-[11px] px-3 py-1.5 rounded-xl flex items-center gap-1.5 shrink-0 transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                <span>校園驗證</span>
              </button>
            )}

            {activeUser && (
              <div className="flex items-center gap-2 bg-emerald-800/40 border border-emerald-600/30 pl-2 pr-1.5 py-1 rounded-xl">
                <img
                  src={activeUser.avatar}
                  alt={activeUser.name}
                  className="w-4.5 h-4.5 rounded-full object-cover ring-1 ring-emerald-500/50 shrink-0"
                  referrerPolicy="no-referrer"
                />
                <span className="text-[10px] font-bold text-white max-w-[65px] truncate select-none hidden sm:inline">{activeUser.name}</span>
                <button
                  id="header-logout-btn"
                  onClick={handleLogProfileOut}
                  className="text-emerald-100 hover:text-white px-2 py-0.5 hover:bg-emerald-600/30 rounded-lg transition-all cursor-pointer text-[10px] font-black border border-emerald-500/20 active:scale-[0.97]"
                >
                  登出
                </button>
              </div>
            )}
          </div>

        </div>

        {/* Global Tab selections bottom rail */}
        <div className="max-w-7xl mx-auto px-4 flex justify-around md:justify-center md:gap-8 border-t border-emerald-600/20 pt-2 text-[11px] font-bold text-emerald-100">
          <button
            id="tab-home"
            onClick={() => { setActiveTab('home'); resetAllFilters(); }}
            className={`pb-1.5 px-2 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'home' ? 'text-white border-white scale-105' : 'border-transparent hover:text-emerald-50'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>首頁 (Home)</span>
          </button>

          <button
            id="tab-catalog"
            onClick={() => setActiveTab('catalog')}
            className={`pb-1.5 px-2 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'catalog' ? 'text-white border-white scale-105' : 'border-transparent hover:text-emerald-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>分類篩選 (Filter)</span>
          </button>

          <button
            id="tab-upload"
            onClick={() => setActiveTab('upload')}
            className={`pb-1.5 px-2 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'upload' ? 'text-white border-white scale-105' : 'border-transparent hover:text-emerald-50'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>智能刊登 (Post)</span>
          </button>

          <button
            id="tab-chat"
            onClick={() => {
              // Reset chat context to normal contact lists
              setChatInitialProductId(undefined);
              setChatInitialSellerId(undefined);
              setActiveTab('chat');
            }}
            className={`pb-1.5 px-2 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'chat' ? 'text-white border-white scale-105' : 'border-transparent hover:text-emerald-50'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>即時聊聊 (Chat)</span>
          </button>

          <button
            id="tab-cart"
            onClick={() => setActiveTab('cart')}
            className={`pb-1.5 px-2 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer relative ${
              activeTab === 'cart' ? 'text-white border-white scale-105' : 'border-transparent hover:text-emerald-50'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>校園購物車 (Cart)</span>
            {cartItems.length > 0 && (
              <span className="absolute -top-1 -right-2 bg-amber-500 text-slate-900 text-[10px] w-4.5 h-4.5 font-black rounded-full flex items-center justify-center animate-bounce">
                {cartItems.length}
              </span>
            )}
          </button>

          <button
            id="tab-profile"
            onClick={() => setActiveTab('profile')}
            className={`pb-1.5 px-2 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'profile' ? 'text-white border-white scale-105' : 'border-transparent hover:text-emerald-50'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>個人管理 (Profile)</span>
          </button>
        </div>
      </header>

      {/* 2. Main interactive Page context depending on activeTab */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 py-6">

        {/* ==================== HOME TAB ==================== */}
        {activeTab === 'home' && (
          <div className="space-y-6 animate-fade-in">
            
            {/* Bento block: Double grid banner with quick stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Left 2 cols: Graduation Clearance Zone custom card banner (Screen 11 / 1 spec) */}
              <div
                id="graduation-clearance-banner"
                onClick={() => {
                  setSelectedCategory('全部');
                  // Trigger graduation items query
                  fetch('/api/products?isGraduationSale=true&allStatuses=true')
                    .then(r => r.json())
                    .then(data => {
                      setFilteredProducts(data || []);
                      setActiveTab('catalog');
                    });
                }}
                className="md:col-span-2 relative bg-gradient-to-r from-emerald-800 to-indigo-900 rounded-3xl p-6 text-white overflow-hidden shadow-lg cursor-pointer group flex flex-col justify-between min-h-[160px]"
              >
                {/* Visual decoration items */}
                <div className="absolute -right-6 -bottom-6 opacity-10 scale-150 rotate-12 transition-transform duration-500 group-hover:scale-175">
                  <GraduationCap className="w-44 h-44" />
                </div>
                
                <div>
                  <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-2.5 py-0.5 rounded-full tracking-wider uppercase">
                    🎓 大四畢業限定 · 快速出清特惠
                  </span>
                  <h2 className="text-xl font-bold mt-2.5 leading-snug tracking-tight">
                    畢業出清專區 Graduation Clearance
                  </h2>
                  <p className="text-xs text-emerald-100 mt-1 max-w-md">
                    學長姐帶不走的頂級高CP值好物！木質大衣櫃、MacBook 文書神機、冷氣電風扇、上課必備微積分教科書便宜下殺，手慢無！
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-1 text-[11px] font-bold text-amber-300">
                  <span>立即進場淘寶學長姐留下的好物</span>
                  <ArrowRight className="w-4.5 h-4.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Right Col: Active User verification metrics block */}
              <div className="bg-white border border-slate-100 rounded-3xl p-5 flex flex-col justify-between shadow-xs">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">校園信賴防線</h3>
                  <div className="flex items-center gap-2 mt-2">
                    <img
                      src={activeUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                      alt={activeUser?.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <p className="font-extrabold text-slate-800 text-xs">{activeUser?.name || '李明學'}</p>
                      <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 rounded flex items-center gap-0.5 mt-0.5">
                        <Check className="w-3 h-3" />
                        NCU 雙信箱認證
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-normal mt-3">
                    限定在校生及畢業校友登入使用。每筆面交均受系統星等考核與即時訊息記錄保障！
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-50 flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">目前平台安全交易</span>
                  <span className="font-bold text-emerald-600">★ 4.9 極高分</span>
                </div>
              </div>

            </div>

            {/* Quick Category sliders */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest text-center md:text-left">熱門分類篩選</h3>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none justify-start md:justify-center">
                {['全部', ...categoriesList].map((cat) => {
                  const isSelected = selectedCategory === cat;
                  
                  // Lucide icons mapper
                  const getIcon = (c: string) => {
                    switch (c) {
                      case '電子產品': return <Laptop className="w-4 h-4" />;
                      case '教科書': return <BookOpen className="w-4 h-4" />;
                      case '生活用品': return <Utensils className="w-4 h-4" />;
                      default: return <Home className="w-4 h-4" />;
                    }
                  };

                  return (
                    <button
                      id={`home-category-${cat}`}
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setActiveTab('catalog');
                      }}
                      className={`py-2 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer shadow-3xs border ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-600/10'
                          : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-150'
                      }`}
                    >
                      {getIcon(cat)}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Core Row Section 1: Urgent sales 🔥 (Screen 1 & spec) */}
            {urgentProducts.length > 0 && (
              <div className="space-y-3 pb-2 border-b border-slate-100">
                <div className="flex justify-between items-baseline">
                  <h3 className="text-sm font-black text-rose-600 flex items-center gap-1.5 tracking-tight uppercase">
                    <Flame className="w-5 h-5 text-rose-500 fill-rose-500 shrink-0" />
                    校友大四急售商品 🔥 (Urgent Bargains)
                  </h3>
                  <span className="text-[10px] text-slate-400">畢業學長姐忍痛割愛下殺中</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {urgentProducts.slice(0, 4).map((p) => (
                    <ProductCard
                      key={p.product_id}
                      product={p}
                      isStarred={starredIds.includes(p.product_id)}
                      onToggleStar={async (id, e) => {
                        e.stopPropagation();
                        handleToggleStar(id);
                      }}
                      onClick={setSelectedProduct}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Core Row Section 2: Recent standard Listings */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-tight">
                  <Sparkles className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                  最新上架好物 (All Campus Listings)
                </h3>
                <span className="text-[10px] text-slate-400">即時更新校內最新面交</span>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="text-center py-20 text-slate-400 space-y-2 max-w-md mx-auto">
                  <BadgeAlert className="w-12 h-12 text-slate-200 mx-auto" />
                  <p className="text-xs font-bold">找不到符合「{searchKeyword}」條件的在校產品</p>
                  <p className="text-[10px]">不妨縮減關鍵字字眼，或是清除熱門分類再試一次</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {filteredProducts.map((p) => (
                    <ProductCard
                      key={p.product_id}
                      product={p}
                      isStarred={starredIds.includes(p.product_id)}
                      onToggleStar={async (id, e) => {
                        e.stopPropagation();
                        handleToggleStar(id);
                      }}
                      onClick={setSelectedProduct}
                    />
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* ==================== CATALOG & FILTER TAB (Figma Screen 2) ==================== */}
        {activeTab === 'catalog' && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Left hand Advanced Filter Matrix box */}
              <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-xs space-y-5 h-fit shrink-0">
                <div className="flex justify-between items-center pb-2 border-b border-slate-50">
                  <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-widest">
                    進階篩選條件 (Advanced Filters)
                  </h3>
                  <button
                    id="reset-filters-btn"
                    onClick={resetAllFilters}
                    className="p-1 px-1.5 rounded-lg text-slate-400 hover:bg-slate-50 font-medium text-[10px] border border-slate-100 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>清除</span>
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Category dropdown */}
                  <div className="space-y-1.5">
                    <label className="text-slate-500 font-bold block">商品分類</label>
                    <select
                      id="filter-category-select"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full bg-slate-50 py-2 px-3 rounded-lg text-slate-700"
                    >
                      <option value="全部">全部 (All Category)</option>
                      {categoriesList.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  {/* Pricing Matrix */}
                  <div className="space-y-1.5">
                    <label className="text-slate-500 font-bold block">價格區間 (NTD)</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="filter-min-price"
                        type="number"
                        placeholder="最低"
                        value={filterMinPrice || ''}
                        onChange={(e) => setFilterMinPrice(e.target.value ? parseInt(e.target.value) : 0)}
                        className="bg-slate-50 py-1.5 px-3 rounded-lg text-xs"
                      />
                      <input
                        id="filter-max-price"
                        type="number"
                        placeholder="最高"
                        value={filterMaxPrice || ''}
                        onChange={(e) => setFilterMaxPrice(e.target.value ? parseInt(e.target.value) : 10000)}
                        className="bg-slate-50 py-1.5 px-3 rounded-lg text-xs"
                      />
                    </div>
                  </div>

                  {/* Conditions pills */}
                  <div className="space-y-1.5">
                    <label className="text-slate-500 font-bold block">新舊程度</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {['不限', '全新', '九成新', '八成新以下'].map((cond) => {
                        const isSel = filterCondition === cond;
                        return (
                          <button
                            id={`filter-cond-${cond}`}
                            key={cond}
                            type="button"
                            onClick={() => setFilterCondition(cond as any)}
                            className={`py-1.5 rounded-lg text-center font-medium font-sans ${
                              isSel ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-600'
                            }`}
                          >
                            {cond}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Campus location shortcuts */}
                  <div className="space-y-1.5">
                    <label className="text-slate-500 font-bold block">指定校內面交地</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {['不限', '宵夜街', '女十四宿舍', '管院', '文學院', '中央大學後門'].map((loc) => {
                        const isSel = filterLocation === loc;
                        return (
                          <button
                            id={`filter-loc-${loc}`}
                            key={loc}
                            type="button"
                            onClick={() => setFilterLocation(loc as any)}
                            className={`py-1.5 text-[11px] rounded-lg text-center font-semibold ${
                              isSel ? 'bg-emerald-600 text-white shadow-3xs' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {loc}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Negotiability toggler */}
                  <div className="space-y-1.5">
                    <label className="text-slate-500 font-bold block">是否可與同學議價？</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { key: 'all', label: '不拘' },
                        { key: 'yes', label: '可議' },
                        { key: 'no', label: '不可' },
                      ].map((n) => {
                        const isSel = filterNegotiable === n.key;
                        return (
                          <button
                            id={`filter-nego-${n.key}`}
                            key={n.key}
                            type="button"
                            onClick={() => setFilterNegotiable(n.key as any)}
                            className={`py-1.5 rounded-lg text-center font-semibold text-[11px] ${
                              isSel ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-605'
                            }`}
                          >
                            {n.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sort rules selection */}
                  <div className="space-y-1.5 font-sans">
                    <label className="text-slate-500 font-bold block">資料排序指標</label>
                    <select
                      id="filter-sort-select"
                      value={filterSortBy}
                      onChange={(e) => setFilterSortBy(e.target.value as any)}
                      className="w-full bg-slate-50 py-2 px-3 rounded-lg text-slate-705"
                    >
                      <option value="newest">最新上架優先</option>
                      <option value="price_low">售價：低到高</option>
                      <option value="price_high">售價：高到低</option>
                      <option value="popular">瀏覽熱門指標</option>
                      <option value="urgent">急售商品優先</option>
                    </select>
                  </div>
                </div>

                <button
                  id="apply-filter-btn"
                  onClick={handleApplyAdvancedFilters}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md transition-colors cursor-pointer"
                >
                  套修設定並查詢商品 (Apply Results)
                </button>
              </div>

              {/* Right Col 2 flex grids showing matching outputs */}
              <div className="md:col-span-2 space-y-4">
                
                {/* Visual statistics sub-headers */}
                <div className="bg-white p-4 rounded-2xl border border-slate-100 flex justify-between items-center text-xs text-slate-500 shadow-3xs">
                  <div className="flex items-center gap-1.5">
                    <span className="bg-emerald-50 text-emerald-700 py-1 px-2 rounded-md font-bold text-[10px]">
                      搜尋結果
                    </span>
                    <span>共篩配找到 <strong className="text-slate-800 font-extrabold">{filteredProducts.length}</strong> 項校園二手物件</span>
                  </div>

                  {selectedCategory !== '全部' && (
                    <span className="font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
                      正在展示：{selectedCategory}
                    </span>
                  )}
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="bg-white rounded-3xl p-12 text-center text-slate-400 space-y-3 shadow-xs border border-slate-100">
                    <BadgeAlert className="w-12 h-12 text-slate-200 mx-auto" />
                    <p className="font-bold text-slate-700 text-sm">沒有任何產品能夠完美套用當前篩選</p>
                    <p className="text-xs">請嘗試調低最低售價上限、變更面交地点，或是點選右上角「清除」重設。</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    {filteredProducts.map((p) => (
                      <ProductCard
                        key={p.product_id}
                        product={p}
                        isStarred={starredIds.includes(p.product_id)}
                        onToggleStar={async (id, e) => {
                          e.stopPropagation();
                          handleToggleStar(id);
                        }}
                        onClick={setSelectedProduct}
                      />
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* ==================== AI智能化上架 PUBLISH ITEM TAB ==================== */}
        {activeTab === 'upload' && (
          <div className="animate-fade-in py-2">
            <UploadStepForm
              activeUser={activeUser || {
                user_id: 1,
                name: '李明學',
                email: 'chili@ncu.edu.tw',
                verified: true,
                rating: 4.9,
                transaction_count: 42,
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
                show_full_name: false
              }}
              onPublishSuccess={() => {
                loadSessionAndCatalog();
                setActiveTab('profile'); // Send them to listings manager success
              }}
              onNavigateHome={() => setActiveTab('home')}
            />
          </div>
        )}

        {/* ==================== LIVE INTERACTIVE CHAT TAB ==================== */}
        {activeTab === 'chat' && (
          <div className="animate-fade-in">
            <ChatInterface
              activeUser={activeUser || {
                user_id: 1,
                name: '李明學',
                email: 'chili@ncu.edu.tw',
                verified: true,
                rating: 4.9,
                transaction_count: 42,
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
                show_full_name: false
              }}
              initialProductId={chatInitialProductId}
              initialSellerId={chatInitialSellerId}
              onViewProduct={(pId) => {
                // Find and show modal details of product context
                const pr = allProducts.find(p => p.product_id === pId);
                if (pr) setSelectedProduct(pr);
              }}
            />
          </div>
        )}

        {/* ==================== SHOPPING CART TAB ==================== */}
        {activeTab === 'cart' && (
          <div className="animate-fade-in space-y-5">
            <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-100 p-6 shadow-xl">
              {cartCheckoutSuccess ? (
                /* Successful purchase card */
                <div className="py-12 text-center space-y-6 max-w-md mx-auto">
                  <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-3xl mx-auto animate-bounce">
                    ✨
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-xl font-black text-slate-850">🎉 購物車物資結帳出貨成功！</h2>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      已為您對購物車內的所有賣家自動發起配送聯繫！系統已在【即時聊聊】中建立了對話並自動送出您的配送收件資訊，請賣主儘快為您備貨！
                    </p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 text-left text-xs space-y-1.5 text-slate-605">
                    <p className="font-bold text-slate-800 text-xs">📦 包裹訂單配送協議</p>
                    <p>● 協議配送方式：{cartDelivery === '面交' ? '校內安全面交' : '7-11 賣貨便寄送'}</p>
                    {cartDelivery === '面交' ? (
                      <p>● 面交地點：中央大學 {cartSpot}</p>
                    ) : (
                      <p>● 取貨門市：7-11 {cartStore}</p>
                    )}
                    <p>● 收件人姓名：{cartName}</p>
                    {cartPhone && <p>● 聯絡電話：{cartPhone}</p>}
                  </div>
                  <button
                    onClick={() => {
                      setCartCheckoutSuccess(false);
                      loadSessionAndCatalog();
                      setActiveTab('chat');
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-3 rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    前往即時聊聊，確認出貨安排
                  </button>
                </div>
              ) : cartItems.length === 0 ? (
                /* Empty Cart screen */
                <div className="py-16 text-center space-y-5 animate-fade-in">
                  <div className="text-6xl animate-pulse">🛒</div>
                  <div>
                    <h3 className="text-base font-black text-slate-850">您的購物車目前是空的</h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                      快去「首頁」或「分類篩選」看看學長姐、同學出售的超值二手原文書、電腦配件、生活用品吧！
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('home')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 px-6 rounded-xl shadow-md cursor-pointer transition-colors"
                  >
                    前往探索校園好物
                  </button>
                </div>
              ) : (
                /* Split Grid Content */
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 text-left">
                  {/* Left list of items - col span 3 */}
                  <div className="lg:col-span-3 space-y-4">
                    <div className="flex justify-between items-center pb-3 border-b">
                      <h2 className="text-base font-black text-slate-800 flex items-center gap-1.5">
                        <ShoppingCart className="w-4 h-4 text-emerald-600" />
                        購物車清單 ({cartItems.length} 件商品)
                      </h2>
                      <button
                        onClick={async () => {
                          if (confirm('確定要清空購物車所有物資嗎？')) {
                            for (const item of cartItems) {
                              await fetch(`/api/cart/${item.product_id}`, { method: 'DELETE' });
                            }
                            loadCart();
                          }
                        }}
                        className="text-xs text-rose-500 hover:text-rose-700 font-bold"
                      >
                        清空暫存車
                      </button>
                    </div>

                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {cartItems.map((item) => (
                        <div key={item.product_id} className="bg-slate-50/70 p-3 rounded-2xl border border-slate-100 flex gap-3 hover:bg-slate-50 transition-colors">
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-16 h-16 object-cover rounded-xl shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="flex-grow flex flex-col justify-between py-0.5">
                            <div>
                              <div className="flex justify-between items-start">
                                <h4 className="text-xs font-black text-slate-850 line-clamp-1">{item.title}</h4>
                                <button
                                  onClick={() => handleRemoveFromCart(item.product_id)}
                                  className="text-slate-400 hover:text-rose-500 text-xs font-bold px-1 text-[10px]"
                                  title="移出購物車"
                                >
                                  移出
                                </button>
                              </div>
                              <span className="text-[9px] bg-slate-100 text-slate-500 py-0.5 px-1.5 rounded font-semibold">{item.category}</span>
                            </div>

                            <div className="flex justify-between items-center mt-2">
                              <span className="text-xs font-black text-rose-600">${item.price.toLocaleString()} 元</span>
                              <span className="text-[10px] text-slate-400">賣家：{item.seller_name}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right Payment checkout options - col span 2 */}
                  <div className="lg:col-span-2 bg-slate-50/50 p-4 rounded-2xl border border-slate-150 space-y-4">
                    <h3 className="text-xs font-bold text-slate-700 border-b pb-2">結帳與配送確認</h3>
                    
                    {/* Delivery toggle */}
                    <div className="grid grid-cols-2 gap-2 text-center text-xs">
                      <button
                        onClick={() => setCartDelivery('面交')}
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                          cartDelivery === '面交'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-500 font-bold'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        <MapPin className="w-4 h-4 text-emerald-500" />
                        <span>校內安全面交</span>
                      </button>
                      <button
                        onClick={() => setCartDelivery('寄送')}
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                          cartDelivery === '寄送'
                            ? 'bg-emerald-50 text-indigo-700 border-emerald-500 font-bold'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        <Truck className="w-4 h-4 text-indigo-500" />
                        <span>賣貨便寄件</span>
                      </button>
                    </div>

                    {cartDelivery === '面交' ? (
                      <div className="space-y-3 text-xs bg-white p-3 rounded-xl border border-slate-100">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">中大面交據點</label>
                          <select
                            value={cartSpot}
                            onChange={(e) => setCartSpot(e.target.value)}
                            className="bg-slate-50 w-full px-2.5 py-2 rounded-lg border focus:outline-none"
                          >
                            <option value="中央大學後門">中央大學後門</option>
                            <option value="宵夜街">宵夜街</option>
                            <option value="女十四宿舍">女十四宿舍</option>
                            <option value="管院">管院</option>
                            <option value="文學院">文學院</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">您的學名稱呼</label>
                          <input
                            type="text"
                            value={cartName}
                            onChange={(e) => setCartName(e.target.value)}
                            placeholder="例：陳同學"
                            className="bg-slate-50 w-full px-2.5 py-2 rounded-lg border focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3.5 text-xs bg-white p-3 rounded-xl border border-slate-100">
                        <div className="bg-indigo-50/40 p-2.5 rounded-lg border border-indigo-150 text-[10px] text-slate-600 leading-normal">
                          💡 <b>7-11 賣貨便寄送說明：</b> 運費約 35-60 元，貨到付款。系統會為您將收件細節自動傳給對應的同學。
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">中文姓名</label>
                          <input
                            type="text"
                            value={cartName}
                            onChange={(e) => setCartName(e.target.value)}
                            placeholder="請填身分證上的姓名"
                            className="bg-slate-50 w-full px-2.5 py-2 rounded-lg border focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">行動電話</label>
                          <input
                            type="text"
                            value={cartPhone}
                            onChange={(e) => setCartPhone(e.target.value)}
                            placeholder="例：0912345678"
                            className="bg-slate-50 w-full px-2.5 py-2 rounded-lg border focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">取件 7-11 門市</label>
                          <input
                            type="text"
                            value={cartStore}
                            onChange={(e) => setCartStore(e.target.value)}
                            placeholder="例：中大門市 或 店號 181345"
                            className="bg-slate-50 w-full px-2.5 py-2 rounded-lg border focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Cost summary block */}
                    <div className="border-t pt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-500">
                        <span>物資商品小計：</span>
                        <span>${cartItems.reduce((acc, curr) => acc + curr.price, 0).toLocaleString()} 元</span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>配送手續物資費：</span>
                        <span>{cartDelivery === '面交' ? '免運費 $0' : '到店付運費 $35~60'}</span>
                      </div>
                      <div className="flex justify-between text-slate-800 font-extrabold text-sm border-t border-dashed pt-2">
                        <span>應付總額（到付）：</span>
                        <span className="text-rose-600">${cartItems.reduce((acc, curr) => acc + curr.price, 0).toLocaleString()} 元</span>
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        if (!cartName.trim()) {
                          alert('請輸入收件人姓名/稱呼！');
                          return;
                        }
                        if (cartDelivery === '寄送') {
                          if (!cartPhone.trim()) {
                            alert('請輸入聯絡手機數字！');
                            return;
                          }
                          if (!cartStore.trim()) {
                            alert('請輸入 7-11 取件門市！');
                            return;
                          }
                        }

                        setCartIsSubmitting(true);
                        try {
                          const finalSpot = cartDelivery === '面交' ? `中大安全面交據點 (${cartSpot})` : `7-11 賣貨便寄送 [門市: ${cartStore}]`;
                          const res = await fetch('/api/cart/checkout', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              product_ids: cartItems.map(p => p.product_id),
                              deliveryMethod: cartDelivery === '面交' ? '校內安全面交' : '7-11 賣貨便寄送',
                              location: finalSpot,
                              recipientName: cartName,
                              recipientPhone: cartPhone || undefined,
                              myshipStoreName: cartStore
                            })
                          });
                          const data = await res.json();
                          if (data.success) {
                            setCartCheckoutSuccess(true);
                          } else {
                            alert(data.error || '結帳發生問題！');
                          }
                        } catch (err) {
                          console.error(err);
                        } finally {
                          setCartIsSubmitting(false);
                        }
                      }}
                      disabled={cartIsSubmitting}
                      className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs py-3 rounded-xl transition-all shadow-md active:scale-95 disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {cartIsSubmitting ? '正在安全發送與賣主聯絡中...' : '確認送出訂單並結帳'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== PERSONAL PROFILE & HISTORIES TAB ==================== */}
        {activeTab === 'profile' && (
          <div className="animate-fade-in">
            <ProfilePanel
              activeUser={activeUser || {
                user_id: 1,
                name: '李明學',
                email: 'chili@ncu.edu.tw',
                verified: true,
                rating: 4.9,
                transaction_count: 42,
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
                show_full_name: false
              }}
              allUsers={allUsers}
              onLogout={handleLogProfileOut}
              onSelectProduct={setSelectedProduct}
              onSwitchUser={handleSwitchMockUser}
            />
          </div>
        )}

      </main>

      {/* 3. Static Sticky Mobile Bar Navigation (Figma Spec matching user convenience) */}
      <footer className="md:hidden sticky bottom-0 bg-white border-t border-slate-100 p-2.5 flex justify-around items-center text-[10px] text-slate-400 font-bold z-40 shadow-[0_-4px_16px_rgba(0,0,0,0.03)] selection:bg-transparent">
        <button
          id="mobile-tab-home"
          onClick={() => { setActiveTab('home'); resetAllFilters(); }}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'home' ? 'text-emerald-700' : 'hover:text-slate-650'}`}
        >
          <Home className="w-5 h-5" />
          <span>首頁</span>
        </button>

        <button
          id="mobile-tab-catalog"
          onClick={() => setActiveTab('catalog')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'catalog' ? 'text-emerald-700' : 'hover:text-slate-650'}`}
        >
          <SlidersHorizontal className="w-5 h-5" />
          <span>分類篩選</span>
        </button>

        <button
          id="mobile-tab-upload"
          onClick={() => setActiveTab('upload')}
          className="relative -top-5 w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/25 active:scale-90 transition-transform cursor-pointer font-bold shrink-0 text-xs"
        >
          <PlusCircle className="w-6 h-6" />
        </button>

        <button
          id="mobile-tab-cart"
          onClick={() => setActiveTab('cart')}
          className={`relative flex flex-col items-center gap-1 transition-all ${activeTab === 'cart' ? 'text-emerald-700' : 'hover:text-slate-650'}`}
        >
          <ShoppingCart className="w-5 h-5" />
          <span>購物車</span>
          {cartItems.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-amber-500 text-slate-900 text-[8px] font-black w-4 h-4 rounded-full flex items-center justify-center animate-bounce">
              {cartItems.length}
            </span>
          )}
        </button>

        <button
          id="mobile-tab-chat"
          onClick={() => {
            setChatInitialProductId(undefined);
            setChatInitialSellerId(undefined);
            setActiveTab('chat');
          }}
          className={`relative flex flex-col items-center gap-1 transition-all ${activeTab === 'chat' ? 'text-emerald-700' : 'hover:text-slate-650'}`}
        >
          <MessageCircle className="w-5 h-5" />
          <span>即時聊聊</span>
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-0 right-1 w-2 h-2 bg-rose-500 rounded-full animate-ping" />
          )}
        </button>

        <button
          id="mobile-tab-profile"
          onClick={() => setActiveTab('profile')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'profile' ? 'text-emerald-700' : 'hover:text-slate-650'}`}
        >
          <UserIcon className="w-5 h-5" />
          <span>個人中心</span>
        </button>
      </footer>

      {/* 4. MODAL: Product Details Slide-up Overlays */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          activeUser={activeUser || {
            user_id: 1,
            name: '李明學',
            email: 'chili@ncu.edu.tw',
            verified: true,
            rating: 4.9,
            transaction_count: 42,
            avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
            show_full_name: false
          }}
          onClose={() => setSelectedProduct(null)}
          isStarred={starredIds.includes(selectedProduct.product_id)}
          onToggleStar={handleToggleStar}
          onContactSeller={handleContactSeller}
          onUpdateStatus={handleUpdateProductStatus}
          onDeleteProduct={handleDeleteProduct}
          onAddToCart={handleAddToCart}
          isInCart={cartItems.some(item => item.product_id === selectedProduct.product_id)}
          onPurchaseSuccess={() => {
            loadSessionAndCatalog();
            loadCart();
            setTimeout(() => {
              setActiveTab('chat');
            }, 300);
          }}
        />
      )}

      {/* 5. MODAL: Verification details Setup Form (Figma Campus Enrollment Email auth) */}
      {registerOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-50 space-y-4 animate-scale-up">
            <div className="flex justify-between items-center pb-2 border-b border-slate-50">
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                <span>✅</span>
                <span>學生雙重信箱認證驗證流程</span>
              </h3>
              <button
                id="close-register-btn"
                onClick={() => setRegisterOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-50 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-[10px] text-slate-400 leading-normal">
              本系統限定中央大學在校生及友校大學成員使用。填入學校學術 Email 即可免費寄送確認碼：
            </p>

            <div className="pt-1 pb-1">
              <button
                id="google-signin-btn"
                onClick={handleGoogleSignIn}
                type="button"
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-extrabold rounded-2xl border border-slate-200 shadow-xs active:scale-95 transition-all cursor-pointer text-xs"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#EA4335" d="M12 5.04c1.62 0 3.08.56 4.22 1.66l3.15-3.15C17.45 1.84 14.95 1 12 1 7.35 1 3.4 3.65 1.57 7.5l3.85 2.99C6.4 7.04 8.98 5.04 12 5.04z" />
                  <path fill="#4285F4" d="M23.18 12.27c0-.75-.07-1.47-.18-2.18H12v4.13h6.27c-.27 1.41-1.07 2.61-2.27 3.41v2.84h3.67c2.14-1.97 3.51-4.87 3.51-8.2z" />
                  <path fill="#FBBC05" d="M5.42 10.49a7.35 7.35 0 0 1 0-4.32L1.57 3.18A11.95 11.95 0 0 0 0 12c0 3.24.8 6.29 2.22 8.95l3.83-2.98a7.29 7.29 0 0 1-.63-7.48z" />
                  <path fill="#34A853" d="M12 23c3.24 0 5.96-1.08 7.95-2.91l-3.67-2.84c-1.02.68-2.33 1.09-4.28 1.09-3.02 0-5.6-2-6.51-4.7l-3.83 2.98C3.4 20.35 7.35 23 12 23z" />
                </svg>
                <span>使用 Google 帳號快速登入 / 註冊</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[9px] text-slate-300">
              <div className="h-[1px] bg-slate-100 flex-grow" />
              <span>或使用學校信箱驗證</span>
              <div className="h-[1px] bg-slate-100 flex-grow" />
            </div>

            <form onSubmit={handleCompleteRegister} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="text-slate-500 font-semibold block">1. 填寫學校學術信箱 (Email)</label>
                <div className="flex gap-1.5">
                  <input
                    id="register-email-input"
                    type="email"
                    placeholder="例如：student@ncu.edu.tw"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    disabled={isRegVerified}
                    className="flex-grow bg-slate-50 px-3 py-2 rounded-xl focus:outline-none"
                  />
                  <button
                    id="register-verify-send-btn"
                    type="button"
                    onClick={handleSendVerifyMail}
                    disabled={isRegVerified}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-black px-2 py-2 rounded-xl scale-95 transition-all text-[11px] shrink-0"
                  >
                    發送驗證碼
                  </button>
                </div>
              </div>

              {/* Verify input trigger code */}
              {isVerifying && (
                <div className="space-y-1 bg-amber-50/50 p-3 rounded-xl border border-amber-200/50 animate-fade-in">
                  <label className="text-slate-600 font-semibold block">輸入模擬收件信箱驗證碼</label>
                  <div className="flex gap-2">
                    <input
                      id="register-code-input"
                      type="text"
                      placeholder="驗證碼"
                      value={regCode}
                      onChange={(e) => setRegCode(e.target.value)}
                      className="bg-white border text-center font-bold px-3 py-1.5 rounded-lg w-28 focus:outline-none"
                    />
                    <button
                      id="register-confirm-code-btn"
                      type="button"
                      onClick={handleConfirmCodeVerify}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs"
                    >
                      驗證碼確認
                    </button>
                  </div>
                </div>
              )}

              {/* Complete register params if verified success */}
              {isRegVerified && (
                <div className="space-y-3 animate-fade-in border-t border-slate-50 pt-2.5">
                  <div className="space-y-1">
                    <label className="text-slate-500 font-semibold block">2. 填寫註冊姓名與稱呼</label>
                    <input
                      id="register-name-input"
                      type="text"
                      placeholder="例如：陳大明"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                      className="w-full bg-slate-50 px-3 py-2 rounded-xl focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-500 font-semibold block">3. 填寫密碼</label>
                    <input
                      id="register-password-input"
                      type="password"
                      placeholder="設定高強度密碼"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                      className="w-full bg-slate-50 px-3 py-2 rounded-xl focus:outline-none"
                    />
                  </div>

                  <button
                    id="register-complete-submit-btn"
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl shadow-md cursor-pointer"
                  >
                    確認完成註冊登入
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* 4. Custom Logout Confirmation Dialog (Iframe Safe overlay) */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-[9999] animate-fade-in animate-duration-200">
          <div className="bg-white w-full max-w-sm rounded-[24px] border border-slate-100 p-6 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="bg-rose-50 text-rose-600 w-12 h-12 rounded-2xl flex items-center justify-center text-xl mb-4 border border-rose-100">
                🚪
              </div>
              <h3 className="text-base font-black text-slate-800 tracking-tight mb-2">
                確定要登出並關閉工作階段嗎？
              </h3>
              <p className="text-xs text-slate-500 font-bold leading-relaxed mb-6">
                您將安全登出本系統，並返回至 Google 帳戶登入與選擇畫面。
              </p>
              
              <div className="flex gap-3 w-full">
                <button
                  id="logout-cancel-btn"
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 py-2.5 bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-500 font-extrabold rounded-xl text-xs border border-slate-200/50 transition-all cursor-pointer"
                >
                  取消
                </button>
                <button
                  id="logout-confirm-btn"
                  onClick={confirmLogoutAction}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-extrabold rounded-xl text-xs transition-all shadow-md hover:shadow-lg cursor-pointer"
                >
                  確定登出
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
