import { useEffect, useState, useCallback } from 'react';
import './App.css';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity, Database, Network, Loader2 } from 'lucide-react';
import { FlowBuilder } from './FlowBuilder';

const API_BASE = 'http://127.0.0.1:4646';

interface Provider {
  name: string;
  status: 'active' | 'missing' | 'out_of_credits';
  cost: number;
  requests: number;
  budgetLimit: number;
  avgTokenCost: string;
}

interface DashboardData {
  totalCost: string;
  totalRequests: number;
  providers: Provider[];
  usageHistory: Record<string, string | number>[];
}

function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'flow'>('flow');
  
  const [startDate, setStartDate] = useState(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  const fetchDashboard = useCallback(() => {
    setIsUpdating(true);
    fetch(`${API_BASE}/api/dashboard?startDate=${startDate}&endDate=${endDate}`)
      .then(res => res.json())
      .then(d => {
        if (d.usageHistory) {
          setData(d);
          setError(null);
        } else {
          setError(d.error || 'Invalid data');
        }
        setLoading(false);
        setIsUpdating(false);
      })
      .catch(e => {
        console.error('Error fetching dashboard data:', e);
        setError('Backend connection failed.');
        setLoading(false);
        setIsUpdating(false);
      });
  }, [startDate, endDate]);

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 5000); 
    return () => clearInterval(interval);
  }, [fetchDashboard]);

  if (activeTab === 'flow') {
    return <FlowBuilder onSwitchTab={() => setActiveTab('dashboard')} />;
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="global-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Database size={28} color="#60a5fa" />
          <h1 style={{ margin: 0, fontSize: '1.4rem', background: 'linear-gradient(to right, #60a5fa, #a78bfa)', WebkitBackgroundClip: 'text', color: 'transparent', fontWeight: 800 }}>SWARM OS</h1>
        </div>

        <div style={{ display: 'flex', gap: '8px', background: 'rgba(255,255,255,0.05)', padding: '6px', borderRadius: '12px' }}>
          <button onClick={() => setActiveTab('dashboard')} style={{ padding: '8px 16px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold' }}><Activity size={18} /> Dashboard</button>
          <button onClick={() => setActiveTab('flow')} style={{ padding: '8px 16px', background: 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold' }}><Network size={18} /> Swarm Cockpit</button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Filter:</span>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{ background: 'none', border: 'none', color: 'white', fontSize: '0.8rem', outline: 'none' }} />
            <span style={{ color: '#475569' }}>—</span>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={{ background: 'none', border: 'none', color: 'white', fontSize: '0.8rem', outline: 'none' }} />
            {isUpdating && <Loader2 size={14} className="animate-spin" color="#60a5fa" />}
          </div>
          <button onClick={() => window.open(`${API_BASE}/api/export`)} style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem' }}>Export</button>
        </div>
      </header>

      <main style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <div className="dashboard-container">
          {(!loading && data) ? (
            <div className="main-content">
              <div className="left-panel">
                <section className="metrics-grid">
                  <div className="metric-card glass-card"><h3>Cost</h3><p className="value">${data.totalCost}</p></div>
                  <div className="metric-card glass-card"><h3>Requests</h3><p className="value">{data.totalRequests}</p></div>
                  <div className="metric-card glass-card"><h3>Status</h3><p className="value">{data.providers.filter(p=>p.status==='active').length}/{data.providers.length}</p></div>
                </section>
                <section className="chart-container glass-card">
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={data.usageHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="date" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip contentStyle={{ background: '#1e293b' }} />
                      <Legend />
                      <Line type="monotone" dataKey="OpenAI" stroke="#10b981" />
                      <Line type="monotone" dataKey="Gemini" stroke="#3b82f6" />
                      <Line type="monotone" dataKey="ZAI" stroke="#f43f5e" />
                    </LineChart>
                  </ResponsiveContainer>
                </section>
              </div>
              <div className="right-panel glass-card">
                {data.providers.map(p => (
                  <div key={p.name} style={{ padding: 10, borderBottom: '1px solid #334155' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{p.name}</span><span style={{color:'#10b981'}}>${p.cost.toFixed(4)}</span></div>
                  </div>
                ))}
              </div>
            </div>
          ) : <div className="loading">{error || 'Loading...'}</div>}
        </div>
      </main>
    </div>
  );
}

export default App;
