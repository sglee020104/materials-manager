"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { AlertCircle, Plus, RefreshCw, LogOut, Users, Package, MapPin, Award, Trash2 } from "lucide-react";
import { translations } from "@/lib/translations";

type Material = {
  id: string;
  name: string;
  material_type: string;
  storage_location: string;
  storage_environment: string;
  marine_environment: boolean;
  priority: number | null;
  risk_level: string | null;
  ai_analysis: string | null;
  key_factor: string | null;
  deterioration_index: number | null;
  last_analyzed_at: string | null;
  created_at: string;
};

type User = {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'employee';
  rank: string | null;
  region: string | null;
};

const MATERIAL_KEYS = [
  "rebar", "concrete", "wood", "galvanized_steel", "asphalt", "brick", "aluminum"
];

const REGIONS_KEYS = [
  "미지정", "서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", 
  "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"
];

const RANKS_KEYS = ["미지정", "인턴", "사원", "주임", "대리", "과장", "차장", "부장"];

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  
  const [materials, setMaterials] = useState<Material[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [isAnalyzingAll, setIsAnalyzingAll] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 });
  const [registerStatus, setRegisterStatus] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'materials' | 'employees'>('materials');
  const [lang, setLang] = useState<'ko' | 'en'>('ko');

  const t = translations[lang];

  const [authData, setAuthData] = useState({ username: '', password: '', name: '' });

  const getTodayStr = () => new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    name: "",
    material_type: "rebar",
    storage_location: "서울",
    storage_environment: "indoor",
    marine_environment: false,
    created_at: getTodayStr(),
  });

  useEffect(() => {
    fetchSession();
  }, []);

  useEffect(() => {
    if (user) {
      if (activeTab === 'materials') fetchMaterials();
      if (activeTab === 'employees' && user.role === 'admin') fetchEmployees();
    }
  }, [user, activeTab]);

  const fetchSession = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthChecking(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: authData.username, password: authData.password })
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else {
      const err = await res.json();
      alert(err.error);
    }
  };

  const handleRegisterUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authData)
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else {
      const err = await res.json();
      alert(err.error);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setMaterials([]);
    setEmployees([]);
  };

  const handleSelfDelete = async () => {
    if (!confirm(t.confirmSelfDelete)) return;
    const res = await fetch('/api/auth/delete', { method: 'DELETE' });
    if (res.ok) {
      alert(t.selfDeleteSuccess);
      setUser(null);
      setMaterials([]);
      setEmployees([]);
    } else {
      alert(t.selfDeleteFail);
    }
  };

  const fetchMaterials = async () => {
    setLoading(true);
    let query = supabase.from("materials").select("*").order("created_at", { ascending: false });
    
    // 직원 필터링 (미지정이면 아무것도 안 보임, 아니면 해당 지역만)
    if (user && user.role === 'employee') {
      if (!user.region || user.region === '미지정') {
        setMaterials([]);
        setLoading(false);
        return;
      }
      query = query.eq('storage_location', user.region);
    }

    const { data, error } = await query;
    if (data) setMaterials(data);
    if (error) console.error("Supabase error:", error);
    setLoading(false);
  };

  const fetchEmployees = async () => {
    setLoading(true);
    const res = await fetch('/api/admin/employees');
    if (res.ok) {
      const data = await res.json();
      setEmployees(data.users);
    }
    setLoading(false);
  };

  const updateEmployee = async (id: string, rank: string, region: string) => {
    const res = await fetch(`/api/admin/employees/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rank, region })
    });
    if (res.ok) {
      fetchEmployees();
    } else {
      alert(t.updateFail);
    }
  };

  const deleteEmployee = async (id: string, name: string) => {
    if (!confirm(t.confirmEmpDelete)) return;
    const res = await fetch(`/api/admin/employees/${id}`, {
      method: 'DELETE'
    });
    if (res.ok) {
      fetchEmployees();
    } else {
      alert(t.deleteFail);
    }
  };

  const handleRegisterMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const insertData = {
      ...formData,
      created_at: formData.created_at ? `${formData.created_at}T00:00:00Z` : new Date().toISOString()
    };

    setRegisterStatus(t.processing);
    const { data, error } = await supabase.from("materials").insert([insertData]).select();
    if (!data || error) {
      console.error(error);
      alert(t.registerFail);
      setRegisterStatus(null);
      return;
    }

    const startDate = formData.created_at || getTodayStr();
    const today = getTodayStr();

    if (startDate < today) {
      setRegisterStatus(`📡 ${t.analyzingMsg}`);
      try {
        await fetch("/api/weather/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ location: formData.storage_location, startDate }),
        });
      } catch (err) {
        console.error("날씨 데이터 수집 실패:", err);
      }
    }

    setMaterials([data[0], ...materials]);
    setIsModalOpen(false);
    setRegisterStatus(null);
    setFormData({ ...formData, name: "", created_at: getTodayStr() });
  };

  const handleAnalyze = async (id: string, location: string) => {
    setAnalyzingId(id);
    try {
      await fetch(`/api/weather?location=${encodeURIComponent(location)}`);
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId: id }),
      });
      if (res.ok) {
        await fetchMaterials();
      } else {
        const err = await res.json();
        alert(t.analyzeErr + " " + (err.error || ""));
      }
    } catch (error) {
      alert(t.analyzeErr);
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleAnalyzeAll = async () => {
    if (materials.length === 0) return;
    setIsAnalyzingAll(true);
    setAnalyzeProgress({ current: 0, total: materials.length });
    
    for (let i = 0; i < materials.length; i++) {
      const m = materials[i];
      setAnalyzingId(m.id);
      setAnalyzeProgress({ current: i + 1, total: materials.length });
      
      try {
        await fetch(`/api/weather?location=${encodeURIComponent(m.storage_location)}`);
        await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ materialId: m.id }),
        });
      } catch (error) {
        console.error(`Error analyzing ${m.name}:`, error);
      }
    }
    
    setAnalyzingId(null);
    setIsAnalyzingAll(false);
    await fetchMaterials();
  };

  if (authChecking) {
    return <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-400">{t.loading}</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-zinc-950">
        <header className="w-full bg-zinc-900/80 backdrop-blur-md border-b border-zinc-800 p-4">
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400 text-center">
            {t.title}
          </h1>
        </header>
        <main className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-900 via-zinc-950 to-black">
          {/* Ambient Glows */}
          <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
          
          <div className="glass-panel w-full max-w-sm rounded-2xl p-8 border border-zinc-700/50 shadow-2xl bg-zinc-900/40 relative z-10">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-white mb-2">{t.loginBtn}</h2>
              <p className="text-zinc-400 text-sm">{t.loginPrompt}</p>
            </div>

            <div className="flex gap-2 mb-6">
              <button 
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${authMode === 'login' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                onClick={() => setAuthMode('login')}
              >
                {t.loginBtn}
              </button>
              <button 
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${authMode === 'register' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                onClick={() => setAuthMode('register')}
              >
                {t.registerBtn}
              </button>
            </div>

            <form onSubmit={authMode === 'login' ? handleLogin : handleRegisterUser} className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1">{t.idLabel}</label>
                <input required type="text" value={authData.username} onChange={e => setAuthData({...authData, username: e.target.value})} className="w-full bg-zinc-900/50 border border-zinc-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-brand-500 transition-colors" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">{t.pwLabel}</label>
                <input required type="password" value={authData.password} onChange={e => setAuthData({...authData, password: e.target.value})} className="w-full bg-zinc-900/50 border border-zinc-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-brand-500 transition-colors" />
              </div>
              {authMode === 'register' && (
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">{t.nameLabel}</label>
                  <input required type="text" value={authData.name} onChange={e => setAuthData({...authData, name: e.target.value})} className="w-full bg-zinc-900/50 border border-zinc-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-brand-500 transition-colors" />
                </div>
              )}
              <button type="submit" className="w-full bg-brand-600 hover:bg-brand-500 text-white font-medium py-3 rounded-lg mt-2 transition-colors shadow-lg hover:shadow-brand-500/20">
                {authMode === 'login' ? t.loginBtn : t.signupBtn}
              </button>
            </form>
          </div>
        </main>
        <footer className="w-full text-center text-zinc-500 text-sm flex flex-col items-center gap-2 py-6 border-t border-zinc-800 bg-zinc-900">
          <p>{t.inquiry} | {t.phone}</p>
          <button onClick={() => setLang(lang === 'ko' ? 'en' : 'ko')} className="text-zinc-400 hover:text-white transition-colors underline decoration-zinc-600 underline-offset-4">
            {t.toggleLang}
          </button>
        </footer>
      </div>
    );
  }

  const highRiskMaterials = materials.filter(m => m.risk_level === "위험");
  const otherMaterials = materials.filter(m => m.risk_level !== "위험");

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950">
      {/* Sticky Header separated from Main Content */}
      <header className="sticky top-0 z-40 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800 px-4 py-4 md:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex-1">
            <h1 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
              {t.title}
            </h1>
            <p className="text-zinc-400 mt-1 md:mt-2 flex flex-wrap items-center gap-2 text-xs md:text-sm">
              <span className="bg-zinc-800 px-2 py-1 rounded font-bold text-white shadow-sm">
                {user.role === 'admin' ? t.adminRole : t.ranks[(user.rank || "미지정") as keyof typeof t.ranks]}
              </span>
              <span className="truncate max-w-[200px] sm:max-w-none text-zinc-300">{user.name}{t.welcome}</span>
              {user.role === 'employee' && (
                <span className="text-brand-400 font-medium">[{t.regions[(user.region || '미지정') as keyof typeof t.regions]}]</span>
              )}
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2 md:gap-3 items-center w-full sm:w-auto justify-end">
            {user.role === 'admin' && (
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-full p-1 flex">
                <button
                  onClick={() => setActiveTab('materials')}
                  className={`flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-medium transition-colors ${activeTab === 'materials' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'}`}
                >
                  <Package size={14} className="md:w-4 md:h-4" /> 
                  <span className="hidden sm:inline">{t.tabMaterials}</span>
                  <span className="sm:hidden">자재</span>
                </button>
                <button
                  onClick={() => setActiveTab('employees')}
                  className={`flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-medium transition-colors ${activeTab === 'employees' ? 'bg-brand-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'}`}
                >
                  <Users size={14} className="md:w-4 md:h-4" /> 
                  <span className="hidden sm:inline">{t.tabEmployees}</span>
                  <span className="sm:hidden">직원</span>
                </button>
              </div>
            )}
            
            <button onClick={handleLogout} className="text-zinc-400 hover:text-red-400 p-2 md:p-2.5 transition-colors bg-zinc-900/30 hover:bg-zinc-800 rounded-full border border-zinc-800 hover:border-red-500/30 ml-auto sm:ml-0" title={t.logout}>
              <LogOut size={16} className="md:w-5 md:h-5" />
            </button>
            {user.role === 'employee' && (
              <button onClick={handleSelfDelete} className="text-red-400/80 hover:text-red-400 px-3 py-1.5 md:px-3 md:py-2 bg-red-500/10 hover:bg-red-500/20 rounded-full transition-colors flex items-center gap-1.5 text-xs md:text-sm font-medium shrink-0 border border-red-500/20 hover:border-red-500/40" title={t.deleteAccount}>
                <Trash2 size={14} className="md:w-4 md:h-4" /> 
                <span className="hidden sm:inline">{t.deleteAccount}</span>
                <span className="sm:hidden">탈퇴</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-zinc-900 via-zinc-950 to-black">
        {/* Ambient Glows */}
        <div className="absolute pointer-events-none inset-0 overflow-hidden z-0">
          <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[800px] h-[800px] bg-emerald-500/5 rounded-full blur-[120px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto p-4 md:p-8 space-y-8">
          {activeTab === 'materials' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <h2 className="text-xl md:text-2xl font-bold text-zinc-100 hidden sm:block">{t.tabMaterials}</h2>
              <div className="flex w-full sm:w-auto gap-2 sm:gap-3">
                <button
                  onClick={handleAnalyzeAll}
                  disabled={isAnalyzingAll || materials.length === 0}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white px-4 md:px-5 py-2.5 rounded-xl md:rounded-full font-medium transition-all shadow-md disabled:opacity-50 border border-zinc-700 hover:border-zinc-500 text-sm md:text-base"
                >
                  <RefreshCw size={16} className={`md:w-5 md:h-5 ${isAnalyzingAll ? "animate-spin" : ""}`} />
                  {isAnalyzingAll ? `${t.analyzing} (${analyzeProgress.current}/${analyzeProgress.total})` : t.analyzeAll}
                </button>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white px-4 md:px-5 py-2.5 rounded-xl md:rounded-full font-medium transition-all shadow-md hover:shadow-brand-500/30 text-sm md:text-base"
                >
                  <Plus size={16} className="md:w-5 md:h-5" />
                  {t.registerMaterialBtn}
                </button>
              </div>
            </div>

            {user.role === 'employee' && (!user.region || user.region === '미지정') && (
              <div className="glass-panel p-6 md:p-8 text-center rounded-2xl border-orange-500/30 shadow-lg bg-orange-500/5 mb-8">
                <AlertCircle className="mx-auto text-orange-400 mb-3" size={32} />
                <p className="text-orange-300 font-medium text-lg">{t.regionNotAssigned}</p>
                <p className="text-zinc-400 text-sm mt-2">{t.askAdminRegion}</p>
              </div>
            )}

            {highRiskMaterials.length > 0 && (
              <section className="mb-12">
                <h2 className="text-lg md:text-xl font-bold text-red-400 flex items-center gap-2 mb-4">
                  <AlertCircle size={20} className="md:w-6 md:h-6" /> {t.highRiskMaterials}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                  {highRiskMaterials.map(m => (
                    <MaterialCard key={m.id} material={m} onAnalyze={handleAnalyze} isAnalyzing={analyzingId === m.id} t={t} />
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="text-lg md:text-xl font-bold text-zinc-200 mb-4 flex items-center gap-2">
                <Package size={20} className="md:w-6 md:h-6 text-brand-400" />
                {t.materialList}
              </h2>
              {loading ? (
                <div className="text-zinc-500 animate-pulse text-center p-12 bg-zinc-900/20 rounded-2xl border border-zinc-800">{t.loading}</div>
              ) : otherMaterials.length === 0 && highRiskMaterials.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl text-zinc-500 border border-zinc-800/50 shadow-sm">{t.noMaterials}</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                  {otherMaterials.map(m => (
                    <MaterialCard key={m.id} material={m} onAnalyze={handleAnalyze} isAnalyzing={analyzingId === m.id} t={t} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'employees' && user.role === 'admin' && (
          <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-xl md:text-2xl font-bold text-zinc-100 mb-6 flex items-center gap-2">
              <Users size={24} className="text-brand-400" />
              {t.tabEmployees}
            </h2>
            <div className="glass-panel rounded-2xl overflow-hidden border border-zinc-700/50 shadow-lg">
              {loading ? (
                <div className="p-8 text-center text-zinc-500 animate-pulse bg-zinc-900/20">{t.loading}</div>
              ) : employees.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 bg-zinc-900/20">{t.noEmployees}</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800 text-sm">
                        <th className="p-4 font-medium whitespace-nowrap">{t.colNameId}</th>
                        <th className="p-4 font-medium whitespace-nowrap">{t.colRank}</th>
                        <th className="p-4 font-medium whitespace-nowrap">{t.colRegion}</th>
                        <th className="p-4 font-medium text-right whitespace-nowrap">{t.colAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/50">
                      {employees.map(emp => (
                        <tr key={emp.id} className="hover:bg-zinc-800/30 transition-colors">
                          <td className="p-4">
                            <div className="font-semibold text-zinc-100">{emp.name}</div>
                            <div className="text-xs text-zinc-500 mt-0.5">{emp.username}</div>
                          </td>
                          <td className="p-4">
                            <select 
                              value={emp.rank || "미지정"} 
                              onChange={(e) => updateEmployee(emp.id, e.target.value, emp.region || "미지정")}
                              className="bg-zinc-900/80 border border-zinc-700 text-zinc-200 rounded-lg py-1.5 px-3 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-all shadow-sm"
                            >
                              {RANKS_KEYS.map(r => <option key={r} value={r}>{t.ranks[r as keyof typeof t.ranks]}</option>)}
                            </select>
                          </td>
                          <td className="p-4">
                            <select 
                              value={emp.region || "미지정"} 
                              onChange={(e) => updateEmployee(emp.id, emp.rank || "미지정", e.target.value)}
                              className="bg-zinc-900/80 border border-zinc-700 text-zinc-200 rounded-lg py-1.5 px-3 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-all shadow-sm"
                            >
                              {REGIONS_KEYS.map(r => <option key={r} value={r}>{t.regions[r as keyof typeof t.regions]}</option>)}
                            </select>
                          </td>
                          <td className="p-4 text-right">
                            <button 
                              onClick={() => deleteEmployee(emp.id, emp.name)}
                              className="text-red-400 hover:text-white p-2 rounded-lg bg-red-500/10 hover:bg-red-500 transition-all shadow-sm border border-red-500/20 hover:border-red-500"
                              title={t.deleteEmployee}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Registration Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="glass-panel w-full max-w-md rounded-2xl p-6 md:p-8 border border-zinc-700/50 shadow-2xl scale-in-center">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg md:text-xl font-bold text-white flex items-center gap-2">
                  <Plus size={20} className="text-brand-400" />
                  {t.newMaterialTitle}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 rounded-full hover:bg-zinc-800">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
              <form onSubmit={handleRegisterMaterial} className="space-y-4 md:space-y-5">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5 uppercase tracking-wider">{t.matName}</label>
                  <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-sm" placeholder="e.g. A동 철근" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5 uppercase tracking-wider">{t.matType}</label>
                  <select value={formData.material_type} onChange={e => setFormData({...formData, material_type: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-sm">
                    {MATERIAL_KEYS.map(key => (
                      <option key={key} value={key}>{t.matMap[key as keyof typeof t.matMap]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5 uppercase tracking-wider">{t.matRegion}</label>
                  <select value={formData.storage_location} onChange={e => setFormData({...formData, storage_location: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-sm">
                    {REGIONS_KEYS.filter(r => r !== '미지정').map(r => (
                      <option key={r} value={r}>{t.regions[r as keyof typeof t.regions]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5 uppercase tracking-wider">{t.matDate}</label>
                  <input required type="date" value={formData.created_at} onChange={e => setFormData({...formData, created_at: e.target.value})} max={getTodayStr()} className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5 uppercase tracking-wider">{t.matEnv}</label>
                    <select value={formData.storage_environment} onChange={e => setFormData({...formData, storage_environment: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-sm">
                      <option value="indoor">{t.indoor}</option>
                      <option value="outdoor">{t.outdoor}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5 uppercase tracking-wider">{t.matMarine}</label>
                    <select value={formData.marine_environment ? "true" : "false"} onChange={e => setFormData({...formData, marine_environment: e.target.value === "true"})} className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-sm">
                      <option value="false">{t.inland}</option>
                      <option value="true">{t.coastal}</option>
                    </select>
                  </div>
                </div>
                {registerStatus && (
                  <div className="mt-4 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 text-sm text-blue-300 flex items-center gap-2">
                    <RefreshCw size={16} className="animate-spin" />
                    <span>{registerStatus}</span>
                  </div>
                )}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={!!registerStatus}
                    className="w-full bg-brand-600 hover:bg-brand-500 text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg hover:shadow-brand-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {registerStatus ? t.processing : t.submitRegister}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full py-8 mt-auto border-t border-zinc-800 bg-zinc-900">
        <div className="max-w-7xl mx-auto px-4 flex flex-col items-center gap-3 text-zinc-500 text-sm">
          <p>{t.inquiry} <span className="mx-2">|</span> {t.phone}</p>
          <button onClick={() => setLang(lang === 'ko' ? 'en' : 'ko')} className="text-zinc-400 hover:text-white transition-colors underline decoration-zinc-700 hover:decoration-zinc-400 underline-offset-4 mt-1 font-medium">
            {t.toggleLang}
          </button>
        </div>
      </footer>
    </div>
  );
}

function MaterialCard({ material, onAnalyze, isAnalyzing, t }: { material: Material, onAnalyze: (id: string, loc: string) => void, isAnalyzing: boolean, t: any }) {
  const isHighRisk = material.risk_level === "위험";
  
  const statusColor = (status: string | null) => {
    switch (status) {
      case '위험': return 'bg-red-500/10 text-red-400 border border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.1)]';
      case '경고': return 'bg-orange-500/10 text-orange-400 border border-orange-500/30';
      case '주의': return 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30';
      case '양호': return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30';
      default: return 'bg-zinc-800 text-zinc-400 border border-zinc-700';
    }
  };

  const getStatusText = (status: string | null) => {
    switch (status) {
      case '위험': return t.statusDanger;
      case '경고': return t.statusWarning;
      case '주의': return t.statusCaution;
      case '양호': return t.statusGood;
      default: return status;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-red-400';
    if (score >= 50) return 'text-orange-400';
    if (score >= 20) return 'text-yellow-400';
    return 'text-emerald-400';
  };

  return (
    <div className={`glass-panel rounded-2xl p-5 md:p-6 transition-all duration-300 hover:scale-[1.02] shadow-sm flex flex-col h-full ${isHighRisk ? 'high-risk-glow border-red-500/20' : 'border-zinc-800/50 hover:border-zinc-600/50'}`}>
      <div className="flex justify-between items-start mb-5 gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-zinc-100 truncate">{material.name}</h3>
          <p className="text-sm text-zinc-400 mt-0.5">{t.matMap[material.material_type] || material.material_type}</p>
        </div>
        {material.risk_level && (
          <span className={`shrink-0 text-xs font-bold px-3 py-1.5 rounded-full ${statusColor(material.risk_level)}`}>
            {getStatusText(material.risk_level)}
          </span>
        )}
      </div>
      
      <div className="space-y-3 mb-6 text-sm text-zinc-300 bg-black/30 p-4 rounded-xl border border-white/5 grow">
        <div className="flex justify-between items-center">
          <span className="text-zinc-500 flex items-center gap-1.5"><MapPin size={14} />{t.colRegion}</span>
          <span className="font-medium">{t.regions[material.storage_location as keyof typeof t.regions] || material.storage_location}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-zinc-500 flex items-center gap-1.5"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>{t.matDate}</span>
          <span>{material.created_at ? material.created_at.split('T')[0] : 'Unknown'}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-zinc-500">{t.matEnv}</span>
          <span>{material.storage_environment === 'indoor' ? t.indoor : t.outdoor} <span className="text-zinc-600 mx-1">/</span> {material.marine_environment ? t.coastal : t.inland}</span>
        </div>
        
        {material.deterioration_index !== null && (
          <div className="flex justify-between items-center pt-3 mt-3 border-t border-zinc-800">
            <span className="text-zinc-500">{t.diIndex}</span>
            <span className="font-mono text-zinc-200 bg-zinc-800/80 px-2 py-0.5 rounded border border-zinc-700">{material.deterioration_index.toFixed(2)}</span>
          </div>
        )}
        
        {material.priority !== null && (
          <div className="flex justify-between items-center mt-2">
            <span className="text-zinc-500">{t.priorityScore}</span>
            <div className="flex items-center gap-2.5">
              <div className="w-16 md:w-20 h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${getScoreColor(material.priority).replace('text-', 'bg-')}`} 
                  style={{ width: `${material.priority}%` }} 
                />
              </div>
              <span className={`font-mono font-bold ${getScoreColor(material.priority)}`}>
                {material.priority}
              </span>
            </div>
          </div>
        )}
      </div>

      {material.key_factor && (
        <div className="mb-6 p-4 bg-zinc-900/40 rounded-xl text-sm leading-relaxed border border-brand-500/20 shadow-inner">
          <span className="text-brand-400 font-semibold flex items-center gap-1.5 mb-1.5"><AlertCircle size={14} />{t.keyFactor}</span>
          <span className="text-zinc-300">{material.key_factor}</span>
        </div>
      )}

      <button 
        onClick={() => onAnalyze(material.id, material.storage_location)}
        disabled={isAnalyzing}
        className="w-full mt-auto flex items-center justify-center gap-2 bg-zinc-800/50 hover:bg-zinc-700 text-zinc-200 py-3 rounded-xl transition-all disabled:opacity-50 border border-zinc-700 hover:border-zinc-500 font-medium text-sm shadow-sm"
      >
        <RefreshCw size={16} className={isAnalyzing ? 'animate-spin text-brand-400' : 'text-zinc-400'} />
        {isAnalyzing ? t.aiAnalyzing : t.latestWeatherAnalyze}
      </button>
    </div>
  );
}
