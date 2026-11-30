import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { ImagePlus, Loader2, Send, Trash2, X } from 'lucide-react';
import { ChatMessage } from '../types/chemistry';
import { ChemMarkdown } from './ChemMarkdown';

interface AiTutorChatProps {
  authToken: string;
  onAuthExpired?: () => void;
  initialLessonContext?: string | null;
}

const QUICK_PROMPTS = [
  'Phân biệt giúp em phản ứng thủy phân ester trong môi trường acid và môi trường kiềm.',
  'Vì sao fructose không làm mất màu nước bromine nhưng vẫn tham gia phản ứng tráng bạc?',
  'Chỉ giúp em mẹo tính nhanh số mol NaOH phản ứng khi thủy phân peptide mạch hở.',
  'Làm sao phân biệt nhanh tơ bán tổng hợp (tơ visco) với tơ tổng hợp (nylon-6,6)?',
];

export function AiTutorChat({ authToken, onAuthExpired, initialLessonContext }: AiTutorChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'model',
      text: `Chào em! Cô là **Lan Anh**, giáo viên Hóa học 12. ${
        initialLessonContext
          ? `Cô thấy em vừa xem bài **${initialLessonContext}**. Em có chỗ nào chưa rõ về cơ chế phản ứng hay bài tập tính toán không?`
          : 'Em có thể hỏi cô bất kỳ câu hỏi lý thuyết, hiện tượng thí nghiệm hay bài tập tính toán Hóa học 12 (SGK Kết nối tri thức), hoặc tải ảnh đề bài lên để cô hướng dẫn từng bước nhé!'
      }`,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputText, setInputText] = useState<string>('');
  const [imageData, setImageData] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      if (commaIdx !== -1) {
        const base64 = result.slice(commaIdx + 1);
        setImageData({
          base64,
          mimeType: file.type,
          previewUrl: result,
        });
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed && !imageData) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed || 'Nhờ cô phân tích và giải giúp em bài tập trong hình ảnh này ạ.',
      imagePreviewUrl: imageData?.previewUrl,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputText('');
    const currentImage = imageData;
    setImageData(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsSending(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/chemistry/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          imageBase64: currentImage?.base64,
          imageMimeType: currentImage?.mimeType,
          contextLesson: initialLessonContext ?? undefined,
        }),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Cô chưa phản hồi được lúc này, em thử gửi lại nhé.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `model-${Date.now()}`,
          role: 'model',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Có lỗi kết nối khi hỏi đáp.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(inputText);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Teacher Persona + Quick Prompts */}
      <aside className="space-y-5 lg:col-span-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <img
              src="/src/assets/images/teacher_lan_anh_portrait_1795877168836.jpg"
              alt="Cô Lan Anh - Giáo viên Hóa học 12"
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div>
              <h3 className="text-base font-bold text-slate-900">Cô Lan Anh</h3>
              <p className="text-xs text-slate-600">
                Gia sư AI Hóa học 12 · Chuyên đề Kết nối tri thức
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            Giải đáp chi tiết phương trình phản ứng, hiện tượng thực nghiệm, bài tập tính toán và hỗ trợ đọc ảnh đề bài trực tiếp.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900">Câu hỏi gợi ý thường gặp</h4>
          <div className="space-y-2">
            {QUICK_PROMPTS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isSending}
                onClick={() => void sendMessage(q)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs leading-relaxed text-slate-700 hover:border-sky-300 hover:bg-sky-50/60 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right Chat Stream */}
      <div className="flex h-[calc(100dvh-15.5rem)] min-h-[430px] lg:h-[680px] flex-col rounded-xl border border-slate-200 bg-white min-w-0 lg:col-span-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Phòng hỏi đáp Hóa học 12</h3>
            <p className="text-xs text-slate-500">
              {initialLessonContext ? `Đang tập trung: ${initialLessonContext}` : 'Hỗ trợ văn bản và ảnh chụp đề bài'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setMessages([
                {
                  id: 'reset-msg',
                  role: 'model',
                  text: 'Cô đã làm mới cuộc trò chuyện. Em cần hỏi về phần kiến thức hay bài tập nào tiếp theo nhỉ?',
                  timestamp: new Date().toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Làm mới
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[85%] break-words rounded-xl px-3.5 sm:px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {m.imagePreviewUrl && (
                  <img
                    src={m.imagePreviewUrl}
                    alt="Đề bài học sinh tải lên"
                    referrerPolicy="no-referrer"
                    className="mb-2.5 max-h-52 rounded-lg border border-white/20 object-contain"
                  />
                )}
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                ) : (
                  <ChemMarkdown content={m.text} />
                )}
              </div>
              <span className="mt-1 px-1 text-[11px] text-slate-400 tabular-nums">
                {m.role === 'user' ? 'Em' : 'Cô Lan Anh'} · {m.timestamp}
              </span>
            </div>
          ))}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
              Cô Lan Anh đang phân tích và viết lời giải...
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="border-t border-slate-200 p-4 space-y-3">
          {imageData && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
              <img
                src={imageData.previewUrl}
                alt="Xem trước ảnh đề bài"
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded object-cover border border-slate-200"
              />
              <span className="flex-1 text-xs text-slate-600">
                Đã đính kèm hình ảnh bài tập / phương trình hóa học
              </span>
              <button
                type="button"
                onClick={() => {
                  setImageData(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="rounded p-1 text-slate-500 hover:bg-slate-200"
                aria-label="Xóa ảnh đính kèm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
              id="chem-chat-image"
            />
            <label
              htmlFor="chem-chat-image"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 transition-colors"
              title="Tải ảnh đề bài hoặc phương trình"
            >
              <ImagePlus className="h-4 w-4" />
            </label>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Nhập câu hỏi Hóa học 12 hoặc gửi ảnh bài tập..."
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
            />

            <button
              type="submit"
              disabled={isSending || (!inputText.trim() && !imageData)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
