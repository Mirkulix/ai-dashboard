import { Handle, Position } from '@xyflow/react';

interface AgentNodeData {
  id: string;
  isOrchestrator?: boolean;
  status?: string;
  models?: Record<string, string[]>;
  provider?: string;
  model?: string;
  role?: string;
  goal?: string;
  onChange: (id: string, field: string, value: string) => void;
  onDelete?: (id: string) => void;
}

export function AgentNode({ data }: { data: AgentNodeData }) {
  const isOrchestrator = data.isOrchestrator;
  const status = data.status || 'idle'; // idle, thinking, done
  const providers = data.models ? Object.keys(data.models) : ['OpenAI', 'Gemini', 'MiniMax', 'Moonshot', 'ZAI'];

  const currentProvider = data.provider || 'OpenAI';
  const availableModels = (data.models && data.models[currentProvider]) || [];

  const containerStyle = { 
    background: isOrchestrator ? 'rgba(76, 29, 149, 0.95)' : 'rgba(30, 41, 59, 0.95)', 
    border: `2px solid ${isOrchestrator ? '#8b5cf6' : '#3b82f6'}`, 
    borderRadius: '12px', padding: '15px', width: 280, color: 'white', 
    boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
    transition: 'all 0.3s ease'
  };

  let pulseClass = '';
  if (status === 'thinking') pulseClass = 'thinking-pulse';
  if (status === 'done') pulseClass = 'done-pulse';

  return (
    <div className={pulseClass} style={{ ...containerStyle, position: 'relative' }}>
      {data.onDelete && (
        <div onClick={() => data.onDelete?.(data.id)} style={{ position: 'absolute', top: -10, right: -10, background: '#ef4444', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, boxShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
          <span style={{color: 'white', fontSize: 12, fontWeight: 'bold', lineHeight: 1}}>✕</span>
        </div>
      )}
      {!isOrchestrator && <Handle type="target" position={Position.Top} style={{ background: '#3b82f6', width: 12, height: 12 }} />}
      
      <div style={{ fontWeight: 'bold', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ background: isOrchestrator ? '#8b5cf6' : '#3b82f6', width: 10, height: 10, borderRadius: '50%' }}></div>
          {isOrchestrator ? '👑 Orchestrator' : '🤖 AI Agent'}
        </div>
        {status === 'thinking' && <span style={{fontSize: '0.7rem', color: '#60a5fa'}}>Thinking...</span>}
        {status === 'done' && <span style={{fontSize: '0.7rem', color: '#10b981'}}>Done ✓</span>}
      </div>
      
      {isOrchestrator ? (
        <div style={{ fontSize: '0.85rem', color: '#cbd5e1', marginBottom: 10 }}>
          Zerlegt dein Hauptziel automatisch in spezialisierte Agenten und generiert den Flow live.
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '8px', marginBottom: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginBottom: 2 }}>Provider</label>
              <select 
                value={currentProvider} 
                onChange={(e) => {
                  const newProvider = e.target.value;
                  data.onChange(data.id, 'provider', newProvider);
                  // Auto-select first model of new provider
                  if (data.models && data.models[newProvider] && data.models[newProvider].length > 0) {
                    data.onChange(data.id, 'model', data.models[newProvider][0]);
                  }
                }}
                disabled={status !== 'idle'}
                style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '5px', outline: 'none', fontSize: '0.75rem' }}
              >
                {providers.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginBottom: 2 }}>Model</label>
              <select 
                value={data.model || ''} 
                onChange={(e) => data.onChange(data.id, 'model', e.target.value)}
                disabled={status !== 'idle'}
                style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '5px', outline: 'none', fontSize: '0.75rem' }}
              >
                {availableModels.length > 0 ? (
                  availableModels.map((m: string) => <option key={m} value={m}>{m}</option>)
                ) : (
                  <option value="">No models found</option>
                )}
              </select>
            </div>
          </div>
          
          <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 4 }}>System Role</label>
          <textarea 
            value={data.role || ''}
            onChange={(e) => data.onChange(data.id, 'role', e.target.value)}
            disabled={status !== 'idle'}
            style={{ width: '100%', height: 60, background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', outline: 'none', resize: 'vertical', boxSizing: 'border-box', fontSize: '0.8rem' }}
            placeholder="E.g. Du bist ein Entwickler..."
          />

          <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', margin: '8px 0 4px 0' }}>Specific Goal</label>
          <input 
            value={data.goal || ''}
            onChange={(e) => data.onChange(data.id, 'goal', e.target.value)}
            disabled={status !== 'idle'}
            style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', outline: 'none', boxSizing: 'border-box', fontSize: '0.8rem' }}
            placeholder="Focus for this step..."
          />
        </>
      )}
      
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981', width: 12, height: 12 }} />
    </div>
  );
}
