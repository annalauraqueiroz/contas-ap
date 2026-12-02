import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Lock,
  Palette,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface WelcomeTourModalProps {
  isOpen: boolean;
  isFirstSetup: boolean;
  onFinish: () => void;
  onClose: () => void;
}

interface TourSlide {
  badge: string;
  title: string;
  description: string;
  gradient: string;
  renderVisual: () => React.ReactNode;
  highlights: Array<{ icon: React.ReactNode; text: string }>;
}

const SLIDES: TourSlide[] = [
  {
    badge: 'Bem-vindo(a) ao Contas AP',
    title: 'Saiba quanto você ainda pode gastar de verdade',
    description:
      'Chega de olhar o saldo da conta sem saber quanto já está comprometido com cartões, parcelas e contas fixas. Aqui você vê sua sobra real em tempo real.',
    gradient: 'from-slate-900 via-slate-900 to-emerald-950',
    renderVisual: () => (
      <div className="w-full max-w-[290px] rounded-2xl bg-slate-950/75 border border-white/15 p-3.5 text-left shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img
              src="/icon-192.png"
              alt="Ícone Contas AP"
              className="w-9 h-9 rounded-xl shadow-md"
            />
            <div>
              <p className="text-[11px] font-bold text-white leading-tight">Olá!</p>
              <p className="text-[10px] text-slate-300">Você ainda pode gastar no mês</p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
            42% livre
          </span>
        </div>
        <p className="mt-2 text-2xl font-extrabold text-emerald-400 tabular-nums">R$ 1.240,00</p>
        <p className="text-[10px] text-slate-300 mt-0.5">
          ≈ <strong className="text-white">R$ 62,00/dia</strong>{' '}
          <span className="text-slate-400">até dia 25</span>
        </p>
        <div className="mt-2.5 h-2 w-full rounded-full bg-slate-800 overflow-hidden relative">
          <div className="h-full w-[42%] rounded-full bg-emerald-400" />
          <span className="absolute top-0 bottom-0 left-[72%] w-0.5 bg-white/80" />
        </div>
      </div>
    ),
    highlights: [
      {
        icon: <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />,
        text: 'Mostra quanto sobra no mês e uma média segura de gasto diário.',
      },
      {
        icon: <BellRing className="w-4 h-4 text-amber-600 shrink-0" />,
        text: 'Barra inteligente que avisa quando é hora de dar uma segurada.',
      },
    ],
  },
  {
    badge: 'Cartões, Parcelas & Virada do Mês',
    title: 'Domine suas faturas sem se perder na virada',
    description:
      'Lance gastos em segundos, acompanhe o fim de cada parcelamento e separe automaticamente as contas que estão vencendo da fatura que está aberta hoje.',
    gradient: 'from-indigo-950 via-slate-900 to-purple-950',
    renderVisual: () => (
      <div className="w-full max-w-[290px] space-y-2 text-left">
        <div className="grid grid-cols-2 gap-1.5 bg-white/10 p-1 rounded-xl text-[10px] font-bold">
          <div className="py-1.5 px-2 rounded-lg bg-indigo-500 text-white text-center">
            Pagar · Mês atual
          </div>
          <div className="py-1.5 px-2 rounded-lg bg-emerald-500 text-slate-950 text-center">
            Gastar · Fatura aberta
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 p-3 text-white shadow-lg">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5" />
              Cartão Principal
            </span>
            <span className="font-extrabold tabular-nums">R$ 890,00</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] text-white/85">
            <span>Parcela 3/4 · faltam 1</span>
            <span className="px-1.5 py-0.5 rounded-md bg-white/20 font-bold">🎉 Quase lá!</span>
          </div>
        </div>
      </div>
    ),
    highlights: [
      {
        icon: <CreditCard className="w-4 h-4 text-indigo-600 shrink-0" />,
        text: 'Informe a fatura base do banco, detalhe parcelas/assinaturas e lance compras novas com 2 toques.',
      },
      {
        icon: <CalendarClock className="w-4 h-4 text-emerald-600 shrink-0" />,
        text: 'Projeção automática dos próximos meses e lista de prestações ordenadas pelas que terminam primeiro.',
      },
    ],
  },
  {
    badge: 'Divisão da Casa (Opcional)',
    title: 'Divide contas com alguém? Resolva em 1 Pix único',
    description:
      'Se você mora junto ou divide despesas com parceiro(a) ou amigo(a), o app cruza contas fixas, reservas e compras nos cartões dos dois automaticamente.',
    gradient: 'from-emerald-950 via-teal-900 to-emerald-900',
    renderVisual: () => (
      <div className="w-full max-w-[290px] rounded-2xl bg-black/25 border border-white/15 p-3.5 text-left shadow-xl">
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          Encontro de Contas
        </p>
        <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">Pix único: R$ 685,00</p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
          <div className="rounded-lg bg-white/10 p-2">
            <p className="text-emerald-200">Sua parte nas contas</p>
            <p className="font-bold text-white tabular-nums">R$ 1.250,00</p>
          </div>
          <div className="rounded-lg bg-white/10 p-2">
            <p className="text-emerald-200">Parte dele(a) abatida</p>
            <p className="font-bold text-white tabular-nums">− R$ 565,00</p>
          </div>
        </div>
      </div>
    ),
    highlights: [
      {
        icon: <Users className="w-4 h-4 text-emerald-600 shrink-0" />,
        text: 'Gera resumo transparente pronto para copiar e mandar no WhatsApp com valor cheio e parte de cada um.',
      },
      {
        icon: <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />,
        text: 'Prefere usar só para suas finanças pessoais? Basta escolher o modo individual no próximo passo!',
      },
    ],
  },
  {
    badge: 'Privacidade & Personalização',
    title: 'Seus dados ficam só com você — e com a sua cara',
    description:
      'Feito para funcionar direto no celular como um app de verdade, sem exigir cadastro obrigatório e com total privacidade.',
    gradient: 'from-rose-950 via-pink-900 to-fuchsia-950',
    renderVisual: () => (
      <div className="w-full max-w-[290px] grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3 flex flex-col items-center gap-1.5">
          <Lock className="w-5 h-5 text-pink-200" />
          <span className="text-[10px] font-bold text-white leading-tight">100% local e privado</span>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3 flex flex-col items-center gap-1.5">
          <Palette className="w-5 h-5 text-amber-200" />
          <span className="text-[10px] font-bold text-white leading-tight">5 temas visuais</span>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3 flex flex-col items-center gap-1.5">
          <Smartphone className="w-5 h-5 text-emerald-200" />
          <span className="text-[10px] font-bold text-white leading-tight">App na tela inicial</span>
        </div>
      </div>
    ),
    highlights: [
      {
        icon: <Lock className="w-4 h-4 text-emerald-600 shrink-0" />,
        text: 'Tudo é salvo no seu próprio aparelho (ninguém acessa seus números), com backup simples em 1 toque na aba de Ajustes.',
      },
      {
        icon: <Smartphone className="w-4 h-4 text-indigo-600 shrink-0" />,
        text: 'Dica no iPhone (Safari): toque em Compartilhar → "Adicionar à Tela de Início" para usar em tela cheia e offline.',
      },
      {
        icon: <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />,
        text: 'Dica no Android (Chrome): toque no menu ⋮ (canto superior direito) → "Instalar aplicativo" ou "Adicionar à tela inicial".',
      },
    ],
  },
];

