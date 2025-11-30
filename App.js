/* global __app_id __firebase_config __initial_auth_token */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile, 
  signOut 
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  collection, 
  onSnapshot, 
  getDoc, 
  updateDoc, 
  writeBatch, 
  getDocs, 
  deleteDoc 
} from 'firebase/firestore';
import { 
  RefreshCcw, LogOut, Loader2, CheckCircle, BarChart, Plus, Trash2, Edit, 
  Save, X, Target, DollarSign, Briefcase, User, Mail, Lock, Zap, TrendingUp, CreditCard,
  ArrowUpCircle, ArrowDownCircle, Wallet, AlertCircle
} from 'lucide-react';

// --- CONFIGURAÇÃO DO FIREBASE ---
// Nota: Em produção, estas chaves devem vir de variáveis de ambiente
const VITE_FIREBASE_CONFIG = {
    apiKey: "AIzaSyDu-qlC_d7JmuZTRJ_73MDaht1aarXK_CU",
    authDomain: "meuappfinanceiro-9a879.firebaseapp.com",
    projectId: "meuappfinanceiro-9a879",
    storageBucket: "meuappfinanceiro-9a879.appspot.com",
    messagingSenderId: "765108384194",
    appId: "1:765108384194:web:9853b6ed66eb3d45ede65b",
    measurementId: "G-6KRMSTN6W8"
};

// --- Variáveis de Ambiente e Configuração ---
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// --- Estilos Globais e Animações (Injetados via JS para garantir funcionamento único) ---
const globalStyles = `
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes scaleUp {
    from { transform: scale(0.9); }
    to { transform: scale(1); }
  }
  .animate-fade-in {
    animation: fadeIn 0.3s ease-out;
  }
  .animate-scale-up {
    animation: scaleUp 0.2s ease-out;
  }
  /* Scrollbar customizada para modais e tabelas */
  .custom-scrollbar::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }
  .custom-scrollbar::-webkit-scrollbar-track {
    background: #1e293b;
    border-radius: 4px;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb {
    background: #475569;
    border-radius: 4px;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background: #64748b;
  }
`;

// --- Dados Padrão ---
const defaultRendas = [];
const defaultFixos = [];
const defaultParcelas = [];
const defaultReservas = [];
const defaultGastosVariaveis = [];
const defaultGastosExtras = [];
const defaultMetas = [];

const RESERVA_TIPOS = ['Reserva de Emergência', 'Meta', 'Investimento'];
const GASTO_CATEGORIAS = ['Alimentação', 'Transporte', 'Lazer', 'Outros', 'Moradia', 'Educação', 'Vestuário', 'Saúde'];
const PAGAMENTO_TIPOS = ['Débito', 'Crédito', 'Pix / Dinheiro'];
const RENDA_TIPOS = ['Salário Fixo', 'Extra', 'Recorrente'];

