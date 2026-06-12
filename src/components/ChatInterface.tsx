import React, { useState, useEffect, useRef } from 'react';
import { Send, Image, HelpCircle, ShieldAlert, BadgeInfo, CheckCheck, Smile, Star, ArrowLeft } from 'lucide-react';
import { User, Message, Product } from '../types';

interface ChatInterfaceProps {
  activeUser: User;
  initialProductId?: number;
  initialSellerId?: number;
  onViewProduct: (productId: number) => void;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  activeUser,
  initialProductId,
  initialSellerId,
  onViewProduct,
}) => {
  const [contacts, setContacts] = useState<any[]>([]);
  const [selectedContact, setSelectedContact] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [attachedProduct, setAttachedProduct] = useState<Product | null>(null);
  const [activeTab, setActiveTab] = useState<'contacts' | 'chat'>('contacts');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Quick message shortcuts from Figma screen 5 & spec
  const quickReplies = [
    { text: '還在嗎？', label: '詢問庫存 (In Stock?)' },
    { text: '可議價嗎？', label: '嘗試議價 (Negotiate?)' },
    { text: '今天可面交？', label: '約定面交 (Today?)' },
    { text: '幾點方便？', label: '確認時間 (What time?)' },
  ];

  // Fetch contacts
  const loadContacts = async () => {
    try {
      const res = await fetch('/api/messages/contacts');
      const data = await res.json();
      setContacts(data || []);

      // If we have initial parameters from Product Details redirect, select them !
      if (initialSellerId) {
        // Find if they are in contacts
        const peer = data.find((c: any) => c.user.user_id === initialSellerId);
        if (peer) {
          setSelectedContact(peer.user);
          setActiveTab('chat');
        } else {
          // Fetch user info first
          // Just setup a temporary contact
          setSelectedContact({
            user_id: initialSellerId,
            name: '對方面交同學',
            email: 'ncu_student@ncu.edu.tw',
            verified: true,
            rating: 4.8,
            transaction_count: 12,
            avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150'
          });
          setActiveTab('chat');
        }
      } else if (!selectedContact && data.length > 0) {
        setSelectedContact(data[0].user);
      }
    } catch (e) {
      console.error('Failed to load contacts:', e);
    }
  };

  // Fetch messages for selected contact
  const loadMessages = async () => {
    if (!selectedContact) return;
    try {
      const res = await fetch(`/api/messages?withUserId=${selectedContact.user_id}`);
      const data = await res.json();
      setMessages(data || []);
    } catch (e) {
      console.error('Failed to view messages:', e);
    }
  };

  // Fetch product attachments context if product_id supplied
  const loadProductShortcut = async (pId: number) => {
    try {
      const res = await fetch(`/api/products/${pId}`);
      const p = await res.json();
      if (!p.error) {
        setAttachedProduct(p);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadContacts();
  }, [initialSellerId]);

  useEffect(() => {
    loadMessages();
    setAttachedProduct(null);

    // If initialProductId requested, load its card !
    if (initialProductId) {
      loadProductShortcut(initialProductId);
    } else {
      // Find a relatable product from standard messages if any
      const relation = messages.find(m => m.product_id);
      if (relation?.product_id) {
        loadProductShortcut(relation.product_id);
      }
    }
  }, [selectedContact]);

  // Regular Polling/Refresher to sync chatbot messages automatically!
  useEffect(() => {
    const timer = setInterval(() => {
      loadMessages();
      // Load contacts in background to update typing previews/latest alerts
      fetch('/api/messages/contacts')
        .then(r => r.json())
        .then(data => setContacts(data || []))
        .catch(e => console.error(e));
    }, 2500);
    return () => clearInterval(timer);
  }, [selectedContact]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Sending message
  const handleSendMessage = async (text: string) => {
    if (!selectedContact || (!text.trim() && !inputText.trim())) return;
    const msgContent = text || inputText;

    try {
      const bodyPayload: any = {
        receiver_id: selectedContact.user_id,
        content: msgContent,
      };
      if (attachedProduct) {
        bodyPayload.product_id = attachedProduct.product_id;
      }

      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const responseData = await res.json();
      if (responseData.success) {
        setInputText('');
        // Append locally instantly
        setMessages((prev) => [...prev, responseData.message]);
        // Reload contacts to keep active thread at the top
        loadContacts();
      }
    } catch (e) {
      console.error('Failed to submit message:', e);
    }
  };

  return (
    <div id="chat-interface-container" className="h-[73vh] bg-white rounded-3xl overflow-hidden border border-slate-100 flex shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
      
      {/* 1. Left hand contact stack */}
      <div className={`w-full md:w-80 border-r border-slate-50 flex flex-col h-full bg-slate-50/40 ${activeTab === 'chat' ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-slate-50 bg-white">
          <h2 className="text-base font-bold text-slate-800">聯絡通訊箱 (Chats)</h2>
          <p className="text-[10px] text-slate-400 mt-0.5">即時追蹤校園面交議價進度</p>
        </div>

        <div className="overflow-y-auto divide-y divide-slate-50 flex-grow">
          {contacts.length === 0 ? (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <BadgeInfo className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">目前尚無聊聊交談記錄</p>
              <p className="text-[10px]">選取商品頁面的「立即聊聊」來啟動對話！</p>
            </div>
          ) : (
            contacts.map((contactWrapper) => {
              const isSelected = selectedContact?.user_id === contactWrapper.user.user_id;
              const isUnread = !contactWrapper.lastMessage.is_read && contactWrapper.lastMessage.sender_id !== activeUser.user_id;

              return (
                <div
                  id={`contact-${contactWrapper.user.user_id}`}
                  key={contactWrapper.user.user_id}
                  onClick={() => {
                    setSelectedContact(contactWrapper.user);
                    setActiveTab('chat');
                  }}
                  className={`p-4 flex items-center gap-3 cursor-pointer transition-all ${
                    isSelected ? 'bg-emerald-50/60 border-l-4 border-emerald-600' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="relative">
                    <img
                      src={contactWrapper.user.avatar}
                      alt={contactWrapper.user.name}
                      className="w-11 h-11 rounded-full object-cover"
                    />
                    {contactWrapper.user.verified && (
                      <span className="absolute -bottom-1 -right-1 bg-emerald-600 border border-white text-white text-[8px] rounded-full p-0.5" title="畢業信箱驗證">
                        ✅
                      </span>
                    )}
                  </div>

                  <div className="flex-grow min-w-0">
                    <div className="flex justify-between items-baseline">
                      <h4 className="font-semibold text-slate-800 text-xs truncate">
                        {contactWrapper.user.name}
                      </h4>
                      <span className="text-[9px] text-slate-400">
                        {new Date(contactWrapper.lastMessage.send_time).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    
                    <p className={`text-xs mt-1 truncate ${isUnread ? 'font-bold text-slate-900' : 'text-slate-400'}`}>
                      {contactWrapper.lastMessage.content}
                    </p>
                  </div>

                  {isUnread && (
                    <span className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse shadow-sm" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Chat dialogues panel */}
      {selectedContact ? (
        <div className={`flex-grow flex flex-col bg-slate-50/20 h-full ${activeTab === 'contacts' ? 'hidden md:flex' : 'flex'}`}>
          {/* Top recipient header card */}
          <div className="bg-white px-4 py-3 border-b border-slate-50 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2.5">
              {/* Mobile Back trigger to contact lists */}
              <button
                id="back-to-contacts-btn"
                onClick={() => setActiveTab('contacts')}
                className="p-1 text-slate-500 hover:text-slate-700 md:hidden"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="relative">
                <img
                  src={selectedContact.avatar}
                  alt={selectedContact.name}
                  className="w-10 h-10 rounded-full object-cover"
                />
                {selectedContact.verified && (
                  <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5 text-[7px]">
                    ✅
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1">
                  <span className="font-bold text-slate-800 text-sm">{selectedContact.name}</span>
                  <div className="flex items-center gap-0.5 text-[9px] bg-amber-50 text-amber-600 font-semibold px-1 rounded">
                    ★ {selectedContact.rating || '4.8'}
                  </div>
                </div>
                <p className="text-[10px] text-slate-400">
                  {selectedContact.email}
                </p>
              </div>
            </div>

            {/* Shield protection assurance banner */}
            <div className="hidden lg:flex items-center gap-1.5 text-slate-400 text-xs bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
              <span className="text-emerald-500">🛡️</span>
              <span>校園限定交易，安全有保障</span>
            </div>
          </div>

          {/* Active Product Widget Attachment context */}
          {attachedProduct && (
            <div
              id="chat-product-attachment"
              onClick={() => onViewProduct(attachedProduct.product_id)}
              className="bg-white border-b border-emerald-500/10 px-4 py-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-emerald-50/20 transition-all shadow-xs"
            >
              <div className="flex items-center gap-2.5">
                <img
                  src={attachedProduct.image}
                  alt={attachedProduct.title}
                  className="w-11 h-11 object-cover rounded-lg"
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-800 line-clamp-1">{attachedProduct.title}</p>
                  <p className="text-rose-500 font-bold mt-0.5">${attachedProduct.price.toLocaleString()} 元</p>
                </div>
              </div>

              <div className="text-right flex flex-col gap-1 items-end">
                <span className="text-[10px] text-slate-400 bg-slate-50 py-0.5 px-1.5 rounded border border-slate-100">
                  面交點：{attachedProduct.meetup_location}
                </span>
                <span className="text-[10px] font-bold text-slate-500">雙擊查看產品 🔍</span>
              </div>
            </div>
          )}

          {/* Conversation scroll section */}
          <div className="flex-grow overflow-y-auto p-4 space-y-3.5">
            {messages.map((m) => {
              const isSelf = m.sender_id === activeUser.user_id;

              return (
                <div
                  id={`message-bubble-${m.message_id}`}
                  key={m.message_id}
                  className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 shadow-xs text-sm ${
                    isSelf
                      ? 'bg-emerald-600 text-white rounded-tr-none'
                      : 'bg-white text-slate-800 rounded-tl-none border border-slate-50'
                  }`}>
                    <p className="leading-relaxed whitespace-pre-line">{m.content}</p>
                    
                    <div className="mt-1 flex items-center justify-end gap-1 text-[9px] opacity-70">
                      <span>{new Date(m.send_time).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}</span>
                      {isSelf && (
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-100" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Shortcut Quick response actions footer ( Figma screen 5 & spec ) */}
          <div className="px-4 pt-2.5 pb-1 flex gap-1.5 overflow-x-auto bg-slate-50/50 scrollbar-none border-t border-slate-100/60 shrink-0">
            {quickReplies.map((qr) => (
              <button
                id={`quick-reply-${qr.text}`}
                key={qr.text}
                onClick={() => handleSendMessage(qr.text)}
                className="bg-white whitespace-nowrap text-[11px] font-medium text-slate-600 border border-slate-150 py-1.5 px-3 rounded-full hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 transition-all duration-200 shadow-3xs cursor-pointer flex-shrink-0"
                title={qr.label}
              >
                {qr.text}
              </button>
            ))}
          </div>

          {/* Core Input submission form */}
          <form
            id="chat-send-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage('');
            }}
            className="p-3 bg-white border-t border-slate-100 flex items-center gap-2"
          >
            <button
              type="button"
              className="p-2 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors"
              title="上傳商品/現場交易照片"
              onClick={() => {
                const mime = prompt('請模擬輸入上傳圖片鏈接之 Unsplash URL:') || '';
                if (mime.trim()) {
                  setInputText(`[圖片上傳] ${mime}`);
                }
              }}
            >
              <Image className="w-4 h-4" />
            </button>

            <input
              id="chat-text-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="輸入訊息，或點選上方快捷按鍵迅速展開面交..."
              className="flex-grow bg-slate-50 hover:bg-slate-100/60 focus:bg-white text-xs px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/50 text-slate-800 transition-all"
            />

            <button
              id="chat-submit-btn"
              type="submit"
              disabled={!inputText.trim()}
              className={`p-2.5 rounded-xl transition-all ${
                inputText.trim()
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex-grow flex flex-col items-center justify-center text-slate-400 p-8 space-y-4">
          <BadgeInfo className="w-12 h-12 text-slate-200" />
          <div className="text-center">
            <h3 className="font-bold text-slate-700 text-sm">尚未選取任何對話</h3>
            <p className="text-xs text-slate-400 mt-1">
              由左側選取聯絡人，即時與中大學長姐/學弟妹進行面交討論！
            </p>
          </div>
        </div>
      )}

    </div>
  );
};
