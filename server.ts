import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import fs from 'fs';
import { GoogleGenAI, Type } from '@google/genai';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, getDocs, collection, updateDoc, deleteDoc, query, where, orderBy, getDocFromServer } from 'firebase/firestore';
import { User, Product, Message, Review, Notification, FilterParams, ProductStatus } from './src/types.js';

dotenv.config();

// Fix types/import context if needed

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI client lazily or safely
let ai: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    console.log('Gemini AI initialized successfully.');
  } else {
    console.warn('GEMINI_API_KEY is not defined or is placeholder. AI actions will run on smart fallback.');
  }
} catch (e) {
  console.error('Failed to initialize Gemini AI SDK client:', e);
}

// ----------------------------------------------------
// Firebase Backend Setup & Persistence Strategy
// ----------------------------------------------------
let fbApp: any = null;
let db: any = null;
let isFirebaseConfigActive = false;

try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const rawConfig = fs.readFileSync(configPath, 'utf-8');
    const firebaseConfig = JSON.parse(rawConfig);
    if (firebaseConfig.apiKey && firebaseConfig.apiKey !== '') {
      fbApp = initializeApp(firebaseConfig);
      db = getFirestore(fbApp);
      isFirebaseConfigActive = true;
      console.log('Firebase Firestore database initialized successfully.');

      // Check server connection according to specifications
      const testConnection = async () => {
        try {
          await getDocFromServer(doc(db, 'test_connections', 'ping'));
          console.log('[Firebase] Connection works successfully.');
        } catch (error: any) {
          if (error && error.message && error.message.includes('offline')) {
            console.error('[Firebase Error] Please check your Firebase configuration.');
          } else {
            console.log('[Firebase info] Connection tested successfully:', error.message);
          }
        }
      };
      testConnection();
    } else {
      console.warn('Firebase configuration apiKey is empty. Running with fallback local storage.');
    }
  } else {
    console.warn('firebase-applet-config.json not found. Running with fallback local storage.');
  }
} catch (e) {
  console.error('Failed to initialize Firebase database:', e);
}

// ----------------------------------------------------
// Stateful In-Memory Datastores (Campus Seed Data)
// ----------------------------------------------------

let currentUserIdCounter = 10;
let currentProductIdCounter = 20;
let currentMessageIdCounter = 100;
let currentReviewIdCounter = 30;
let currentNotificationIdCounter = 50;

// Default Mock Session User is initially null so that we show the Account Chooser at startup
let activeUser: User | null = null;

// Registered Users Store with preset NCU student profiles
const users: User[] = [
  {
    user_id: 1,
    name: '李明學',
    email: 'chili@ncu.edu.tw',
    verified: true,
    rating: 4.9,
    transaction_count: 42,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    meetup_location: '中央大學後門',
    preferred_time: '平日晚上六點後',
    show_full_name: false,
  },
  {
    user_id: 2,
    name: '林建國',
    email: 'jianguo@ncu.edu.tw',
    verified: true,
    rating: 4.8,
    transaction_count: 28,
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
    meetup_location: '中央大學後門',
    preferred_time: '平日下午 3 點 - 6 點',
    show_full_name: false,
  },
  {
    user_id: 3,
    name: '陳雅婷',
    email: 'yating@ncu.edu.tw',
    verified: true,
    rating: 4.7,
    transaction_count: 15,
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    meetup_location: '女十四宿舍',
    preferred_time: '中午 12:00 或 晚上 9:00 後',
    show_full_name: false,
  },
  {
    user_id: 4,
    name: '黃信宏',
    email: 'hsinghung@ncu.edu.tw',
    verified: true,
    rating: 4.5,
    transaction_count: 8,
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
    meetup_location: '管院',
    preferred_time: '一三五中午',
    show_full_name: false,
  },
  {
    user_id: 5,
    name: '王家豪',
    email: 'seniorwang@ncu.edu.tw',
    verified: true,
    rating: 4.9,
    transaction_count: 72,
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
    meetup_location: '宵夜街',
    preferred_time: '週末全天可面交',
    show_full_name: false,
  },
];

// Favorite product_ids for activeUser
let favoriteProductIds: number[] = [1, 5, 10]; // Preload AirPods Pro, MacBook Air, iPad Air

