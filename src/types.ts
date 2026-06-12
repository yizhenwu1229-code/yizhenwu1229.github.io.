export interface User {
  user_id: number;
  name: string;
  email: string;
  password?: string;
  verified: boolean;
  rating: number;
  transaction_count: number;
  avatar: string;
  meetup_location?: string;
  preferred_time?: string;
  show_full_name?: boolean;
}

export type ProductStatus = '販售中' | '已預訂' | '面交中' | '已售出' | '已下架';

export interface Product {
  product_id: number;
  seller_id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  status: ProductStatus;
  meetup_location: string;
  image: string;
  is_negotiable: boolean;
  condition: '全新' | '九成新' | '八成新以下';
  is_graduation_sale: boolean;
  urgent: boolean;
  created_at: string;
  views: number;
  likes: number;
  seller_name?: string;
  seller_rating?: number;
  seller_verified?: boolean;
  original_price?: number; // for displaying price drop alerts
}

export interface Message {
  message_id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  send_time: string;
  is_read: boolean;
  image?: string;
  product_id?: number;
}

export interface Review {
  review_id: number;
  reviewer_id: number;
  target_user_id: number;
  rating: number; // 1-5
  comment: string;
  created_at: string;
  response_speed?: number; // 1-5
  meetup_punctuality?: number; // 1-5
  description_accuracy?: number; // 1-5
  reviewer_name?: string;
  reviewer_avatar?: string;
}

export interface Notification {
  id: number;
  user_id: number;
  type: 'message' | 'price_drop' | 'sold' | 'favorite_update';
  title: string;
  content: string;
  created_at: string;
  is_read: boolean;
  product_id?: number;
}

export interface FilterParams {
  keyword?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: string; // '全新' | '九成新' | '八成新以下' | '不限'
  meetupLocation?: string; // e.g. '宵夜街' | '女十四宿舍' | '不限'
  isNegotiable?: string; // 'yes' | 'no' | 'all'
  status?: string; // '販售中' | '已預訂' | '面交中' | '已售出' | '已下架' | 'all'
  sortBy?: 'newest' | 'price_low' | 'price_high' | 'popular' | 'urgent';
  isGraduationSale?: boolean;
}