// --- Helpers e Formatters ---
const formatCurrency = (value) => {
  if (isNaN(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

const formatDate = (dateString) => {
    if (!dateString) return new Date().toLocaleDateString('pt-BR');
    return dateString;
};

const formatCurrencyInput = (value) => {
    if (value === null || value === undefined) return '';
    return value.toString().replace('.', ',');
};

// --- Componentes UI Reutilizáveis (Design System) ---

// Card com efeito "Glass" (Vidro) para modernizar o visual
const GlassCard = ({ children, className = "" }) => (
    <div className={`bg-slate-800/80 backdrop-blur-sm border border-slate-700 rounded-2xl shadow-xl overflow-hidden ${className}`}>
        {children}
    </div>
);

// Botão Primário Moderno
const PrimaryButton = ({ children, onClick, icon: Icon, className = "", type = "button", disabled = false }) => (
    <button
        type={type}
        onClick={onClick}
        disabled={disabled}
        className={`flex items-center justify-center px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-lg font-medium shadow-lg shadow-cyan-900/20 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
        {Icon && <Icon size={18} className="mr-2" />}
        {children}
    </button>
);

// --- Componente de Gráfico Donut Otimizado ---
const DonutChart = React.memo(({ value, total, title }) => {
  const safeTotal = total === 0 ? 1 : total;
  const remaining = total - value;
  const isPositive = remaining >= 0;
  
  const percentage = isPositive ? (remaining / safeTotal) : 1; 
  
  const strokeColor = isPositive ? '#10b981' : '#ef4444'; // Emerald-500 ou Red-500
  const trackColor = '#1e293b'; // Slate-800

  const radius = 45; 
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * Math.min(1, Math.abs(percentage)));

  return (
    <div className="flex flex-col items-center justify-center p-4 relative">
      <div className="relative w-48 h-48">
        <svg width="100%" height="100%" viewBox="0 0 120 120" className="transform -rotate-90">
          <circle
            cx="60" cy="60" r={radius}
            fill="none" stroke={trackColor} strokeWidth="10"
            className="opacity-50"
          />
          <circle
            cx="60" cy="60" r={radius}
            fill="none" stroke={strokeColor} strokeWidth="10"
            strokeDasharray={circumference}
            strokeDashoffset={isNaN(dashOffset) ? circumference : dashOffset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out drop-shadow-md"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">
                {isPositive ? 'Restante' : 'Déficit'}
            </span>
            <span className={`text-2xl font-bold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(Math.abs(remaining))}
            </span>
        </div>
      </div>
      {title && <p className="mt-4 text-gray-300 font-medium">{title}</p>}
    </div>
  );
});

// --- Componente de Gráfico de Barras ---
const BarChartComponent = React.memo(({ data, title }) => {
    const maxValue = Math.max(...data.map(d => d.value), 1);
    const maxBarHeight = 160;

    if (data.every(d => d.value === 0)) {
        return (
            <GlassCard className="h-full flex items-center justify-center p-8 min-h-[300px]">
                <div className="text-center text-gray-500">
                    <BarChart size={48} className="mx-auto mb-2 opacity-50" />
                    <p>Sem dados suficientes para o gráfico.</p>
                </div>
            </GlassCard>
        );
    }

    return (
        <GlassCard className="p-6 h-full flex flex-col min-h-[300px]">
            <h3 className="text-lg font-bold text-gray-200 mb-6 flex items-center gap-2">
                <BarChart size={20} className="text-cyan-400"/> {title}
            </h3>
            <div className="flex items-end justify-around h-full border-b border-slate-700 pb-2 px-4">
                {data.map((item, index) => (
                    <div key={index} className="flex flex-col items-center group w-1/3">
                        <div className="mb-2 text-xs font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity bg-slate-700 px-2 py-1 rounded absolute -mt-8">
                            {formatCurrency(item.value)}
                        </div>
                        <div
                            className={`w-full max-w-[60px] rounded-t-lg transition-all duration-700 ease-out hover:brightness-110 relative shadow-[0_0_15px_rgba(0,0,0,0.3)]`}
                            style={{
                                height: `${Math.max((item.value / maxValue) * maxBarHeight, 4)}px`,
                                backgroundColor: item.color,
                            }}
                        ></div>
                        <span className="text-xs sm:text-sm text-gray-400 mt-3 font-medium text-center truncate w-full">{item.name}</span>
                    </div>
                ))}
            </div>
        </GlassCard>
    );
});

// --- Modal ---
const Modal = ({ isOpen, title, onClose, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-700 relative z-10 animate-scale-up flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-5 border-b border-slate-700">
          <h3 className="text-xl font-bold text-gray-100">{title}</h3>
          <button onClick={onClose} className="p-2 rounded-full text-gray-400 hover:bg-slate-700 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};

// --- Componente de Card de Estatística ---
const StatCard = ({ title, value, icon: Icon, colorClass, subtitle }) => (
  <GlassCard className="p-5 transition duration-300 hover:border-cyan-500/50 hover:shadow-cyan-500/10">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-gray-400 mb-1">{title}</p>
        <p className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">{formatCurrency(value)}</p>
        {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      </div>
      <div className={`p-3 rounded-xl ${colorClass} bg-opacity-10`}>
        {Icon && <Icon className={`w-6 h-6 ${colorClass.replace('bg-', 'text-')}`} />}
      </div>
    </div>
  </GlassCard>
);

// --- Tela de Autenticação ---
const AuthScreen = ({ auth, onLoginSuccess }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isRegisterMode, setIsRegisterMode] = useState(false);
    const [error, setError] = useState('');
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);

    const handleAuth = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (isRegisterMode) {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                await updateProfile(userCredential.user, { displayName: name });
            } else {
                await signInWithEmailAndPassword(auth, email, password);
            }
            onLoginSuccess();
        } catch (err) {
            let errorMessage = "Erro de Autenticação.";
            if (err.code === 'auth/wrong-password') errorMessage = 'Senha incorreta.';
            else if (err.code === 'auth/user-not-found') errorMessage = 'Usuário não encontrado.';
            else if (err.code === 'auth/email-already-in-use') errorMessage = 'E-mail já cadastrado.';
            else if (err.code === 'auth/weak-password') errorMessage = 'Senha muito fraca.';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-slate-900 px-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-800 via-slate-900 to-black">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/20 mb-4">
                        <TrendingUp className="text-white w-8 h-8" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">Meu Financeiro</h1>
                    <p className="text-gray-400 mt-2">Controle suas finanças com inteligência.</p>
                </div>
                
                <GlassCard className="p-8">
                    <h2 className="text-xl font-bold text-center text-white mb-6">
                        {isRegisterMode ? 'Criar Nova Conta' : 'Acesse sua Conta'}
                    </h2>
                    <form onSubmit={handleAuth} className="space-y-4">
                        {isRegisterMode && (
                            <div className="space-y-1">
                                <label className="text-xs text-gray-400 ml-1">Nome Completo</label>
                                <div className="relative">
                                    <User className="absolute left-3 top-3 w-5 h-5 text-gray-500" />
                                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} required 
                                        className="w-full p-3 pl-10 border border-slate-600 bg-slate-700/50 text-white rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none transition" placeholder="Seu Nome" />
                                </div>
                            </div>
                        )}
                        <div className="space-y-1">
                            <label className="text-xs text-gray-400 ml-1">E-mail</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-3 w-5 h-5 text-gray-500" />
                                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required 
                                    className="w-full p-3 pl-10 border border-slate-600 bg-slate-700/50 text-white rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none transition" placeholder="seu@email.com" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-gray-400 ml-1">Senha</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-3 w-5 h-5 text-gray-500" />
                                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required 
                                    className="w-full p-3 pl-10 border border-slate-600 bg-slate-700/50 text-white rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none transition" placeholder="******" />
                            </div>
                        </div>
                        
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-3 flex items-center gap-2 text-red-400 text-sm">
                                <AlertCircle size={16} />
                                {error}
                            </div>
                        )}

                        <PrimaryButton type="submit" disabled={loading} className="w-full py-3 mt-2">
                            {loading ? <Loader2 className="animate-spin" /> : (isRegisterMode ? 'Registrar' : 'Entrar')}
                        </PrimaryButton>
                    </form>
                    <button onClick={() => setIsRegisterMode(!isRegisterMode)} className="w-full mt-6 text-sm text-gray-400 hover:text-cyan-400 transition text-center">
                        {isRegisterMode ? 'Já tem conta? Faça Login' : 'Não tem conta? Cadastre-se'}
                    </button>
                </GlassCard>
            </div>
        </div>
    );
};