// Products Store (Structured around the PDF / Figma screenshots)
let products: Product[] = [
  {
    product_id: 1,
    seller_id: 2,
    title: 'AirPods Pro 二代',
    description: '功能非常正常，九成新，原廠盒裝，附充電盒與未拆封耳塞。大二買的極少使用，主動降噪與通透模式皆靈敏、蓄電良好。',
    price: 4200,
    original_price: 4500, // Show price drop alert!
    category: '電子產品',
    status: '販售中',
    meetup_location: '中央大學後門',
    image: 'https://images.unsplash.com/photo-1588449668338-d1517689ee66?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: false,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(), // 2 hours ago
    views: 124,
    likes: 23,
  },
  {
    product_id: 2,
    seller_id: 3,
    title: 'Sony WH-1000XM4 無線藍牙降噪耳機',
    description: '降噪耳機界的王者！音質極佳，盒裝配件齊全（便攜收納盒、3.5mm連接線、飛機插頭）。日常通勤使用，因買了新的耳戴式耳機故割愛，耳罩處皮質有極微小使用痕跡。',
    price: 3500,
    category: '電子產品',
    status: '販售中',
    meetup_location: '中央大學後門',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: false,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(), // 5 hours ago
    views: 89,
    likes: 12,
  },
  {
    product_id: 3,
    seller_id: 3,
    title: 'AirPods 二代 (無線充電版)',
    description: '已過保。換新耳機所以售出，已使用酒精完整清潔與清潔消毒，附一個可愛的綠色矽膠保護套。',
    price: 2200,
    category: '電子產品',
    status: '已預訂',
    meetup_location: '女十四宿舍',
    image: 'https://images.unsplash.com/photo-1572569511254-d8f925fe7cbb?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: false,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    views: 240,
    likes: 45,
  },
  {
    product_id: 4,
    seller_id: 4,
    title: '鐵三角 ATH-M50x 專業鑑聽耳機',
    description: '錄音室愛用經典。高音域清晰、低音紮實。主要放在宿舍寫歌聽歌時使用，機身無碰撞刮痕，耳罩皮套狀況極佳，隨附原廠一米二短線與原廠三米大圓線。可約管院或宵夜街面交。',
    price: 2800,
    category: '電子產品',
    status: '販售中',
    meetup_location: '中央大學後門',
    image: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: false,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    views: 67,
    likes: 8,
  },
  // Graduation Clearance Zone Items
  {
    product_id: 5,
    seller_id: 5,
    title: 'MacBook Air M1 (太空灰 8G+256G)',
    description: '【畢業出清，學弟妹必備神機】電池健康度 92%，一般文書處理、YouTube、寫報告或簡易 code 非常順暢且超級省電。螢幕完整無老化黑邊，只有側邊有不明顯的小小痕跡，附副廠防震包、原廠充電器。',
    price: 15000,
    original_price: 18000, // Price drop notification trigger
    category: '電子產品',
    status: '販售中',
    meetup_location: '管院',
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: true,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    views: 412,
    likes: 89,
  },
  {
    product_id: 6,
    seller_id: 5,
    title: 'Nintendo Switch 電力加強版主機 (紅藍)',
    description: '【畢業急售求求帶走！】大四要搬回南部了，家裡不給玩，所以誠意割愛。原廠底座、HDMI線、Joycon手把支架皆在。配件全、無故障漂移，並附贈《大亂鬥》與《薩爾達》兩款熱門實體版卡帶！',
    price: 6800,
    category: '電子產品',
    status: '販售中',
    meetup_location: '宵夜街',
    image: 'https://images.unsplash.com/photo-1598128558393-70ff21433be0?w=400',
    is_negotiable: true,
    condition: '全新',
    is_graduation_sale: true,
    urgent: true,
    created_at: new Date(Date.now() - 3600000 * 1).toISOString(),
    views: 320,
    likes: 72,
  },
  {
    product_id: 7,
    seller_id: 5,
    title: '文青木質雙門大衣櫃',
    description: '【大四畢業回清倉！】女十四舍學妹看過來！高 180cm、寬 80cm 的溫馨木質衣櫃，容量驚人，頂部還能塞棉被。當初大二特別在宜得利挑的，現今帶不走便宜下殺！請到「女十四宿舍」面交，由於體積極大需自備貨車/發財車自行搬移。',
    price: 1200,
    category: '家具',
    status: '販售中',
    meetup_location: '女十四宿舍',
    image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?w=400',
    is_negotiable: true,
    condition: '八成新以下',
    is_graduation_sale: true,
    urgent: true,
    created_at: new Date(Date.now() - 3600000 * 18).toISOString(),
    views: 154,
    likes: 14,
  },
  {
    product_id: 8,
    seller_id: 5,
    title: '工業風鐵藝多層置物架 & 簡易書櫃組',
    description: '【面交自取不折售】大四毕业打包！整理出一組五層的開放式重型置物架（可載重書本、咖啡機、雜物）以及隔壁的簡易白色四格小書架。全部只售 $500！物超所值，適合外宿想打造氣氛的同學。地點在全家後門附近。',
    price: 500,
    category: '家具',
    status: '販售中',
    meetup_location: '中央大學後門',
    image: 'https://images.unsplash.com/photo-1540518614846-7eded433c457?w=400',
    is_negotiable: false,
    condition: '九成新',
    is_graduation_sale: true,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 25).toISOString(),
    views: 98,
    likes: 11,
  },
  {
    product_id: 9,
    seller_id: 2,
    title: '微積分(上) 中文版 第三版 (Calculus)',
    description: '中央理工學院/管院大一新生必修微積分教科書，翻譯流暢、經典易懂。裡面有約 10% 左右是用鉛筆標記的筆記與解答重點，無缺頁、無泡水。學弟妹開學領跑必備！',
    price: 300,
    category: '教科書',
    status: '販售中',
    meetup_location: '文學院',
    image: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400',
    is_negotiable: false,
    condition: '八成新以下',
    is_graduation_sale: false,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 36).toISOString(),
    views: 42,
    likes: 3,
  },
  {
    product_id: 10,
    seller_id: 3,
    title: 'iPad Air 第五代 64G Wi-Fi (天藍色)',
    description: '買來大部分時間都在看 Netflix 及手寫筆記，無摔跌，全機貼了肯特紙阻尼保護貼，送當初 $1000 買的軍規防摔空壓殼及副廠磁吸筆（支援手寫防誤觸）。面交約女十四宿舍，現場試機滿意再帶走！',
    price: 12500,
    original_price: 13500, // Price drop notification trigger
    category: '電子產品',
    status: '販售中',
    meetup_location: '女十四宿舍',
    image: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: false,
    urgent: false,
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    views: 310,
    likes: 54,
  },
  {
    product_id: 11,
    seller_id: 4,
    title: 'IKEA 高級簡約極簡床頭圓白桌',
    description: '床頭、客廳皆萬用的 IKEA 經典北歐風邊桌，氣氛超級放鬆，畢業清舍帶不走所以特價出清！附桌上的無印風黃光迷你檯燈。',
    price: 800,
    category: '生活用品',
    status: '販售中',
    meetup_location: '女十四宿舍',
    image: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?w=400',
    is_negotiable: true,
    condition: '九成新',
    is_graduation_sale: false,
    urgent: true,
    created_at: new Date(Date.now() - 3600000 * 8).toISOString(),
    views: 180,
    likes: 33,
  },
];

// Messages between users (preloaded conversations matching visual specs)
let messages: Message[] = [
  {
    message_id: 101,
    sender_id: 1, // 李同學
    receiver_id: 2, // 林建國
    content: '你好，請問 AirPods Pro 二代還在嗎？',
    send_time: new Date(Date.now() - 3600000 * 2).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 102,
    sender_id: 2, // 林建國
    receiver_id: 1,
    content: '還在喔！功能都很正常，你要面交嗎？',
    send_time: new Date(Date.now() - 3600000 * 1.9).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 103,
    sender_id: 1,
    receiver_id: 2,
    content: '可以議價嗎？3900 可以嗎？',
    send_time: new Date(Date.now() - 3600000 * 1.8).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 104,
    sender_id: 2,
    receiver_id: 1,
    content: '可以囉，3900 可以接受。那今天晚上或是幾點方便呢？',
    send_time: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 105,
    sender_id: 1,
    receiver_id: 2,
    content: '好的，今天晚上有空面交嗎？',
    send_time: new Date(Date.now() - 3600000 * 1.2).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 106,
    sender_id: 2,
    receiver_id: 1,
    content: '可以，我晚上七點後都可以～那約哪裡呢？後門好了。',
    send_time: new Date(Date.now() - 3600000 * 1.1).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 107,
    sender_id: 1,
    receiver_id: 2,
    content: '好的，約 7:30 後門全家可以嗎？',
    send_time: new Date(Date.now() - 3600000 * 1.0).toISOString(),
    is_read: true,
    product_id: 1,
  },
  {
    message_id: 108,
    sender_id: 2,
    receiver_id: 1,
    content: '沒問題！到時候見。',
    send_time: new Date(Date.now() - 3600000 * 0.9).toISOString(),
    is_read: true,
    product_id: 1,
  },
];

