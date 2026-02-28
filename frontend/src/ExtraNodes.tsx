import { Handle, Position } from '@xyflow/react';

const CostBadge = ({ cost }: { cost: number }) => (
  <div style={{ position: 'absolute', bottom: -20, left: 0, right: 0, textAlign: 'center', fontSize: '0.65rem', color: '#10b981', fontWeight: 'bold' }}>
    {cost > 0 ? `$${cost.toFixed(4)}` : ''}
  </div>
);

const DeleteButton = ({ id, onDelete }: { id: string, onDelete: (id: string) => void }) => (
  <div onClick={() => onDelete(id)} style={{ position: 'absolute', top: -10, right: -10, background: '#ef4444', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, boxShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
    <span style={{color: 'white', fontSize: 12, fontWeight: 'bold', lineHeight: 1}}>✕</span>
  </div>
);

export function ToolNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(15, 118, 110, 0.95)', border: '2px solid #0d9488', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#0d9488' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>🛠️ File Writer</div>
      <input value={data.filename || 'app.py'} onChange={(e) => data.onChange(data.id, 'filename', e.target.value)} style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }} />
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
    </div>
  );
}

export function ConditionNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(153, 27, 27, 0.95)', border: '2px solid #dc2626', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#dc2626' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>⚖️ Auto-Review</div>
      <textarea value={data.goal || ''} onChange={(e) => data.onChange(data.id, 'goal', e.target.value)} style={{ width: '100%', height: 60, background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }} />
      <Handle type="source" position={Position.Bottom} id="pass" style={{ left: '25%', background: '#10b981' }} />
      <Handle type="source" position={Position.Bottom} id="fail" style={{ left: '75%', background: '#ef4444' }} />
    </div>
  );
}

export function TerminalNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(31, 41, 55, 0.95)', border: '2px solid #6b7280', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#6b7280' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>💻 Terminal</div>
      <select value={data.language || 'python'} onChange={(e) => data.onChange(data.id, 'language', e.target.value)} style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }}>
        <option value="python">Python</option><option value="node">Node.js</option><option value="bash">Bash</option>
      </select>
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
    </div>
  );
}

export function HumanNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(234, 88, 12, 0.95)', border: '2px solid #f97316', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#f97316' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>👤 Human Pause</div>
      {status === 'thinking' && (
        <div style={{ marginTop: 10 }}>
          <textarea id={`human_input_${data.id}`} style={{ width: '100%', height: 60, background: '#0f172a', color: 'white', border: '1px solid #f97316', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }} placeholder="Feedback..." />
          <button onClick={() => data.onResume?.((document.getElementById(`human_input_${data.id}`) as any).value)} style={{ width: '100%', marginTop: 8, padding: '8px', background: '#f97316', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold' }}>Continue</button>
        </div>
      )}
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
    </div>
  );
}

export function SearchNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(2, 132, 199, 0.95)', border: '2px solid #0284c7', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#0284c7' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>🌐 Web Search</div>
      <input value={data.query || ''} onChange={(e) => data.onChange(data.id, 'query', e.target.value)} placeholder="Topic..." style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }} />
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
      <CostBadge cost={data.cost} />
    </div>
  );
}

export function MemoryNode({ data }: any) {
  return (
    <div style={{ background: 'rgba(79, 70, 229, 0.95)', border: '2px solid #4f46e5', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#4f46e5' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>🧠 Memory</div>
      <input value={data.memoryKey || ''} onChange={(e) => data.onChange(data.id, 'memoryKey', e.target.value)} placeholder="Key..." style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }} />
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
    </div>
  );
}

export function ConsensusNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(21, 128, 61, 0.95)', border: '2px solid #16a34a', borderRadius: '12px', padding: '15px', width: 300, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#16a34a' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>🗳️ AI Jury (Consensus)</div>
      <div style={{ fontSize: '0.7rem', color: '#86efac', marginBottom: 10 }}>Vergleicht 3 Provider & bildet eine Synthese.</div>
      <div style={{ display: 'flex', gap: '5px' }}>
        <div style={{ flex: 1, background: 'rgba(0,0,0,0.2)', padding: '5px', borderRadius: '4px', fontSize: '0.6rem' }}>OpenAI</div>
        <div style={{ flex: 1, background: 'rgba(0,0,0,0.2)', padding: '5px', borderRadius: '4px', fontSize: '0.6rem' }}>Gemini</div>
        <div style={{ flex: 1, background: 'rgba(0,0,0,0.2)', padding: '5px', borderRadius: '4px', fontSize: '0.6rem' }}>MiniMax</div>
      </div>
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
      <CostBadge cost={data.cost} />
    </div>
  );
}

export function CogneeNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(168, 85, 247, 0.95)', border: '2px solid #a855f7', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#a855f7' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>⚡ Cognee Brain</div>
      <select value={data.mode || 'recall'} onChange={(e) => data.onChange(data.id, 'mode', e.target.value)} style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '5px', fontSize: '0.8rem' }}>
        <option value="recall">Recall</option><option value="ingest">Learn</option>
      </select>
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
    </div>
  );
}

export function BrowserNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(236, 72, 153, 0.95)', border: '2px solid #ec4899', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#ec4899' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>🖥️ Browser Agent</div>
      <input 
        value={data.url || ''} 
        onChange={(e) => data.onChange(data.id, 'url', e.target.value)} 
        placeholder="https://..."
        style={{ width: '100%', background: '#0f172a', color: 'white', border: '1px solid #475569', borderRadius: '6px', padding: '8px', fontSize: '0.8rem' }}
      />
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
      <CostBadge cost={data.cost} />
    </div>
  );
}

export function ArchitectNode({ data }: any) {
  const status = data.status || 'idle';
  return (
    <div className={status === 'thinking' ? 'thinking-pulse' : ''} style={{ background: 'rgba(245, 158, 11, 0.95)', border: '2px solid #f59e0b', borderRadius: '12px', padding: '15px', width: 250, color: 'white', position: 'relative' }}>
      {data.onDelete && <DeleteButton id={data.id} onDelete={data.onDelete} />}
      <Handle type="target" position={Position.Top} style={{ background: '#f59e0b' }} />
      <div style={{ fontWeight: 'bold', marginBottom: 12 }}>🏗️ Auto-Architect</div>
      <div style={{ fontSize: '0.75rem', color: '#fef3c7' }}>Generiert live neue Knoten.</div>
      <Handle type="source" position={Position.Bottom} style={{ background: '#10b981' }} />
    </div>
  );
}