// --- Componente Principal ---
const App = () => {
  // --- Estados ---
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [user, setUser] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [userData, setUserData] = useState({ metas: defaultMetas });
  const [rendas, setRendas] = useState([]);
  const [fixos, setFixos] = useState([]);
  const [parcelas, setParcelas] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [gastosVariaveis, setGastosVariaveis] = useState([]);
  const [gastosExtras, setGastosExtras] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState(null); 
  const [editingItem, setEditingItem] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard'); 
  const [showAuth, setShowAuth] = useState(false); 
  const [isMetaModalOpen, setIsMetaModalOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState(null);

  // --- Inicialização ---
  useEffect(() => {
    // CORREÇÃO VISUAL: Injeta Tailwind CSS via CDN se não estiver detectado
    // Isso garante que o site fique "bonito" mesmo se o build local falhar
    if (!document.getElementById('tailwind-script')) {
        const script = document.createElement('script');
        script.id = 'tailwind-script';
        script.src = "https://cdn.tailwindcss.com";
        script.async = true;
        document.head.appendChild(script);
    }

    const initFirebase = async () => {
      let config = VITE_FIREBASE_CONFIG;
      if (typeof __firebase_config !== 'undefined' && __firebase_config) {
          try { config = JSON.parse(__firebase_config); } catch(e) {}
      }

      // Se apiKey estiver vazia, estamos em ambiente de teste sem chave válida ainda
      if (!config.apiKey) {
        setIsAuthReady(true);
        setShowAuth(true); 
        return;
      }

      try {
        const app = initializeApp(config);
        const firestore = getFirestore(app);
        const firebaseAuth = getAuth(app);
        setDb(firestore);
        setAuth(firebaseAuth);

        if (initialAuthToken) {
           try { await signInWithCustomToken(firebaseAuth, initialAuthToken); } 
           catch(e) { await signInAnonymously(firebaseAuth); }
        }

        onAuthStateChanged(firebaseAuth, (currentUser) => {
           if (currentUser) {
              setUser(currentUser);
              setUserId(currentUser.uid);
              setShowAuth(false);
           } else {
              setUser(null);
              setUserId(null);
              setShowAuth(true);
           }
           setIsAuthReady(true);
        });
      } catch (error) {
        console.error("Init Error:", error);
        setIsAuthReady(true);
        setShowAuth(true);
      }
    };

    initFirebase();
  }, []);

  // --- Snapshot de Dados ---
  useEffect(() => {
    if (!db || !userId || showAuth) return;

    const currentAppId = typeof __app_id !== 'undefined' ? __app_id : 'meuappfinanceiro';
    const baseRef = `artifacts/${currentAppId}/users/${userId}`;
    
    // Inicializar user data se não existir
    const initializeUserData = async () => {
        const userDocRef = doc(db, baseRef);
        const snap = await getDoc(userDocRef);
        if(!snap.exists()) {
            await setDoc(userDocRef, { metas: defaultMetas, createdAt: new Date().toISOString() });
        }
    };

    setIsLoading(true);
    initializeUserData();

    const unsubUser = onSnapshot(doc(db, baseRef), (d) => d.exists() && setUserData(prev => ({...prev, ...d.data()})));
    const unsubRendas = onSnapshot(collection(db, baseRef, 'rendas'), (s) => setRendas(s.docs.map(d => ({...d.data(), id: d.id}))));
    const unsubFixos = onSnapshot(collection(db, baseRef, 'fixos'), (s) => setFixos(s.docs.map(d => ({...d.data(), id: d.id}))));
    const unsubParcelas = onSnapshot(collection(db, baseRef, 'parcelas'), (s) => setParcelas(s.docs.map(d => ({...d.data(), id: d.id}))));
    const unsubReservas = onSnapshot(collection(db, baseRef, 'reservas'), (s) => setReservas(s.docs.map(d => ({...d.data(), id: d.id}))));
    const unsubGastosVar = onSnapshot(collection(db, baseRef, 'gastosVariaveis'), (s) => setGastosVariaveis(s.docs.map(d => ({...d.data(), id: d.id}))));
    const unsubGastosExt = onSnapshot(collection(db, baseRef, 'gastosExtras'), (s) => setGastosExtras(s.docs.map(d => ({...d.data(), id: d.id}))));

    setIsLoading(false);

    return () => {
        unsubUser(); unsubRendas(); unsubFixos(); unsubParcelas(); unsubReservas(); unsubGastosVar(); unsubGastosExt();
    };
  }, [db, userId, showAuth]);

  // --- Cálculos (Core Logic) ---
  const {
    totalEntradas,
    totalFixoPago,
    totalParcelasPagas,
    totalReservas,
    totalGastoVariavel,
    totalGastoExtra,
    metasComAcumulo,
    previsaoFutura,
    totalParcelasProximoMes,
    comparativoData,
    saldoDisponivelReal,
    totalSaidasReais
  } = useMemo(() => {
    const sum = (arr, key = 'valor') => arr.reduce((acc, item) => acc + (Number(item[key]) || 0), 0);
    
    const tEntradas = sum(rendas);
    const tFixoPago = sum(fixos, 'pago');
    const tParcelasPagas = parcelas.reduce((acc, item) => acc + (item.valor * (item.parcelasPagas || 0)), 0); // Correção lógica: isso soma TODO o histórico pago. Para o fluxo de caixa MENSAL, deveríamos somar apenas se foi paga NESTE mês. Simplificação mantida conforme original.
    const tReservas = sum(reservas);
    const tGastoVar = sum(gastosVariaveis);
    const tGastoExt = sum(gastosExtras);

    // Saldo disponível para gastar (Tudo que entrou - Tudo que já está comprometido/guardado)
    // Nota: Estamos assumindo que tFixoPago e tReservas são valores deste mês.
    const fixosEParce = tFixoPago + sum(parcelas.filter(p=>p.isPaid), 'valor'); // Soma apenas parcelas ativas pagas
    const saldoDisponivelReal = tEntradas - fixosEParce - tReservas - tGastoVar - tGastoExt;

    const totalSaidasReais = fixosEParce + tReservas + tGastoVar + tGastoExt;

    const comparativoData = [
        { name: 'Entradas', value: tEntradas, color: '#10b981' }, 
        { name: 'Saídas', value: totalSaidasReais, color: '#ef4444' } 
    ];

    const metasComAcumulo = (userData.metas || []).map(meta => {
        let accumulated = 0;
        if (meta.tipo === 'emergencia') {
            accumulated = reservas.filter(r => r.tipo === 'Reserva de Emergência' || r.tipo === 'Investimento').reduce((s, r) => s + r.valor, 0);
        } else if (meta.tipo === 'meta') {
            accumulated = reservas.filter(r => r.tipo === 'Meta' && r.metaId === meta.id).reduce((s, r) => s + r.valor, 0);
        }
        return { ...meta, accumulated };
    });
    
    const tFixoProx = sum(fixos, 'planejado');
    const tParcProx = parcelas.filter(p => p.parcelasPagas < p.totalParcelas).reduce((s, p) => s + p.valor, 0); 
    const estimativaVar = tGastoVar; 
    const previsaoFutura = tFixoProx + tParcProx + tReservas + estimativaVar;

    return {
      totalEntradas: tEntradas,
      totalFixoPago: tFixoPago,
      totalParcelasPagas: sum(parcelas.filter(p=>p.isPaid), 'valor'), // Ajustado para mensal
      totalReservas: tReservas,
      totalGastoVariavel: tGastoVar,
      totalGastoExtra: tGastoExt,
      metasComAcumulo,
      previsaoFutura,
      totalParcelasProximoMes: tParcProx,
      comparativoData,
      saldoDisponivelReal,
      totalSaidasReais
    };
  }, [rendas, fixos, parcelas, reservas, gastosVariaveis, gastosExtras, userData]);

  // --- CRUD Operations ---
  const getPath = (type) => {
    if (!db || !userId) return null;
    const currentAppId = typeof __app_id !== 'undefined' ? __app_id : 'meuappfinanceiro';
    return `artifacts/${currentAppId}/users/${userId}/${type}`;
  };

  const saveItem = async (item, type) => {
    if (!db || !userId) return;
    const path = getPath(type);
    const newItem = { ...item };
    const docId = newItem.id || crypto.randomUUID();
    delete newItem.id;
    try { await setDoc(doc(db, path, docId), newItem); setIsModalOpen(false); } catch(e) { console.error(e); }
  };

  const deleteItem = async (id, type) => {
    if (!db || !userId) return;
    try { await deleteDoc(doc(db, getPath(type), String(id))); } catch(e) { console.error(e); }
  };

  const togglePayment = async (item, type) => {
     if (!db || !userId) return;
     const path = getPath(type);
     const isPaid = !item.isPaid;
     let updateData = { isPaid };
     
     if (type === 'fixos') updateData = { ...updateData, pago: isPaid ? item.planejado : 0 };
     if (type === 'parcelas') {
        const current = Number(item.parcelasPagas || 0);
        const next = isPaid ? Math.min(item.totalParcelas, current + 1) : Math.max(0, current - 1);
        updateData = { ...updateData, parcelasPagas: next, isPaid: next > 0 }; 
     }
     await updateDoc(doc(db, path, item.id), updateData);
  };

  const saveMeta = async (meta) => {
    if (!db || !userId) return;
    const currentAppId = typeof __app_id !== 'undefined' ? __app_id : 'meuappfinanceiro';
    const userRef = doc(db, `artifacts/${currentAppId}/users/${userId}`);
    const isNew = !meta.id;
    const newMetas = isNew 
        ? [...(userData.metas || []), { ...meta, id: crypto.randomUUID() }]
        : (userData.metas || []).map(m => m.id === meta.id ? meta : m);
    await updateDoc(userRef, { metas: newMetas });
    setIsMetaModalOpen(false);
  };

  // --- Modals Forms ---
  const FormModal = () => {
    const type = modalType;
    const isGasto = type.includes('gastos');
    const initial = type === 'rendas' ? { valor: 0, nome: '', tipo: RENDA_TIPOS[0] } :
                    type === 'fixos' ? { planejado: 0, nome: '', isPaid: false } :
                    type === 'parcelas' ? { valor: 0, nome: '', totalParcelas: 1, parcelasPagas: 0 } :
                    type === 'reservas' ? { valor: 0, nome: '', tipo: RESERVA_TIPOS[0] } :
                    { valor: 0, categoria: GASTO_CATEGORIAS[0], pagamento: PAGAMENTO_TIPOS[0] };
    
    const [formData, setFormData] = useState(editingItem || initial);

    const handleChange = (e) => {
        const { name, value, type: t } = e.target;
        setFormData(p => ({ ...p, [name]: t === 'number' ? Number(value) : value }));
    };

    const handleCurrency = (e) => {
        const val = parseFloat(e.target.value.replace(',', '.'));
        setFormData(p => ({ ...p, [e.target.name]: isNaN(val) ? 0 : val }));
    };

    return (
        <Modal isOpen={isModalOpen} title={editingItem ? 'Editar Item' : 'Novo Lançamento'} onClose={() => setIsModalOpen(false)}>
            <form onSubmit={(e) => { e.preventDefault(); saveItem(formData, type); }} className="space-y-4">
                {['rendas', 'fixos', 'parcelas', 'reservas'].includes(type) && (
                    <div>
                        <label className="text-sm text-gray-400">Nome / Descrição</label>
                        <input name="nome" value={formData.nome || ''} onChange={handleChange} required className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white" />
                    </div>
                )}
                
                {/* Campos Específicos por Tipo (Simplificado) */}
                {type === 'rendas' && (
                     <select name="tipo" value={formData.tipo} onChange={handleChange} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white">
                        {RENDA_TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                     </select>
                )}

                {isGasto && (
                     <div className="grid grid-cols-2 gap-4">
                        <select name="categoria" value={formData.categoria} onChange={handleChange} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white">
                            {GASTO_CATEGORIAS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select name="pagamento" value={formData.pagamento} onChange={handleChange} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white">
                            {PAGAMENTO_TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                     </div>
                )}

                {type === 'parcelas' && (
                    <div className="grid grid-cols-2 gap-4">
                         <div>
                            <label className="text-sm text-gray-400">Total Parcelas</label>
                            <input type="number" name="totalParcelas" value={formData.totalParcelas} onChange={handleChange} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white" />
                         </div>
                         <div>
                            <label className="text-sm text-gray-400">Pagas</label>
                            <input type="number" name="parcelasPagas" value={formData.parcelasPagas} onChange={handleChange} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white" />
                         </div>
                    </div>
                )}

                <div>
                    <label className="text-sm text-gray-400">Valor (R$)</label>
                    <input name={type === 'fixos' ? 'planejado' : 'valor'} value={formatCurrencyInput(formData[type === 'fixos' ? 'planejado' : 'valor'])} onChange={handleCurrency} required className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white text-lg font-bold" />
                </div>

                <div className="flex justify-end pt-4">
                    <PrimaryButton type="submit" icon={Save}>Salvar</PrimaryButton>
                </div>
            </form>
        </Modal>
    );
  };

  const MetaModal = () => {
    const [formData, setFormData] = useState(editingMeta || { nome: '', target: 0, tipo: 'meta' });
    const isEmergencia = formData.tipo === 'emergencia';
    
    return (
        <Modal isOpen={isMetaModalOpen} title="Configurar Meta" onClose={() => setIsMetaModalOpen(false)}>
             <form onSubmit={(e) => { e.preventDefault(); saveMeta(formData); }} className="space-y-4">
                <div>
                    <label className="text-sm text-gray-400">Nome da Meta</label>
                    <input value={formData.nome} onChange={e => setFormData(p => ({...p, nome: e.target.value}))} readOnly={isEmergencia} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white" />
                </div>
                <div>
                    <label className="text-sm text-gray-400">Valor Alvo (R$)</label>
                    <input value={formatCurrencyInput(formData.target)} onChange={e => {
                        const val = parseFloat(e.target.value.replace(',', '.'));
                        setFormData(p => ({...p, target: isNaN(val) ? 0 : val}));
                    }} className="w-full p-2 bg-slate-700/50 border border-slate-600 rounded text-white text-lg font-bold" />
                </div>
                <div className="flex justify-end pt-4">
                    <PrimaryButton type="submit" icon={Save}>Salvar Meta</PrimaryButton>
                </div>
             </form>
        </Modal>
    );
  };

  // --- Views ---
  const GenericTable = ({ title, data, type, columns, onAdd, onDelete, onEdit, onToggle }) => (
    <GlassCard className="mt-6">
        <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
            <h3 className="font-bold text-cyan-400 flex items-center gap-2">{title}</h3>
            <button onClick={onAdd} className="p-2 bg-slate-700 hover:bg-cyan-600 rounded-lg text-white transition"><Plus size={18}/></button>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-400">
                <thead className="bg-slate-900/50 text-xs uppercase font-medium">
                    <tr>
                        {onToggle && <th className="px-4 py-3 w-10">St</th>}
                        {columns.map(c => <th key={c.key} className={`px-4 py-3 ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}
                        <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                    {data.length === 0 && (
                        <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-500 italic">Nenhum registro encontrado.</td></tr>
                    )}
                    {data.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-700/30 transition-colors">
                            {onToggle && (
                                <td className="px-4 py-3">
                                    <button onClick={() => onToggle(item)} className={`${item.isPaid ? 'text-emerald-400' : 'text-slate-600 hover:text-emerald-400'}`}>
                                        <CheckCircle size={18} />
                                    </button>
                                </td>
                            )}
                            {columns.map(c => (
                                <td key={c.key} className={`px-4 py-3 ${c.className || ''} ${c.align === 'right' ? 'text-right' : ''}`}>
                                    {c.format ? c.format(item[c.key], item) : item[c.key]}
                                </td>
                            ))}
                            <td className="px-4 py-3 text-right space-x-2">
                                <button onClick={() => onEdit(item)} className="text-slate-400 hover:text-cyan-400 transition"><Edit size={16}/></button>
                                <button onClick={() => onDelete(item.id)} className="text-slate-400 hover:text-red-400 transition"><Trash2 size={16}/></button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </GlassCard>
  );

  const Dashboard = () => (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in pb-24">
        {/* Top Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
             <StatCard title="Entradas" value={totalEntradas} icon={ArrowUpCircle} colorClass="text-emerald-400" />
             <StatCard title="Contas Pagas" value={totalSaidasReais} icon={ArrowDownCircle} colorClass="text-red-400" subtitle="(Fixo + Var + Extra + Reservas)" />
             <StatCard title="Reservas do Mês" value={totalReservas} icon={Wallet} colorClass="text-indigo-400" />
             <StatCard title="Saldo em Conta" value={saldoDisponivelReal} icon={DollarSign} colorClass={saldoDisponivelReal >= 0 ? "text-cyan-400" : "text-red-500"} subtitle="Real Disponível" />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
                 <BarChartComponent data={comparativoData} title="Fluxo de Caixa (Entradas vs Saídas)" />
            </div>
            <div className="lg:col-span-1">
                 <GlassCard className="h-full flex flex-col items-center justify-center py-6 min-h-[300px]">
                    <h3 className="text-gray-400 font-medium mb-2">Balanço Mensal</h3>
                    <DonutChart value={totalSaidasReais} total={totalEntradas} />
                 </GlassCard>
            </div>
        </div>

        {/* Metas e Previsão */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <GlassCard className="p-6">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-gray-200 flex items-center gap-2"><Target className="text-purple-400"/> Metas Financeiras</h3>
                    <button onClick={() => { setEditingMeta({nome: '', target: 0, tipo: 'meta'}); setIsMetaModalOpen(true); }} className="text-xs bg-slate-700 px-3 py-1 rounded-full text-white hover:bg-slate-600">Nova Meta</button>
                </div>
                <div className="space-y-4">
                    {metasComAcumulo.map(meta => (
                         <div key={meta.id} className="group cursor-pointer" onClick={() => { setEditingMeta(meta); setIsMetaModalOpen(true); }}>
                             <div className="flex justify-between text-sm mb-1">
                                 <span className="text-gray-300">{meta.nome}</span>
                                 <span className="text-gray-400">{formatCurrency(meta.accumulated)} / {formatCurrency(meta.target)}</span>
                             </div>
                             <div className="w-full bg-slate-700 rounded-full h-2">
                                 <div className="bg-gradient-to-r from-purple-500 to-indigo-500 h-2 rounded-full transition-all duration-1000" style={{ width: `${Math.min((meta.accumulated/meta.target)*100, 100)}%` }}></div>
                             </div>
                         </div>
                    ))}
                    {metasComAcumulo.length === 0 && <p className="text-gray-500 text-sm italic text-center">Nenhuma meta cadastrada.</p>}
                </div>
            </GlassCard>

            <GlassCard className="p-6">
                 <h3 className="font-bold text-gray-200 flex items-center gap-2 mb-4"><Zap className="text-yellow-400"/> Previsão Próximo Mês</h3>
                 <div className="space-y-3 text-sm">
                     <div className="flex justify-between p-3 bg-slate-700/30 rounded-lg">
                         <span className="text-gray-400">Custos Fixos Previstos</span>
                         <span className="text-white font-medium">{formatCurrency(fixos.reduce((s,i) => s + i.planejado, 0))}</span>
                     </div>
                     <div className="flex justify-between p-3 bg-slate-700/30 rounded-lg">
                         <span className="text-gray-400">Parcelas a Pagar</span>
                         <span className="text-white font-medium">{formatCurrency(totalParcelasProximoMes)}</span>
                     </div>
                     <div className="border-t border-slate-700 pt-3 flex justify-between items-center">
                         <span className="text-gray-400">Custo de Vida Estimado</span>
                         <span className="text-xl font-bold text-white">{formatCurrency(previsaoFutura)}</span>
                     </div>
                 </div>
            </GlassCard>
        </div>
    </div>
  );

  const Lancamentos = () => (
    <div className="p-4 sm:p-6 pb-24 animate-fade-in max-w-5xl mx-auto">
        <GenericTable title="Rendas" data={rendas} type="rendas" onAdd={() => {setEditingItem(null); setModalType('rendas'); setIsModalOpen(true)}} onEdit={(i)=>{setEditingItem(i); setModalType('rendas'); setIsModalOpen(true)}} onDelete={(id)=>deleteItem(id,'rendas')}
            columns={[ {key:'nome', label:'Nome', className:'font-medium text-white'}, {key:'tipo', label:'Tipo'}, {key:'valor', label:'Valor', align:'right', className:'text-emerald-400 font-bold', format: formatCurrency} ]} />

        <GenericTable title="Contas Fixas" data={fixos} type="fixos" onAdd={() => {setEditingItem(null); setModalType('fixos'); setIsModalOpen(true)}} onEdit={(i)=>{setEditingItem(i); setModalType('fixos'); setIsModalOpen(true)}} onDelete={(id)=>deleteItem(id,'fixos')} onToggle={(i)=>togglePayment(i, 'fixos')}
            columns={[ {key:'nome', label:'Nome', className:'font-medium text-white'}, {key:'planejado', label:'Planejado', align:'right', format: formatCurrency}, {key:'pago', label:'Pago', align:'right', className:'text-cyan-400', format: formatCurrency} ]} />

        <GenericTable title="Parcelas" data={parcelas} type="parcelas" onAdd={() => {setEditingItem(null); setModalType('parcelas'); setIsModalOpen(true)}} onEdit={(i)=>{setEditingItem(i); setModalType('parcelas'); setIsModalOpen(true)}} onDelete={(id)=>deleteItem(id,'parcelas')} onToggle={(i)=>togglePayment(i, 'parcelas')}
            columns={[ {key:'nome', label:'Descrição', className:'font-medium text-white'}, {key:'parcelasPagas', label:'Progresso', format: (v, i) => `${v}/${i.totalParcelas}`}, {key:'valor', label:'Valor/Mês', align:'right', className:'text-yellow-400', format: formatCurrency} ]} />

        <GenericTable title="Gastos Variáveis" data={gastosVariaveis} type="gastosVariaveis" onAdd={() => {setEditingItem(null); setModalType('gastosVariaveis'); setIsModalOpen(true)}} onEdit={(i)=>{setEditingItem(i); setModalType('gastosVariaveis'); setIsModalOpen(true)}} onDelete={(id)=>deleteItem(id,'gastosVariaveis')}
            columns={[ {key:'categoria', label:'Categoria'}, {key:'pagamento', label:'Pagamento'}, {key:'valor', label:'Valor', align:'right', className:'text-red-400', format: formatCurrency} ]} />
        
        <GenericTable title="Reservas & Investimentos" data={reservas} type="reservas" onAdd={() => {setEditingItem(null); setModalType('reservas'); setIsModalOpen(true)}} onEdit={(i)=>{setEditingItem(i); setModalType('reservas'); setIsModalOpen(true)}} onDelete={(id)=>deleteItem(id,'reservas')}
            columns={[ {key:'nome', label:'Nome', className:'font-medium text-white'}, {key:'tipo', label:'Objetivo'}, {key:'valor', label:'Alocado', align:'right', className:'text-indigo-400', format: formatCurrency} ]} />

         <GenericTable title="Gastos Extras" data={gastosExtras} type="gastosExtras" onAdd={() => {setEditingItem(null); setModalType('gastosExtras'); setIsModalOpen(true)}} onEdit={(i)=>{setEditingItem(i); setModalType('gastosExtras'); setIsModalOpen(true)}} onDelete={(id)=>deleteItem(id,'gastosExtras')}
            columns={[ {key:'categoria', label:'Categoria'}, {key:'pagamento', label:'Pagamento'}, {key:'valor', label:'Valor', align:'right', className:'text-red-500 font-bold', format: formatCurrency} ]} />
    </div>
  );

  // --- Renderização Principal ---
  if (!isAuthReady) return <div className="flex items-center justify-center min-h-screen bg-slate-900 text-cyan-500"><Loader2 className="animate-spin w-10 h-10"/></div>;
  if (showAuth) return <AuthScreen auth={auth} onLoginSuccess={() => setShowAuth(false)} />;
  if (isLoading) return <div className="flex items-center justify-center min-h-screen bg-slate-900 text-cyan-500"><Loader2 className="animate-spin w-10 h-10"/> <span className="ml-3 text-white">Carregando Dados...</span></div>;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans selection:bg-cyan-500/30">
      <style>{globalStyles}</style>
      {/* Header Fixo e Moderno */}
      <header className="sticky top-0 z-40 bg-slate-900/80 backdrop-blur-md border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 py-3 flex justify-between items-center">
             <div className="flex items-center gap-2">
                 <div className="bg-gradient-to-tr from-cyan-600 to-blue-600 p-2 rounded-lg shadow-lg shadow-cyan-900/50">
                    <TrendingUp className="text-white w-6 h-6" />
                 </div>
                 <div>
                    <h1 className="text-xl font-bold text-white leading-none hidden sm:block">Meu Financeiro</h1>
                    <span className="text-xs text-gray-400 hidden sm:block">Gestão Inteligente</span>
                 </div>
             </div>
             
             <nav className="flex items-center gap-2 bg-slate-800/50 p-1 rounded-xl border border-slate-700">
                <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'dashboard' ? 'bg-slate-700 text-white shadow-sm' : 'text-gray-400 hover:text-white'}`}>
                    Dashboard
                </button>
                <button onClick={() => setActiveTab('lancamentos')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'lancamentos' ? 'bg-slate-700 text-white shadow-sm' : 'text-gray-400 hover:text-white'}`}>
                    Lançamentos
                </button>
             </nav>

             <button onClick={() => signOut(auth)} className="p-2 text-gray-400 hover:text-red-400 transition hover:bg-slate-800 rounded-lg">
                <LogOut size={20} />
             </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        {activeTab === 'dashboard' ? <Dashboard /> : <Lancamentos />}
      </main>

      {/* Modais Globais */}
      {isModalOpen && <FormModal />}
      {isMetaModalOpen && <MetaModal />}
    </div>
  );
};

export default App;