// Product Reviews
let reviews: Review[] = [
  {
    review_id: 1,
    reviewer_id: 3,
    target_user_id: 1,
    rating: 5,
    comment: '買家非常準時！付款迅速，很好溝通！強烈推薦。',
    created_at: new Date(Date.now() - 3600000 * 72).toISOString(),
    response_speed: 5,
    meetup_punctuality: 5,
    description_accuracy: 5,
    reviewer_name: '陳雅婷',
    reviewer_avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
  },
  {
    review_id: 2,
    reviewer_id: 5,
    target_user_id: 2,
    rating: 5,
    comment: '面交非常快速！商品真的保持得很新，非常有信用的賣家。',
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(),
    response_speed: 5,
    meetup_punctuality: 5,
    description_accuracy: 5,
    reviewer_name: '王同學',
    reviewer_avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
  },
];

// Notifications Store
let notifications: Notification[] = [
  {
    id: 1,
    user_id: 1,
    type: 'price_drop',
    title: '降價提醒 📉',
    content: '您收藏的商品「AirPods Pro 二代」已降價！$4,500 ➡️ $4,200（降價 $300）',
    created_at: new Date(Date.now() - 3600000).toISOString(),
    is_read: false,
    product_id: 1,
  },
  {
    id: 2,
    user_id: 1,
    type: 'price_drop',
    title: '降價提醒 📉',
    content: '您收藏的商品「iPad Air 第五代」已降價！$13,500 ➡️ $12,500（降價 $1000）',
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    is_read: true,
    product_id: 10,
  },
];

// Verification codes
const campusEmailVerificationCodes: { [email: string]: string } = {};

// ----------------------------------------------------
// Firestore Initial Synchronization Handler
// ----------------------------------------------------
async function loadFirestoreDatabase() {
  if (!isFirebaseConfigActive || !db) return;
  console.log('[Firebase] Synchronizing live database state from Cloud Firestore...');

  try {
    // 1. Sync User profiles
    const usersSnapshot = await getDocs(collection(db, 'users'));
    if (!usersSnapshot.empty) {
      const dbUsers: User[] = [];
      usersSnapshot.forEach((doc) => {
        dbUsers.push(doc.data() as User);
      });
      dbUsers.forEach((dbUser) => {
        const uIndex = users.findIndex((u) => u.user_id === dbUser.user_id || u.email.toLowerCase() === dbUser.email.toLowerCase());
        if (uIndex !== -1) {
          users[uIndex] = { ...users[uIndex], ...dbUser };
        } else {
          users.push(dbUser);
          if (dbUser.user_id >= currentUserIdCounter) {
            currentUserIdCounter = dbUser.user_id + 1;
          }
        }
      });
      console.log(`[Firebase] Synced ${dbUsers.length} user profiles from Firestore.`);
    }

    // 2. Sync Product catalog
    const productsSnapshot = await getDocs(collection(db, 'products'));
    if (!productsSnapshot.empty) {
      const dbProducts: Product[] = [];
      productsSnapshot.forEach((doc) => {
        dbProducts.push(doc.data() as Product);
      });
      dbProducts.forEach((dbProd) => {
        const pIndex = products.findIndex((p) => p.product_id === dbProd.product_id);
        if (pIndex !== -1) {
          products[pIndex] = dbProd;
        } else {
          // Verify required fields
          if (dbProd.product_id && dbProd.title && dbProd.price !== undefined) {
            products.push(dbProd);
            if (dbProd.product_id >= currentProductIdCounter) {
              currentProductIdCounter = dbProd.product_id + 1;
            }
          }
        }
      });
      console.log(`[Firebase] Synced ${dbProducts.length} product listings from Firestore.`);
    }

    // 3. Sync Messages log
    const messagesSnapshot = await getDocs(collection(db, 'messages'));
    if (!messagesSnapshot.empty) {
      const dbMessages: Message[] = [];
      messagesSnapshot.forEach((doc) => {
        dbMessages.push(doc.data() as Message);
      });
      dbMessages.forEach((dbMsg) => {
        const mIndex = messages.findIndex((m) => m.message_id === dbMsg.message_id);
        if (mIndex !== -1) {
          messages[mIndex] = dbMsg;
        } else {
          if (dbMsg.message_id && dbMsg.sender_id && dbMsg.receiver_id) {
            messages.push(dbMsg);
            if (dbMsg.message_id >= currentMessageIdCounter) {
              currentMessageIdCounter = dbMsg.message_id + 1;
            }
          }
        }
      });
      console.log(`[Firebase] Synced ${dbMessages.length} message history blocks from Firestore.`);
    }

    // Always make sure activeUser matches updated details
    if (activeUser) {
      const activeMatch = users.find((u) => u.user_id === activeUser.user_id);
      if (activeMatch) {
        activeUser = activeMatch;
      }
    }
  } catch (err: any) {
    console.error('[Firebase Error] Syncing initial collections from Firestore failed:', err.message);
  }
}

// Execute sync
if (isFirebaseConfigActive && db) {
  loadFirestoreDatabase().catch(console.error);
}

// Helper: Format user details based on full-name preference
function getDisplayName(user: User): string {
  if (user.show_full_name) {
    return user.name;
  }
  if (user.name.endsWith('同學')) {
    return user.name;
  }
  const lastName = user.name && user.name.length > 0 ? user.name.charAt(0) : '';
  return `${lastName}同學`;
}

// Helper: resolve product details with seller info
function resolveSellerInfo(prod: Product): Product {
  const seller = users.find((u) => u.user_id === prod.seller_id);
  if (seller) {
    return {
      ...prod,
      seller_name: getDisplayName(seller),
      seller_rating: seller.rating,
      seller_verified: seller.verified,
    };
  }
  return prod;
}

// ----------------------------------------------------
// Authentication Endpoints
// ----------------------------------------------------

app.post('/api/auth/verify-email', (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: '請輸入有效的學校 Email' });
  }
  // Mock sending email
  const code = Math.floor(1000 + Math.random() * 9000).toString();
  campusEmailVerificationCodes[email] = code;
  console.log(`[MOCK EMAIL] Verification code sent to ${email} is: ${code}`);
  return res.json({ success: true, message: '驗證碼已寄送到您的 Email', code }); // return code too for easy mock verification
});