export const WelcomeTourModal: React.FC<WelcomeTourModalProps> = ({
  isOpen,
  isFirstSetup,
  onFinish,
  onClose,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) setSlideIdx(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFirstSetup) onFinish();
        else onClose();
      } else if (e.key === 'ArrowRight') {
        setSlideIdx((i) => Math.min(SLIDES.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isFirstSetup, onFinish, onClose]);

  if (!isOpen) return null;

  const slide = SLIDES[slideIdx];
  const isFirst = slideIdx === 0;
  const isLast = slideIdx === SLIDES.length - 1;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (dx < -45 && !isLast) setSlideIdx((i) => i + 1);
    if (dx > 45 && !isFirst) setSlideIdx((i) => i - 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 animate-backdrop-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (isFirstSetup) onFinish();
          else onClose();
        }
      }}
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden animate-sheet-up"
      >
        {/* Hero ilustrativo do slide */}
        <div
          className={`relative bg-gradient-to-br ${slide.gradient} text-white px-5 pt-5 pb-6 flex flex-col items-center text-center transition-all duration-300`}
        >
          <div className="w-full flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/15 text-white/95">
              {slide.badge}
            </span>
            <button
              type="button"
              onClick={isFirstSetup ? onFinish : onClose}
              className="inline-flex items-center gap-1 text-xs font-semibold text-white/80 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 transition"
              aria-label={isFirstSetup ? 'Pular apresentação' : 'Fechar'}
            >
              {isFirstSetup ? (
                <span>Pular</span>
              ) : (
                <X className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="w-full flex justify-center py-1">{slide.renderVisual()}</div>
        </div>

        {/* Conteúdo explicativo */}
        <div className="px-5 pt-5 pb-5 overflow-y-auto space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold text-slate-900 leading-snug">
              {slide.title}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">{slide.description}</p>
          </div>

          <div className="space-y-2">
            {slide.highlights.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 px-3 py-2.5"
              >
                <div className="pt-0.5">{item.icon}</div>
                <p className="text-xs text-slate-700 leading-snug">{item.text}</p>
              </div>
            ))}
          </div>

          {/* Indicadores de página */}
          <div className="flex items-center justify-center gap-1.5 pt-1">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Ir para slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === slideIdx ? 'w-6 bg-emerald-600' : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          {/* Botões de navegação */}
          <div className="flex items-center gap-2 pt-1 pb-safe">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={isFirstSetup ? onFinish : onClose}
                className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold shadow-lg shadow-emerald-600/25 inline-flex items-center justify-center gap-1.5 transition"
              >
                {isFirstSetup ? 'Configurar meu perfil' : 'Entendi, voltar ao app'}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSlideIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
                className="flex-1 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                Próximo
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
