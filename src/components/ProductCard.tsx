import React from 'react';
import { Heart, MapPin, Sparkles, Flame, GraduationCap } from 'lucide-react';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
  isStarred: boolean;
  onToggleStar: (productId: number, e: React.MouseEvent) => void;
  onClick: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isStarred,
  onToggleStar,
  onClick,
}) => {
  const getStatusStyle = (status: string) => {
    switch (status) {
      case '販售中':
        return 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20';
      case '已預訂':
        return 'bg-amber-500/10 text-amber-600 border border-amber-500/20';
      case '面交中':
        return 'bg-sky-500/10 text-sky-600 border border-sky-500/20';
      case '已售出':
        return 'bg-gray-500/10 text-gray-500 border border-gray-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500';
    }
  };

  return (
    <div
      id={`product-card-${product.product_id}`}
      className="group bg-white rounded-2xl overflow-hidden border border-slate-100 hover:border-slate-200 shadow-[0_2px_8px_-3px_rgba(0,0,0,0.05)] hover:shadow-[0_12px_24px_-8px_rgba(0,0,0,0.08)] transition-all duration-300 cursor-pointer flex flex-col h-full"
      onClick={() => onClick(product)}
    >
      {/* Thumbnail */}
      <div className="relative aspect-square w-full bg-slate-50 overflow-hidden">
        <img
          src={product.image}
          alt={product.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          referrerPolicy="no-referrer"
        />

        {/* Status indicator badge top-left */}
        <div className="absolute top-2.5 left-2.5 z-10 flex gap-1.5 flex-wrap items-center">
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full backdrop-blur-md shadow-xs ${getStatusStyle(product.status)}`}>
            {product.status}
          </span>
          {product.is_graduation_sale && (
            <span className="bg-indigo-600 text-white text-[10px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
              <GraduationCap className="w-3 h-3" />
              畢業出清
            </span>
          )}
          {product.urgent && (
            <span className="bg-rose-500 text-white text-[10px] font-medium px-2 py-0.5 rounded-md flex items-center gap-0.5 animate-pulse shadow-xs">
              <Flame className="w-2.5 h-2.5" />
              急售
            </span>
          )}
        </div>

        {/* Favorite heart button top-right */}
        <button
          id={`favorite-btn-${product.product_id}`}
          onClick={(e) => onToggleStar(product.product_id, e)}
          className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-md transition-all duration-300 z-10 ${
            isStarred
              ? 'bg-rose-50 text-rose-500 shadow-sm'
              : 'bg-white/80 hover:bg-white text-slate-400 hover:text-slate-600 shadow-xs'
          }`}
        >
          <Heart className="w-4 h-4 transition-transform group-active:scale-90" fill={isStarred ? "currentColor" : "none"} />
        </button>

        {/* School verification icon banner */}
        {product.seller_verified && (
          <div className="absolute bottom-2 left-2 z-10 bg-emerald-600/90 text-white text-[9px] font-medium px-1.5 py-0.5 rounded flex items-center gap-0.5 backdrop-blur-xs">
            <span>✅</span>
            <span>校園認證</span>
          </div>
        )}
      </div>

      {/* Product Content info details */}
      <div className="p-3.5 flex flex-col flex-grow">
        <div className="flex gap-1.5 items-center mb-1">
          <span className="text-[10px] font-semibold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded-sm uppercase tracking-wide">
            {product.category}
          </span>
          <span className="text-[10px] text-slate-400">|</span>
          <span className="text-[10px] text-slate-400">{product.condition}</span>
        </div>

        <h3 className="font-medium text-slate-800 text-sm line-clamp-2 leading-snug group-hover:text-emerald-600 min-h-[40px] transition-colors duration-200">
          {product.title}
        </h3>

        {/* Pricing Info zone */}
        <div className="mt-auto pt-3 flex items-baseline justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-rose-600 font-bold text-base">
              ${product.price.toLocaleString()}
            </span>
            {product.original_price && product.original_price > product.price && (
              <span className="text-slate-400 text-xs line-through">
                ${product.original_price.toLocaleString()}
              </span>
            )}
          </div>

          <span className="text-[11px] text-slate-400 flex items-center gap-0.5">
            <MapPin className="w-3 h-3 text-emerald-500" />
            {product.meetup_location}
          </span>
        </div>

        {/* Meta / Seller line */}
        <div className="mt-2.5 pt-2 border-t border-slate-50 flex items-center justify-between text-[11px] text-slate-400">
          <span>{product.seller_name || '中大同學'}</span>
          <div className="flex items-center gap-1">
            <span>⭐️ {product.seller_rating || '5.0'}</span>
            <span>·</span>
            <span>{product.views} 次瀏覽</span>
          </div>
        </div>
      </div>
    </div>
  );
};