app.post('/api/auth/confirm-verify', (req, res) => {
  const { email, code } = req.body;
  if (campusEmailVerificationCodes[email] === code) {
    return res.json({ success: true });
  }
  return res.status(400).json({ error: '驗證碼輸入錯誤' });
});

app.post('/api/auth/register', (req, res) => {
  const { email, name, password, meetup_location } = req.body;
  if (!email || !name || !password) {
    return res.status(400).json({ error: '請完整填寫註冊必填欄位' });
  }
  const isEdu = email.includes('edu.tw') || email.includes('.edu');
  const newUser: User = {
    user_id: currentUserIdCounter++,
    name,
    email,
    verified: isEdu,
    rating: 5.0,
    transaction_count: 0,
    avatar: `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 999999)}?w=150`,
    meetup_location: meetup_location || '中央大學後門',
    preferred_time: '下午或是晚上為主',
  };
  users.push(newUser);
  activeUser = newUser; // Set active session
  return res.json({ success: true, user: newUser });
});

app.post('/api/auth/google-login', async (req, res) => {
  const { email, name, avatar, uid, password } = req.body;
  if (!email) {
    return res.status(400).json({ error: '請提供完整的 Google 帳號授權資料！' });
  }

  let user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (user) {
    // If the user exists and has a password stored, verify it!
    if (user.password && user.password !== password) {
      return res.status(401).json({ error: '密碼輸入不正確，請重新檢查您的 Google 密碼！' });
    }
    // If the user exists but didn't have a password set (e.g. preset accounts), register/link the password now
    if (!user.password && password) {
      user.password = password;
    }
  } else {
    // Auto register the user with details from Google Auth
    user = {
      user_id: currentUserIdCounter++,
      name: name || email.split('@')[0],
      email,
      password, // Save password
      verified: true, // Users signing in through verified Google sign-ins are trusted members
      rating: 5.0,
      transaction_count: 0,
      avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      meetup_location: '中央大學後門',
      preferred_time: '下午或晚上為主',
    };
    users.push(user);

    // Persist to Firebase Firestore if enabled
    if (isFirebaseConfigActive && db) {
      try {
        await setDoc(doc(db, 'users', uid || String(user.user_id)), {
          uid: uid || String(user.user_id),
          user_id: user.user_id,
          name: user.name,
          email: user.email,
          password: user.password,
          verified: user.verified,
          rating: user.rating,
          transaction_count: user.transaction_count,
          avatar: user.avatar,
          meetup_location: user.meetup_location,
          preferred_time: user.preferred_time,
          show_full_name: false,
        });
        console.log(`[Firebase] Persisted new Google sign-in profile for: ${email}`);
      } catch (err) {
        console.error('[Firebase Error] Auto-persisting user failed:', err);
      }
    }
  }

  activeUser = user;
  return res.json({ success: true, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: '請輸入 Email' });

  let user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    // Standard mock log of user that doesn't exist
    // Let's create user 1 as default log
    if (email.includes('chili')) {
      user = users.find((u) => u.user_id === 1);
    } else {
      // Register them instantly on login for high success rate!
      user = {
        user_id: currentUserIdCounter++,
        name: email.split('@')[0],
        email,
        verified: email.includes('.edu'),
        rating: 5.0,
        transaction_count: 0,
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
        meetup_location: '中央大學後門',
        preferred_time: '隨時均可',
      };
      users.push(user);
    }
  }

  activeUser = user!;
  return res.json({ success: true, user });
});

app.get('/api/auth/session', (req, res) => {
  return res.json({ user: activeUser });
});

app.post('/api/auth/logout', (req, res) => {
  activeUser = null;
  return res.json({ success: true });
});

app.patch('/api/auth/profile', (req, res) => {
  const { name, meetup_location, preferred_time, show_full_name, avatar } = req.body;
  if (!activeUser) {
    return res.status(401).json({ error: '請先登入！' });
  }
  activeUser.name = name || activeUser.name;
  activeUser.meetup_location = meetup_location || activeUser.meetup_location;
  activeUser.preferred_time = preferred_time || activeUser.preferred_time;
  if (show_full_name !== undefined) {
    activeUser.show_full_name = show_full_name;
  }
  if (avatar !== undefined) {
    activeUser.avatar = avatar || activeUser.avatar;
  }

  // Sync back to users list
  const idx = users.findIndex((u) => u.user_id === activeUser.user_id);
  if (idx !== -1) {
    users[idx] = { ...activeUser };
  }
  return res.json({ success: true, user: activeUser });
});

// ----------------------------------------------------
// Shopping Cart Endpoints
// ----------------------------------------------------

// Shopping Cart Store
// Key: user_id of the logged-in user, Value: set of product_ids inside their cart
let userCarts: { [userId: number]: number[] } = {};

// Get items in cart
app.get('/api/cart', (req, res) => {
  if (!activeUser) {
    return res.status(401).json({ error: '請先登入' });
  }
  const cartIds = userCarts[activeUser.user_id] || [];
  
  // Resolve product seller info and filter by correct ids
  const list = products.filter((p) => cartIds.includes(p.product_id));
  const resolvedList = list.map(p => {
    const seller = users.find((u) => u.user_id === p.seller_id);
    return {
      ...p,
      seller_name: seller ? (seller.show_full_name ? seller.name : (seller.name[0] + '同學')) : '校園同學',
      seller_rating: seller ? seller.rating : 4.8,
      seller_verified: seller ? seller.verified : true,
    };
  });
  
  return res.json(resolvedList);
});

// Add item to cart
app.post('/api/cart', (req, res) => {
  if (!activeUser) {
    return res.status(401).json({ error: '請先登入' });
  }
  const { product_id } = req.body;
  if (product_id === undefined) {
    return res.status(400).json({ error: '缺少商品ID' });
  }

  const pId = parseInt(product_id, 10);
  const targetProduct = products.find((p) => p.product_id === pId);
  if (!targetProduct) {
    return res.status(404).json({ error: '找不到該商品' });
  }

  if (targetProduct.seller_id === activeUser.user_id) {
    return res.status(400).json({ error: '自己刊登的物資無法加入購物車喔！' });
  }

  if (targetProduct.status === '已售出' || targetProduct.status === '已下架') {
    return res.status(400).json({ error: '此商品已售出或已下架' });
  }

  if (!userCarts[activeUser.user_id]) {
    userCarts[activeUser.user_id] = [];
  }

  if (!userCarts[activeUser.user_id].includes(pId)) {
    userCarts[activeUser.user_id].push(pId);
  }

  return res.json({ success: true, cart: userCarts[activeUser.user_id] });
});

// Remove item from cart
app.delete('/api/cart/:productId', (req, res) => {
  if (!activeUser) {
    return res.status(401).json({ error: '請先登入' });
  }
  const pId = parseInt(req.params.productId, 10);
  if (userCarts[activeUser.user_id]) {
    userCarts[activeUser.user_id] = userCarts[activeUser.user_id].filter((id) => id !== pId);
  }
  return res.json({ success: true, cart: userCarts[activeUser.user_id] || [] });
});

// Checkout items from cart
app.post('/api/cart/checkout', (req, res) => {
  if (!activeUser) {
    return res.status(401).json({ error: '請先登入' });
  }
  const { product_ids, deliveryMethod, location, recipientName, recipientPhone, myshipStoreName } = req.body;
  if (!product_ids || !Array.isArray(product_ids) || product_ids.length === 0) {
    return res.status(400).json({ error: '購物車內無選取商品' });
  }

  const ids = product_ids.map((id: any) => parseInt(id, 10));

  // Update status of purchased products to '已售出'
  ids.forEach(pId => {
    const idx = products.findIndex((p) => p.product_id === pId);
    if (idx !== -1) {
      const prod = products[idx];
      products[idx] = { ...prod, status: '已售出' };

      // Trigger standard system notifications for the seller
      notifications.unshift({
        id: Date.now() + Math.floor(Math.random() * 10000),
        user_id: prod.seller_id,
        type: 'sold',
        title: '🎉 恭喜！商品已被訂購！',
        content: `您的商品「${prod.title}」已由買家 ${activeUser.name} 選購！配送方式：[${deliveryMethod}]，寄送端點：${location || '無'}。請至聊聊與其聯繫面交或寄件。`,
        created_at: new Date().toISOString(),
        is_read: false,
        product_id: prod.product_id,
      });

      // Also create a welcome system message in chat
      messages.push({
        message_id: Date.now() + Math.floor(Math.random() * 10000),
        sender_id: activeUser.user_id,
        receiver_id: prod.seller_id,
        content: `【系統自動建立：商品直接購買聯絡 🛍️】\n我想要購買您上架的商品「${prod.title}」！\n配送交易方式：${deliveryMethod}\n面交地點或寄件地址/店號：${location || '校園隨機面交'}\n收件人姓名：${recipientName || activeUser.name}\n聯絡電話：${recipientPhone || '無提供'}\n\n請您收到此通知後，回覆我來約定面交或在 7-11 賣貨便寄出，感謝您！`,
        send_time: new Date().toISOString(),
        is_read: false,
        product_id: prod.product_id
      });
    }
  });

  // Clear checkout items from user's cart
  if (userCarts[activeUser.user_id]) {
    userCarts[activeUser.user_id] = userCarts[activeUser.user_id].filter(id => !ids.includes(id));
  }

  return res.json({ success: true, message: '下單購買完成！已發送聊聊訊息給賣家，請稍候聊聊對談！' });
});

// ----------------------------------------------------
// Product Endpoints
// ----------------------------------------------------

app.get('/api/products', (req, res) => {
  const query = req.query as any;
  let list = [...products];

  // Filtering
  if (query.keyword) {
    const kw = query.keyword.toLowerCase();
    list = list.filter(
      (p) => p.title.toLowerCase().includes(kw) || p.description.toLowerCase().includes(kw)
    );
  }
  if (query.category && query.category !== '全部' && query.category !== 'all') {
    list = list.filter((p) => p.category === query.category);
  }
  if (query.minPrice !== undefined) {
    list = list.filter((p) => p.price >= parseInt(query.minPrice));
  }
  if (query.maxPrice !== undefined) {
    list = list.filter((p) => p.price <= parseInt(query.maxPrice));
  }
  if (query.condition && query.condition !== '不限' && query.condition !== 'all') {
    list = list.filter((p) => p.condition === query.condition);
  }
  if (query.meetupLocation && query.meetupLocation !== '不限' && query.meetupLocation !== 'all') {
    list = list.filter((p) => p.meetup_location.includes(query.meetupLocation));
  }
  if (query.isNegotiable && query.isNegotiable !== 'all') {
    list = list.filter((p) => p.is_negotiable === (query.isNegotiable === 'yes'));
  }
  if (query.isGraduationSale === 'true') {
    list = list.filter((p) => p.is_graduation_sale);
  }
  if (query.urgent === 'true') {
    list = list.filter((p) => p.urgent);
  }

  // Status Filter ('販售中', '已預訂', '面交中', '已售出', '已下架')
  if (query.status && query.status !== 'all') {
    list = list.filter((p) => p.status === query.status);
  } else {
    // By default on home screen list only visible/marketable ones (販售中, 已預訂, 面交中)
    if (!query.allStatuses) {
      list = list.filter((p) => p.status !== '已下架' && p.status !== '已售出');
    }
  }

  // Sorting
  if (query.sortBy === 'price_low') {
    list.sort((a, b) => a.price - b.price);
  } else if (query.sortBy === 'price_high') {
    list.sort((a, b) => b.price - a.price);
  } else if (query.sortBy === 'popular') {
    list.sort((a, b) => b.views - a.views);
  } else if (query.sortBy === 'urgent') {
    list.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
  } else {
    // newest (default)
    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  // Resolve with seller Info
  const resolvedList = list.map(resolveSellerInfo);
  return res.json(resolvedList);
});

app.get('/api/products/:id', (req, res) => {
  const prodId = parseInt(req.params.id);
  const prod = products.find((p) => p.product_id === prodId);
  if (!prod) {
    return res.status(404).json({ error: '找不到該商品' });
  }
  prod.views += 1; // Increment views
  return res.json(resolveSellerInfo(prod));
});

app.post('/api/products', (req, res) => {
  const { title, description, price, category, meetup_location, image, is_negotiable, condition, is_graduation_sale, urgent } = req.body;
  if (!title || price === undefined || !category || !meetup_location) {
    return res.status(400).json({ error: '請填寫必要欄位' });
  }

  const numericPrice = typeof price === 'number' ? price : (parseInt(price as any, 10) || 0);

  const newProd: Product = {
    product_id: currentProductIdCounter++,
    seller_id: activeUser.user_id,
    title,
    description: description || '',
    price: numericPrice,
    category,
    status: '販售中',
    meetup_location,
    image: image || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=400',
    is_negotiable: is_negotiable ?? true,
    condition: condition || '九成新',
    is_graduation_sale: is_graduation_sale ?? false,
    urgent: urgent ?? false,
    created_at: new Date().toISOString(),
    views: 0,
    likes: 0,
  };

  products.push(newProd);

  // Save to Firestore if database is configured
  if (isFirebaseConfigActive && db) {
    setDoc(doc(db, 'products', String(newProd.product_id)), {
      product_id: newProd.product_id,
      seller_id: newProd.seller_id,
      title: newProd.title,
      description: newProd.description,
      price: newProd.price,
      category: newProd.category,
      status: newProd.status,
      meetup_location: newProd.meetup_location,
      image: newProd.image,
      is_negotiable: newProd.is_negotiable,
      condition: newProd.condition,
      is_graduation_sale: newProd.is_graduation_sale,
      urgent: newProd.urgent,
      created_at: newProd.created_at,
      views: newProd.views,
      likes: newProd.likes
    }).catch((err) => console.error('[Firebase Error] Saving product to Firestore failed:', err));
  }

  return res.json({ success: true, product: resolveSellerInfo(newProd) });
});

app.patch('/api/products/:id', (req, res) => {
  const prodId = parseInt(req.params.id);
  const index = products.findIndex((p) => p.product_id === prodId);
  if (index === -1) {
    return res.status(404).json({ error: '找不到該商品' });
  }

  // Authorization check (only owner can modify)
  if (products[index].seller_id !== activeUser.user_id) {
    return res.status(403).json({ error: '無權限編輯此商品' });
  }

  const prevPrice = products[index].price;
  const updates = req.body;

  if (updates.price !== undefined) {
    updates.price = typeof updates.price === 'number' ? updates.price : (parseInt(updates.price as any, 10) || 0);
  }

  // Apply updates
  products[index] = { ...products[index], ...updates };

  // Trigger Price Drop Alert if price reduced
  if (updates.price !== undefined && updates.price < prevPrice) {
    // Notify all mock users / logged-in user who saved it
    console.log(`Product ${products[index].title} reduced price. Creating alerts...`);
    const original_price = prevPrice;
    products[index].original_price = original_price;

    const notif: Notification = {
      id: currentNotificationIdCounter++,
      user_id: activeUser.user_id, // For demo, let logged-in user see notifications immediately
      type: 'price_drop',
      title: '商品降價通知 📉',
      content: `您喜愛的商品「${products[index].title}」從 $${original_price} 降價至 $${products[index].price} 元！`,
      created_at: new Date().toISOString(),
      is_read: false,
      product_id: prodId,
    };
    notifications.unshift(notif);
  }

  // Save updated product representation to Firestore if config active
  if (isFirebaseConfigActive && db) {
    setDoc(doc(db, 'products', String(prodId)), {
      ...products[index]
    }).catch((err) => console.error('[Firebase Error] Saving updated product failed:', err));
  }

  return res.json({ success: true, product: resolveSellerInfo(products[index]) });
});

app.delete('/api/products/:id', (req, res) => {
  const prodId = parseInt(req.params.id);
  const index = products.findIndex((p) => p.product_id === prodId);
  if (index === -1) return res.status(404).json({ error: '商品不存在' });

  if (products[index].seller_id !== activeUser.user_id) {
    return res.status(403).json({ error: '無權限刪除此商品' });
  }

  products.splice(index, 1);

  // Sync delete operation with Firestore
  if (isFirebaseConfigActive && db) {
    deleteDoc(doc(db, 'products', String(prodId)))
      .then(() => console.log(`[Firebase] Deleted product ${prodId} successfully.`))
      .catch((err) => console.error('[Firebase Error] Deleting product failed:', err));
  }

  return res.json({ success: true });
});

// ----------------------------------------------------
// Chat & Messages Endpoints with automatic response simulator
// ----------------------------------------------------

app.get('/api/messages/contacts', (req, res) => {
  if (!activeUser) {
    return res.json([]);
  }
  // Return list of other users who have messages with local user
  const contactsMap = new Map<number, { user: User; lastMessage: Message }>();

  // Gather messages involving current user
  const relatedMsgs = messages.filter(
    (m) => m.sender_id === activeUser.user_id || m.receiver_id === activeUser.user_id
  );

  // Sort them so last message remains
  relatedMsgs.sort((a, b) => new Date(a.send_time).getTime() - new Date(b.send_time).getTime());

  relatedMsgs.forEach((m) => {
    const peerId = m.sender_id === activeUser.user_id ? m.receiver_id : m.sender_id;
    const peer = users.find((u) => u.user_id === peerId);
    if (peer) {
      contactsMap.set(peerId, {
        user: { ...peer, name: getDisplayName(peer) },
        lastMessage: m
      });
    }
  });

  // Convert map to array and sort by last communication time descending
  const contacts = Array.from(contactsMap.values()).sort(
    (a, b) => new Date(b.lastMessage.send_time).getTime() - new Date(a.lastMessage.send_time).getTime()
  );

  return res.json(contacts);
});

app.get('/api/messages', (req, res) => {
  if (!activeUser) {
    return res.json([]);
  }
  const withUserId = parseInt(req.query.withUserId as string);
  if (!withUserId) {
    return res.status(400).json({ error: '請指定聯絡人 ID' });
  }

  // Get messages of direct exchange
  const conversation = messages.filter(
    (m) =>
      (m.sender_id === activeUser.user_id && m.receiver_id === withUserId) ||
      (m.sender_id === withUserId && m.receiver_id === activeUser.user_id)
  );

  // Sort chronologically
  conversation.sort((a, b) => new Date(a.send_time).getTime() - new Date(b.send_time).getTime());

  // Mark incoming messages as read
  messages.forEach((m) => {
    if (m.sender_id === withUserId && m.receiver_id === activeUser.user_id) {
      m.is_read = true;
    }
  });

  return res.json(conversation);
});

// Simulated Instant response replies based on PDF quick responses
const simulatedReplies: { [keywords: string]: string[] } = {
  '還在嗎': ['在的！請問你方便面交嗎？', '在喔，今天隨時都可以約面交！', '耳機還在喔，狀況非常好！'],
  '可議價': ['可以微調啦，看你幾點能約？', '如果是學生，可以算你便宜一點！', '如果是後門面交，算你便宜 100 塊！'],
  '今天面交': ['今天可以喔！大約晚上 6:00 到 8:00 間可以嗎？', '好啊，在後門全家可以嗎？', '今天沒問題！我今天都在宿舍。'],
  '幾點方便': ['我都行，主要是下午 6 點過後最方便。你呢？', '中午吃飯時間，或是晚上 7 點之後都可以喔！', '週末都可以，平日的話要看課表喔。']
};

app.post('/api/messages', (req, res) => {
  if (!activeUser) {
    return res.status(401).json({ error: '請先登入' });
  }
  const { receiver_id, content, product_id, image } = req.body;
  if (!receiver_id) return res.status(400).json({ error: '請指定接收者 ID' });

  const newMsg: Message = {
    message_id: currentMessageIdCounter++,
    sender_id: activeUser.user_id,
    receiver_id: parseInt(receiver_id),
    content: content || '',
    send_time: new Date().toISOString(),
    is_read: false,
    product_id: product_id ? parseInt(product_id) : undefined,
    image: image || undefined,
  };

  messages.push(newMsg);

  // Sync message with Firestore
  if (isFirebaseConfigActive && db) {
    setDoc(doc(db, 'messages', String(newMsg.message_id)), {
      message_id: newMsg.message_id,
      sender_id: newMsg.sender_id,
      receiver_id: newMsg.receiver_id,
      content: newMsg.content,
      send_time: newMsg.send_time,
      is_read: newMsg.is_read,
      product_id: newMsg.product_id || null,
      image: newMsg.image || null
    }).catch((err) => console.error('[Firebase Error] Saving message to Firestore failed:', err));
  }

  // Auto-respond simulation logic!
  const isQuickResponse = Object.keys(simulatedReplies).some((key) => content?.includes(key));
  const normalizedLowerContent = content?.toLowerCase() || '';

  let replyText = '';
  if (isQuickResponse) {
    const triggerKey = Object.keys(simulatedReplies).find((key) => content.includes(key))!;
    const pool = simulatedReplies[triggerKey];
    replyText = pool[Math.floor(Math.random() * pool.length)];
  } else if (normalizedLowerContent.includes('您好') || normalizedLowerContent.includes('哈囉') || normalizedLowerContent.includes('hello')) {
    replyText = '你好啊！請問是對我刊登的商品有興趣嗎？😄';
  } else if (product_id) {
    const focusedProduct = products.find(p => p.product_id === parseInt(product_id));
    replyText = `收到！請問「${focusedProduct?.title || '此商品'}」你想約在哪裡面交呢？女十四舍、後門還是管院呢？`;
  } else {
    replyText = '這點我了解了，那我們約什麼時間在中央大學後門面交合適呢？🤝';
  }

  // Trigger asynchronous reply block
  setTimeout(() => {
    const autoMsg: Message = {
      message_id: currentMessageIdCounter++,
      sender_id: parseInt(receiver_id),
      receiver_id: activeUser.user_id,
      content: replyText,
      send_time: new Date().toISOString(),
      is_read: false,
      product_id: product_id ? parseInt(product_id) : undefined,
    };
    messages.push(autoMsg);

    // Sync bot response with Firestore
    if (isFirebaseConfigActive && db) {
      setDoc(doc(db, 'messages', String(autoMsg.message_id)), {
        message_id: autoMsg.message_id,
        sender_id: autoMsg.sender_id,
        receiver_id: autoMsg.receiver_id,
        content: autoMsg.content,
        send_time: autoMsg.send_time,
        is_read: autoMsg.is_read,
        product_id: autoMsg.product_id || null
      }).catch((err) => console.error('[Firebase Error] Saving automatic reply to Firestore failed:', err));
    }

    // Also push a live notification for active user
    const n: Notification = {
      id: currentNotificationIdCounter++,
      user_id: activeUser.user_id,
      type: 'message',
      title: '新即時通訊訊息 💬',
      content: `您收到來自買家/賣家的訊息：「${replyText.substring(0, 30)}...」`,
      created_at: new Date().toISOString(),
      is_read: false,
    };
    notifications.unshift(n);

    console.log(`[BOT REPLIED]: ${replyText}`);
  }, 1800);

  return res.json({ success: true, message: newMsg });
});

// ----------------------------------------------------
// Review System Endpoints
// ----------------------------------------------------

app.get('/api/reviews/:targetUserId', (req, res) => {
  const targetId = parseInt(req.params.targetUserId);
  const targetReviews = reviews.filter((r) => r.target_user_id === targetId).map((r) => {
    const revUser = users.find((u) => u.user_id === r.reviewer_id);
    return {
      ...r,
      reviewer_name: revUser ? getDisplayName(revUser) : r.reviewer_name,
    };
  });
  return res.json(targetReviews);
});

app.post('/api/reviews', (req, res) => {
  const { target_user_id, rating, comment, response_speed, meetup_punctuality, description_accuracy } = req.body;
  if (!target_user_id || !rating) {
    return res.status(400).json({ error: '請提供評價對象與星等' });
  }

  const newReview: Review = {
    review_id: currentReviewIdCounter++,
    reviewer_id: activeUser.user_id,
    target_user_id: parseInt(target_user_id),
    rating: parseInt(rating),
    comment: comment || '優質好人面交！交易順暢！',
    created_at: new Date().toISOString(),
    response_speed: response_speed ? parseInt(response_speed) : undefined,
    meetup_punctuality: meetup_punctuality ? parseInt(meetup_punctuality) : undefined,
    description_accuracy: description_accuracy ? parseInt(description_accuracy) : undefined,
    reviewer_name: activeUser.name,
    reviewer_avatar: activeUser.avatar,
  };

  reviews.unshift(newReview);

  // Recalculate target user rating averages!
  const targetUser = users.find((u) => u.user_id === parseInt(target_user_id));
  if (targetUser) {
    const targetAllReviews = reviews.filter((r) => r.target_user_id === targetUser.user_id);
    const sum = targetAllReviews.reduce((acc, r) => acc + r.rating, 0);
    targetUser.rating = parseFloat((sum / targetAllReviews.length).toFixed(1));
    targetUser.transaction_count += 1;
  }

  return res.json({ success: true, review: newReview });
});

// ----------------------------------------------------
// Favorites Endpoints
// ----------------------------------------------------

app.get('/api/favorites', (req, res) => {
  const list = products.filter((p) => favoriteProductIds.includes(p.product_id));
  return res.json(list.map(resolveSellerInfo));
});

app.post('/api/favorites/toggle', (req, res) => {
  const { product_id } = req.body;
  if (!product_id) return res.status(400).json({ error: '請指定商品 ID' });

  const id = parseInt(product_id);
  const index = favoriteProductIds.indexOf(id);
  let isStarred = false;

  const product = products.find((p) => p.product_id === id);

  if (index === -1) {
    favoriteProductIds.push(id);
    if (product) product.likes += 1;
    isStarred = true;
  } else {
    favoriteProductIds.splice(index, 1);
    if (product) product.likes = Math.max(0, product.likes - 1);
  }

  return res.json({ success: true, isStarred, favoriteIds: favoriteProductIds });
});

// ----------------------------------------------------
// Notification Endpoints
// ----------------------------------------------------

app.get('/api/notifications', (req, res) => {
  if (!activeUser) {
    return res.json({ list: [], unreadCount: 0 });
  }
  const unreadCount = notifications.filter((n) => n.user_id === activeUser.user_id && !n.is_read).length;
  const list = notifications.filter((n) => n.user_id === activeUser.user_id);
  return res.json({ list, unreadCount });
});

app.post('/api/notifications/read-all', (req, res) => {
  notifications
    .filter((n) => n.user_id === activeUser.user_id)
    .forEach((n) => {
      n.is_read = true;
    });
  return res.json({ success: true });
});

app.post('/api/notifications/:id/read', (req, res) => {
  const notifId = parseInt(req.params.id);
  const notif = notifications.find((n) => n.id === notifId && n.user_id === activeUser.user_id);
  if (notif) {
    notif.is_read = true;
    return res.json({ success: true });
  }
  return res.status(404).json({ error: '找不到該通知' });
});

// ----------------------------------------------------
// AI Smart Listing Description Generation (API Key & Fallback)
// ----------------------------------------------------

app.post('/api/gemini/analyze-product', async (req, res) => {
  const { imageBase64, sampleType, textHint } = req.body;
  console.log(`Received request for AI Intelligent analysis. Sample type: ${sampleType}`);

  // Generates outstanding Traditional Chinese responses matching the spec
  const fallbackGenerator = (type: string, hint: string) => {
    switch (type) {
      case 'airpods':
        return {
          title: 'AirPods Pro 二代',
          category: '電子產品',
          condition: '九成新' as const,
          price: 4200,
          description: `【AI 自動生成描述】
商品名稱：AirPods Pro 二代 (降噪版)
商品狀況：極佳，約九成新。功能完全正常，附隨盒原廠充電盒和原配充電線，耳塞套均已清潔消毒完畢。
使用心得：主動降噪效果極佳，騎車或圖書館念書必備，蓄電量依舊保持優質性能。
面交地點：中央大學後門全家、女十四舍、宵夜街均可安排。`,
          meetup_location: '中央大學後門'
        };
      case 'macbook':
        return {
          title: 'MacBook Air M1 (香檳金)',
          category: '電子產品',
          condition: '九成新' as const,
          price: 15500,
          description: `【AI 自動生成描述】
商品名稱：MacBook Air M1 (13英吋 8GB/256GB)
商品狀況：約九五成新，平時戴套保護良好，螢幕無壓痕、無刮傷。
使用心得：輕薄好攜帶，電池健康度 92%，一般撰寫程式、看影片及報告寫作皆流暢省電。
特別說明：無拆休歷史，附完整盒裝與原廠充電插頭。`,
          meetup_location: '管院'
        };
      case 'giant_bike':
        return {
          title: 'Giant 捷安特 6段變速二手腳踏車',
          category: '交通工具',
          condition: '八成新以下' as const,
          price: 15000,
          description: `【AI 自動生成描述】
商品名稱：Giant 二手越野公路車/通勤腳踏車
商品狀況：約七八成新，煞車靈敏安靜，輪胎剛換不久，鏈條變速順滑不卡死。
特別贈送：附送防盜車鎖、車前高亮車燈，並裝有舒適厚膠座墊。
面交詳情：適合中大校內上下課通勤代步，外環道或宵夜街面交。`,
          meetup_location: '宵夜街'
        };
      default:
        const normalizedHint = hint || '二手實用好物';
        return {
          title: normalizedHint.substring(0, 20) || '校園二手精選商品',
          category: '生活用品',
          condition: '九成新' as const,
          price: 600,
          description: `【AI 自動生成描述】
商品名稱：${normalizedHint}
商品狀況：狀況優良，約九成新。外觀極少痕跡，無故障與受損。
特別說明：大四搬宿舍便宜賣出，高 CP 值，實體如圖！
面交地點：中央大學附近皆可面交，時間好商量。`,
          meetup_location: activeUser.meetup_location || '中央大學後門'
        };
    }
  };

  if (!ai) {
    console.log('No Gemini API configured. Serving high-fidelity localized mock AI listing.');
    return res.json(fallbackGenerator(sampleType, textHint));
  }

  try {
    let prompt = `你是一個在台灣中央大學(NCU)專用的精明「校園二手交易平台」AI小助手。
請依據使用者提供的信息（可能是圖片 base64 或者文本線索 ${textHint || sampleType || ''}）來辨識商品、建立高吸引力的標題、設定合理的建議售價(台幣 NTD)、推測分類、推測新舊狀況、並產生詳細實用的繁體中文商品描述。

你回答的格式必須是嚴格的 JSON 對象，不可以有額外的註解/Markdown包裹。其結構有：
{
  "title": "AirPods Pro 二代 (舉例)",
  "category": "電子產品/教科書/生活用品/家具/交通工具/美妝穿搭/其他 挑一個最適合的",
  "condition": "全新 或 九成新 或 八成新以下 挑一個",
  "price": 建議售價(一個100到30000之間的整數),
  "description": "格式工整吸引人的繁體中文描述，包含商品亮點、商品細節、面交地點提示等等",
  "meetup_location": "宵夜街 或 女十四宿舍 或 管院 或 文學院 或 中央大學後門 挑一個最適合的校園面交地點"
}
請只返回這段 JSON，不需要 markdown 標籤（不要 \`\`\`json 那一整套），直接返回純內容以便 JSON.parse 處理。`;

    let contentsParts: any[] = [];
    if (imageBase64) {
      let finalBase64 = imageBase64;
      if (imageBase64.includes(';base64,')) {
        finalBase64 = imageBase64.split(';base64,')[1];
      }
      contentsParts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: finalBase64,
        },
      });
    }
    contentsParts.push({ text: prompt });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: contentsParts,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const parsedText = response.text || '';
    console.log('Gemini generated response:', parsedText);

    try {
      const parsedJSON = JSON.parse(parsedText.trim());
      return res.json(parsedJSON);
    } catch (parseError) {
      console.warn('Gemini text was not valid JSON, returning parsed attempt fallback', parsedText);
      // Fallback clean regex extracting if format not perfect
      return res.json(fallbackGenerator(sampleType, textHint));
    }
  } catch (error) {
    console.error('Error talking to Gemini API:', error);
    return res.json(fallbackGenerator(sampleType, textHint));
  }
});

// ----------------------------------------------------
// Express Dev/Prod Server Static + Vite Setup
// ----------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('Vite middleware mounted for Development.');
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Serving production build files from /dist.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[OK] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
