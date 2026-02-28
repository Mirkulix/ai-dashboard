import { useState, useCallback, useEffect } from 'react';
import { ReactFlow, Controls, Background, applyNodeChanges, applyEdgeChanges, addEdge } from '@xyflow/react';
import type { NodeChange, EdgeChange, Connection, Edge, Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AgentNode } from './AgentNode';
import { ToolNode, ConditionNode, TerminalNode, HumanNode, SearchNode, MemoryNode, CogneeNode, ConsensusNode, BrowserNode, ArchitectNode } from './ExtraNodes';
import { Layers, MessageSquare, Target, Zap, PhoneIncoming, Box, BarChart3, Database, CloudUpload, Folder, Trash2, Eye, EyeOff, FileText, LayoutTemplate, Activity } from 'lucide-react';

const API_BASE = 'http://127.0.0.1:4646';
const nodeTypes = { agent: AgentNode, tool: ToolNode, condition: ConditionNode, terminal: TerminalNode, human: HumanNode, search: SearchNode, memory: MemoryNode, cognee: CogneeNode, consensus: ConsensusNode, browser: BrowserNode, architect: ArchitectNode };
const LAYER_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

export function FlowBuilder({ onSwitchTab }: { onSwitchTab?: () => void }) {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [layers, setLayers] = useState<{ id: string; name: string; visible: boolean; color: string }[]>([{ id: 'layer_1', name: 'Main Team', visible: true, color: LAYER_COLORS[0] }]);
  const [activeLayerId, setActiveLayerId] = useState('layer_1');
  const [taskInput, setTaskInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [workspaceDir, setWorkspaceDir] = useState('/home/mirkulix/ai-dashboard/workspace');
  const [availableDirs, setAvailableDirs] = useState<string[]>([]);
  const [telegramId, setTelegramId] = useState('');
  const [results, setResults] = useState<{ status: string; content: string }[]>([]);
  const [showChat, setShowChat] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'canvas' | 'templates' | 'knowledge' | 'analytics'>('templates');
  const [isRunning, setIsRunning] = useState(false);
  const [models, setModels] = useState<Record<string, string[]>>({ OpenAI: [], Gemini: [], MiniMax: [], Moonshot: [], ZAI: [] });
  const [availableWorkspaces, setAvailableWorkspaces] = useState<string[]>([]);
  const [knowledgeList, setKnowledgeList] = useState<{ filename: string; vectorized: boolean }[]>([]);
  const [stats, setStats] = useState<{ provider: string; node_type: string; avgLatency: number; totalCost: number }[]>([]);
  const [serverFiles, setServerFiles] = useState<{ name: string; isDir: boolean }[]>([]);
  const [swarmTemplates, setSwarmTemplates] = useState<any[]>([]);

  const fetchWorkspaces = useCallback(() => {
    fetch(`${API_BASE}/api/workspaces`).then(res => res.json()).then(data => { if (data.success) setAvailableWorkspaces(data.list); }).catch(e => console.error('Failed to fetch workspaces:', e));
  }, []);

  const fetchFiles = useCallback(() => {
    fetch(`${API_BASE}/api/files?path=${encodeURIComponent(workspaceDir)}`).then(res => res.json()).then(data => { if (data.success) setServerFiles(data.files); }).catch(e => console.error('Failed to fetch files:', e));
  }, [workspaceDir]);

  const fetchData = useCallback(() => {
    fetchWorkspaces();
    fetch(`${API_BASE}/api/workspace/list_dirs`).then(res => res.json()).then(data => { if (data.success) setAvailableDirs(data.dirs); }).catch(e => console.error('Failed to fetch directories:', e));
    fetch(`${API_BASE}/api/models/list`).then(res => res.json()).then(data => { if (data.success) setModels(data.providers); }).catch(e => console.error('Failed to fetch models:', e));
    fetch(`${API_BASE}/api/knowledge/list`).then(res => res.json()).then(data => { if (data.success) setKnowledgeList(data.list); }).catch(e => console.error('Failed to fetch knowledge:', e));
    fetch(`${API_BASE}/api/analytics/stats`).then(res => res.json()).then(data => { if (data.success) setStats(data.stats); }).catch(e => console.error('Failed to fetch stats:', e));
    fetch(`${API_BASE}/api/templates`).then(res => res.json()).then(data => { if (data.success) setSwarmTemplates(data.templates); }).catch(e => console.error('Failed to fetch templates:', e));
    fetchFiles();
  }, [fetchWorkspaces, fetchFiles]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onNodesChange = useCallback((changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)), []);
  const onEdgesChange = useCallback((changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)), []);
  const onConnect = useCallback((params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } }, eds)), []);

  const updateNodeData = (id: string, field: string, value: any) => setNodes((nds) => nds.map((node) => node.id === id ? { ...node, data: { ...node.data, [field]: value } } : node));
  const setNodeStatus = (id: string, status: string, cost?: number) => setNodes((nds) => nds.map((node) => node.id === id ? { ...node, data: { ...node.data, status, cost: cost ?? node.data.cost } } : node));
  const deleteNode = (id: string) => { setNodes((nds) => nds.filter((node) => node.id !== id)); setEdges((eds) => eds.filter((edge) => edge.source !== id && edge.target !== id)); };

  const addLayer = () => { const newId = `layer_${Date.now()}`; setLayers([...layers, { id: newId, name: `Layer ${layers.length + 1}`, visible: true, color: LAYER_COLORS[layers.length % LAYER_COLORS.length] }]); setActiveLayerId(newId); };
  const getActiveLayerColor = () => layers.find(l => l.id === activeLayerId)?.color || '#3b82f6';
  const toggleLayerVisibility = (id: string) => setLayers(layers.map(l => l.id === id ? { ...l, visible: !l.visible } : l));
  const deleteLayer = (id: string) => {
    if (layers.length === 1) return;
    setLayers(layers.filter(l => l.id !== id));
    setNodes(nodes.filter(n => n.data.layerId !== id));
    if (activeLayerId === id) setActiveLayerId(layers[0].id);
  };

  const addNode = (type: string, extraData = {}) => {
    const id = `${type}_${Date.now()}`;
    // Set sensible defaults for agent nodes so they work immediately
    let defaults: Record<string, unknown> = {};
    if (type === 'agent') {
      const firstProvider = Object.keys(models)[0] || 'OpenAI';
      const firstModel = models[firstProvider]?.[0] || '';
      defaults = { provider: firstProvider, model: firstModel, role: 'You are a helpful AI assistant.', goal: '' };
    }
    const newNode: Node = { id, type, position: { x: 400, y: 200 }, data: { id, onChange: updateNodeData, onDelete: deleteNode, status: 'idle', layerId: activeLayerId, layerColor: layers.find(l => l.id === activeLayerId)?.color || '#3b82f6', models, ...defaults, ...extraData } };
    setNodes((nds) => [...nds, newNode]);
  };

  const applyTemplate = (template: any) => {
    const tData = template.data;
    const newNodes = tData.nodes.map((n: any) => ({
      ...n,
      data: {
        ...n.data,
        onChange: updateNodeData,
        onDelete: deleteNode,
        models,
        layerId: activeLayerId,
        layerColor: getActiveLayerColor()
      }
    }));
    setNodes(nds => [...nds, ...newNodes]);
    setEdges(eds => [...eds, ...tData.edges]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const formData = new FormData(); formData.append('file', file);
    await fetch(`${API_BASE}/api/knowledge/ingest`, { method: 'POST', body: formData });
    fetchData();
  };

  const saveWorkspace = async () => {
    const name = prompt("Workspace Name:", "My Swarm"); if (!name) return;
    try {
      await fetch(`${API_BASE}/api/workspaces`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, data: { nodes, edges, layers, activeLayerId, taskInput, workspaceDir, telegramId } }),
      });
      fetchWorkspaces();
    } catch (e) { console.error('Failed to save workspace:', e); }
  };

  const loadWorkspace = async () => {
    const name = prompt(`Load:\n${availableWorkspaces.join(', ')}`); if (!name) return;
    try {
      const res = await fetch(`${API_BASE}/api/workspaces/${encodeURIComponent(name)}`);
      const json = await res.json();
      if (json.success) {
        const d = json.data;
        setNodes((d.nodes || []).map((n: any) => ({ ...n, data: { ...n.data, onChange: updateNodeData, onDelete: deleteNode, models } })));
        setEdges(d.edges || []);
        setLayers(d.layers || []);
        setActiveLayerId(d.activeLayerId);
        setTaskInput(d.taskInput);
        setWorkspaceDir(d.workspaceDir);
        setTelegramId(d.telegramId || '');
      }
    } catch (e) { console.error('Failed to load workspace:', e); }
  };

  const deleteWorkspace = async () => {
    const name = prompt(`Delete:\n${availableWorkspaces.join(', ')}`); if (!name) return;
    try {
      await fetch(`${API_BASE}/api/workspaces/${encodeURIComponent(name)}`, { method: 'DELETE' });
      fetchWorkspaces();
    } catch (e) { console.error('Failed to delete workspace:', e); }
  };

  const executeNode = async (nodeId: string, input: string, visited: Set<string> = new Set()): Promise<void> => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    setNodeStatus(node.id, 'thinking');
    setEdges(eds => eds.map(e => e.target === nodeId ? { ...e, animated: true, style: { ...e.style, stroke: '#60a5fa', strokeWidth: 4 } } : e));

    const timeoutMs = 30000;
    const withTimeout = <T,>(promise: Promise<T>): Promise<T> =>
      Promise.race([
        promise,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Node execution timed out (30s)')), timeoutMs)),
      ]);

    let output = input;
    try {
      if (node.type === 'agent') {
        const provider = node.data.provider || 'OpenAI';
        const model = node.data.model || (models[provider as string]?.[0]) || 'gpt-4o-mini';
        const role = node.data.role || 'You are a helpful AI assistant.';
        const goal = node.data.goal || '';
        const r = await withTimeout(fetch(`${API_BASE}/api/swarm/execute_agent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider, model, role, goal, input }) }));
        const d = await r.json();
        if (!d.success || !d.output) throw new Error(d.error || 'Agent returned empty response');
        output = d.output; setNodeStatus(node.id, 'done', d.cost);
      } else if (node.type === 'architect') {
        const r = await withTimeout(fetch(`${API_BASE}/api/swarm/orchestrate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: input }) }));
        const d = await r.json();
        if (d.success) {
          let pId = node.id;
          d.agents.forEach((a: any, i: number) => {
            const id = `auto_${Date.now()}_${i}`;
            const nNode: Node = { id, type: 'agent', position: { x: node.position.x + 350, y: node.position.y + (i * 250) }, data: { provider: a.model, model: '', role: a.role, goal: a.goal, isOrchestrator: false, id, onChange: updateNodeData, onDelete: deleteNode, status: 'idle', layerId: activeLayerId, layerColor: layers.find(l => l.id === activeLayerId)?.color || '#3b82f6', models } };
            const nEdge: Edge = { id: `e_${pId}-${id}`, source: pId, target: id, animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } };
            setNodes(nds => [...nds, nNode]); setEdges(eds => [...eds, nEdge]); pId = id;
          });
          output = "Architect generated nodes.";
        }
        setNodeStatus(node.id, 'done');
      } else if (node.type === 'browser') {
        const r = await withTimeout(fetch(`${API_BASE}/api/swarm/execute_browser`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: node.data.url, task: input }) }));
        const d = await r.json();
        if (!d.success && d.error) throw new Error(d.error);
        output = d.output || 'No output'; setNodeStatus(node.id, 'done', d.cost);
      } else if (node.type === 'search') {
        const r = await withTimeout(fetch(`${API_BASE}/api/swarm/execute_search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: node.data.query || taskInput }) }));
        const d = await r.json();
        if (!d.success && d.error) throw new Error(d.error);
        output = d.output || 'No results'; setNodeStatus(node.id, 'done', d.cost);
      } else if (node.type === 'consensus') {
        const r = await withTimeout(fetch(`${API_BASE}/api/swarm/execute_consensus`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: taskInput, input, models: [{ provider: 'OpenAI', model: 'gpt-4o-mini' }, { provider: 'Gemini', model: 'gemini-2.5-flash' }, { provider: 'ZAI', model: 'glm-4-plus' }] }) }));
        const d = await r.json();
        if (!d.success && d.error) throw new Error(d.error);
        output = d.output || 'No consensus'; setNodeStatus(node.id, 'done', d.cost);
      } else if (node.type === 'terminal') {
        const r = await withTimeout(fetch(`${API_BASE}/api/swarm/execute_terminal`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: input, language: node.data.language, workspaceDir }) }));
        const d = await r.json();
        if (!d.success && d.error) throw new Error(d.error);
        output = d.execution_result || 'No output'; setNodeStatus(node.id, 'done');
        if (output.includes('[ERROR]') || output.includes('[STDERR]')) {
          output = `[CRITICAL ERROR DURING EXECUTION]:\n${output}\n\n[INSTRUCTION]: Please fix the code above and try again.`;
        }
      } else if (node.type === 'memory') {
        if (node.data.mode === 'write') {
          await fetch(`${API_BASE}/api/memory`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: node.data.memoryKey, value: input }) });
          output = `Stored data in memory key: ${node.data.memoryKey}`;
        } else {
          const res = await fetch(`${API_BASE}/api/memory/${encodeURIComponent(node.data.memoryKey as string)}`);
          const d = await res.json();
          output = d.value || "Memory is empty.";
        }
        setNodeStatus(node.id, 'done');
      } else if (node.type === 'cognee') {
        if (node.data.mode === 'ingest') {
          const res = await fetch(`${API_BASE}/api/cognee/ingest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: input }) });
          const d = await res.json();
          output = d.message || d.error;
        } else {
          const res = await fetch(`${API_BASE}/api/cognee/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: node.data.query || taskInput }) });
          const d = await res.json();
          output = d.output || d.error;
        }
        setNodeStatus(node.id, 'done');
      } else if (node.type === 'human') {
        const r = await fetch(`${API_BASE}/api/swarm/pause`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: node.id, content: input, chatId: telegramId }) });
        const d = await r.json(); output = d.feedback || input; setNodeStatus(node.id, 'done');
      } else if (node.type === 'tool') {
        await fetch(`${API_BASE}/api/swarm/execute_tool`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename: node.data.filename, content: input, workspaceDir }) });
        output = `Saved to ${node.data.filename}`; setNodeStatus(node.id, 'done');
      }

      setResults(p => [...p, { status: node.type || 'unknown', content: output }]);
      setEdges(eds => eds.map(e => e.target === nodeId ? { ...e, animated: false, style: { ...e.style, stroke: '#94a3b8', strokeWidth: 2 } } : e));
      const next = edges.filter(e => e.source === nodeId);
      if (next.length > 0) await Promise.all(next.map(e => executeNode(e.target, output, visited)));
    } catch (e: any) { setNodeStatus(node.id, 'error'); setResults(p => [...p, { status: 'Error', content: e.message }]); }
  };

  const runSwarm = async (overrideInput?: string) => {
    const currentInput = (overrideInput || taskInput || chatInput).trim();
    if (!currentInput) return;

    setIsRunning(true);
    setResults(prev => [...prev, { status: 'User', content: currentInput }]);

    const targetIds = new Set(edges.map(e => e.target));
    let startNodes = nodes.filter(n => !targetIds.has(n.id) && !n.data.isOrchestrator);

    // Fallback: if all nodes are disconnected or it's a simple chain starting with first node
    if (startNodes.length === 0 && nodes.length > 0) {
      startNodes = [nodes[0]];
    }

    if (startNodes.length > 0) {
      await Promise.all(startNodes.map(n => executeNode(n.id, currentInput)));
    } else {
      setResults(prev => [...prev, { status: 'System', content: 'Keine startfähigen Knoten gefunden. Bitte füge einen Agenten hinzu.' }]);
    }

    setIsRunning(false);
    fetchData();
  };

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', background: '#0f172a', overflow: 'hidden' }}>
      {/* SIDEBAR */}
      <div style={{ width: '320px', background: 'rgba(15,23,42,0.98)', borderRight: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', zIndex: 10, overflowY: 'auto' }}>
        <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <button onClick={() => setActiveSubTab('canvas')} style={{ flex: 1, padding: 15, background: activeSubTab === 'canvas' ? 'rgba(59,130,246,0.1)' : 'transparent', color: 'white', border: 'none', cursor: 'pointer' }}><Box size={18} /></button>
          <button onClick={() => setActiveSubTab('templates')} style={{ flex: 1, padding: 15, background: activeSubTab === 'templates' ? 'rgba(245,158,11,0.1)' : 'transparent', color: 'white', border: 'none', cursor: 'pointer' }}><LayoutTemplate size={18} /></button>
          <button onClick={() => setActiveSubTab('knowledge')} style={{ flex: 1, padding: 15, background: activeSubTab === 'knowledge' ? 'rgba(168,85,247,0.1)' : 'transparent', color: 'white', border: 'none', cursor: 'pointer' }}><Database size={18} /></button>
          <button onClick={() => setActiveSubTab('analytics')} style={{ flex: 1, padding: 15, background: activeSubTab === 'analytics' ? 'rgba(16,185,129,0.1)' : 'transparent', color: 'white', border: 'none', cursor: 'pointer' }}><BarChart3 size={18} /></button>
        </div>

        {activeSubTab === 'templates' && (
          <div style={{ flex: 1, padding: 20, overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}><LayoutTemplate size={20} color="#f59e0b" /><h3 style={{ margin: 0, fontSize: '1rem', color: 'white' }}>Swarm Library</h3></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {swarmTemplates.length === 0 && <div style={{ color: '#475569', fontSize: '0.8rem' }}>Lade Vorlagen... (Backend prüfen)</div>}
              {swarmTemplates.map(t => (
                <div key={t.name} onClick={() => applyTemplate(t)} style={{ padding: '15px', background: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: '10px', cursor: 'pointer', transition: 'all 0.2s' }} onMouseOver={e => e.currentTarget.style.borderColor = '#f59e0b'} onMouseOut={e => e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.2)'}>
                  <div style={{ color: '#f59e0b', fontSize: '0.9rem', fontWeight: 'bold' }}>{t.name}</div>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: 6, lineHeight: 1.4 }}>{t.description}</div>
                  <button style={{ marginTop: 10, width: '100%', padding: '6px', background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', border: '1px solid #f59e0b', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 'bold', cursor: 'pointer' }}>Vorlage laden</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSubTab === 'canvas' && (
          <div style={{ flex: 1, padding: 20, overflowY: 'auto' }}>
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 15 }}><Layers size={18} color="#60a5fa" /><h3 style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>Teams</h3></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {layers.map(l => (
                  <div key={l.id} onClick={() => setActiveLayerId(l.id)} style={{ padding: '8px', background: activeLayerId === l.id ? 'rgba(59,130,246,0.1)' : 'transparent', borderLeft: `3px solid ${l.color}`, color: 'white', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ opacity: l.visible ? 1 : 0.5 }}>{l.name}</span>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(l.id); }} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>{l.visible ? <Eye size={12} /> : <EyeOff size={12} />}</button>
                      <button onClick={(e) => { e.stopPropagation(); deleteLayer(l.id); }} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><Trash2 size={12} /></button>
                    </div>
                  </div>
                ))}
                <button onClick={addLayer} style={{ marginTop: 5, background: 'none', border: '1px dashed #334155', color: '#94a3b8', padding: 5, borderRadius: 4, cursor: 'pointer' }}>+ Add Layer</button>
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 15 }}><Zap size={18} color="#10b981" /><h3 style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>Toolbox</h3></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                <button onClick={() => addNode('agent')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🤖 Agent</button>
                <button onClick={() => addNode('architect')} style={{ padding: 8, background: '#f59e0b22', border: '1px solid #f59e0b', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🏗️ Architect</button>
                <button onClick={() => addNode('browser')} style={{ padding: 8, background: '#ec489922', border: '1px solid #ec4899', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🖥️ Browser</button>
                <button onClick={() => addNode('search')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🌐 Search</button>
                <button onClick={() => addNode('condition')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🔄 Loop</button>
                <button onClick={() => addNode('terminal')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>💻 Term</button>
                <button onClick={() => addNode('human')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>👤 Human</button>
                <button onClick={() => addNode('memory')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🧠 Memory</button>
                <button onClick={() => addNode('cognee')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>⚡ Cognee</button>
                <button onClick={() => addNode('consensus')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🗳️ Jury</button>
                <button onClick={() => addNode('tool')} style={{ padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>🛠️ Tool</button>
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><PhoneIncoming size={18} color="#f97316" /><h3 style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>Telegram</h3></div>
              <input value={telegramId} onChange={e => setTelegramId(e.target.value)} placeholder="Chat ID" style={{ width: '100%', padding: 8, background: '#0f172a', border: '1px solid #334155', color: 'white', fontSize: '0.7rem', borderRadius: 4 }} />
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><Folder size={18} color="#94a3b8" /><h3 style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>Workspace</h3></div>
              <select value={workspaceDir} onChange={(e) => { if (e.target.value === 'CUSTOM') { const c = prompt("Pfad:", workspaceDir); if (c) setWorkspaceDir(c); } else setWorkspaceDir(e.target.value); }} style={{ width: '100%', padding: '8px', background: '#0f172a', border: '1px solid #334155', color: '#94a3b8', borderRadius: '6px', fontSize: '0.75rem', outline: 'none' }}>
                {availableDirs.map(d => <option key={d} value={d}>{d.replace('/home/mirkulix/', '~/')}</option>)}
                <option value="CUSTOM">+ Other Path...</option>
              </select>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><FileText size={18} color="#94a3b8" /><h3 style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>Files</h3></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {serverFiles.map(f => (
                  <div key={f.name} style={{ color: f.isDir ? '#60a5fa' : '#94a3b8', fontSize: '0.75rem', padding: '2px 0' }}>{f.isDir ? '📁' : '📄'} {f.name}</div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'knowledge' && (
          <div style={{ flex: 1, padding: 20, overflowY: 'auto' }}>
            <h3 style={{ color: 'white', fontSize: '1rem', marginBottom: 15 }}>Knowledge Base</h3>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, background: '#3b82f6', borderRadius: 8, cursor: 'pointer', color: 'white', fontSize: '0.8rem', fontWeight: 'bold' }}>
              <CloudUpload size={16} /> Upload Docs
              <input type="file" onChange={handleFileUpload} style={{ display: 'none' }} />
            </label>
            <div style={{ marginTop: 20 }}>
              {knowledgeList.map(k => (
                <div key={k.filename} style={{ padding: 8, borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '0.75rem' }}>{k.filename} {k.vectorized ? '✅' : '⏳'}</div>
              ))}
            </div>
          </div>
        )}

        {activeSubTab === 'analytics' && (
          <div style={{ flex: 1, padding: 20, overflowY: 'auto' }}>
            <h3 style={{ color: 'white', fontSize: '1rem', marginBottom: 15 }}>Stats</h3>
            {stats.map(s => (
              <div key={s.provider + s.node_type} style={{ marginBottom: 15, padding: 10, background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
                <div style={{ color: '#60a5fa', fontWeight: 'bold', fontSize: '0.8rem' }}>{s.provider} ({s.node_type})</div>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Avg Latency: {s.avgLatency.toFixed(2)}s</div>
                <div style={{ fontSize: '0.7rem', color: '#10b981' }}>Total Cost: ${s.totalCost.toFixed(4)}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ padding: 20, background: 'rgba(0,0,0,0.2)', marginTop: 'auto' }}>
          <div style={{ display: 'flex', gap: 5 }}>
            <button onClick={saveWorkspace} style={{ flex: 1, padding: 8, background: '#3b82f6', border: 'none', color: 'white', borderRadius: 4, fontSize: '0.7rem', fontWeight: 'bold' }}>SAVE DB</button>
            <button onClick={loadWorkspace} style={{ flex: 1, padding: 8, background: '#1e293b', border: '1px solid #334155', color: 'white', borderRadius: 4, fontSize: '0.7rem' }}>LOAD</button>
            <button onClick={deleteWorkspace} style={{ flex: 1, padding: 8, background: 'none', border: '1px solid #ef4444', color: '#ef4444', borderRadius: 4, fontSize: '0.7rem' }}>DEL</button>
          </div>
        </div>
      </div>

      {/* CENTER */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <div style={{ height: '60px', background: 'rgba(15,23,42,0.95)', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', padding: '0 20px', gap: 15 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 8, flexShrink: 0 }}>
            <Database size={22} color="#60a5fa" />
            <span style={{ fontSize: '1rem', background: 'linear-gradient(to right, #60a5fa, #a78bfa)', WebkitBackgroundClip: 'text', color: 'transparent', fontWeight: 800 }}>SWARM OS</span>
            {onSwitchTab && (
              <button onClick={onSwitchTab} style={{ padding: '6px 12px', background: 'rgba(59,130,246,0.1)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.3)', borderRadius: '6px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 5 }}><Activity size={14} /> Dashboard</button>
            )}
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', background: '#0f172a', borderRadius: '8px', padding: '0 12px', border: '1px solid #3b82f6' }}>
            <Target size={16} color="#3b82f6" style={{ marginRight: 8 }} />
            <input value={taskInput} onChange={e => setTaskInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) runSwarm(); }} placeholder="Swarm Goal..." style={{ flex: 1, background: 'none', border: 'none', color: 'white', padding: '10px 0', outline: 'none' }} />
          </div>
          <button onClick={() => runSwarm()} disabled={isRunning} style={{ padding: '10px 20px', background: '#10b981', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold' }}>LAUNCH</button>
          <button onClick={() => setShowChat(!showChat)} style={{ padding: 10, background: 'none', border: '1px solid #334155', color: 'white', borderRadius: 8 }}><MessageSquare size={18} /></button>
        </div>
        <div style={{ flex: 1 }}>
          <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onEdgeDoubleClick={(_e, edge) => setEdges((eds) => eds.filter((e) => e.id !== edge.id))} nodeTypes={nodeTypes} fitView>
            <Background color="#1e293b" />
            <Controls className="custom-controls" />
          </ReactFlow>
        </div>
      </div>

      {/* MESSENGER */}
      {showChat && (
        <div style={{ width: '380px', minWidth: '380px', background: 'rgba(15,23,42,0.98)', borderLeft: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)', flexShrink: 0 }}>
            <h3 style={{ color: 'white', margin: 0, fontSize: '1rem' }}>Swarm Messenger</h3>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {results.map((r, i) => (
              <div key={i} style={{ alignSelf: r.status === 'User' ? 'flex-end' : 'flex-start', maxWidth: '90%', background: r.status === 'User' ? '#3b82f6' : 'rgba(255,255,255,0.05)', padding: 10, borderRadius: 10 }}>
                <div style={{ fontSize: '0.6rem', color: r.status === 'User' ? '#bfdbfe' : '#60a5fa', marginBottom: 4 }}>{r.status}</div>
                <div style={{ fontSize: '0.8rem', color: '#fff', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{r.content}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: 12, borderTop: '1px solid rgba(255,255,255,0.1)', flexShrink: 0 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey && chatInput.trim()) {
                    const text = chatInput.trim();
                    setChatInput('');
                    runSwarm(text);
                  }
                }}
                placeholder="Message..."
                style={{ flex: 1, background: '#0f172a', color: 'white', border: '1px solid #334155', borderRadius: 8, padding: '10px 12px', outline: 'none', fontSize: '0.8rem' }}
              />
              <button
                onClick={() => {
                  if (chatInput.trim()) {
                    const text = chatInput.trim();
                    setChatInput('');
                    runSwarm(text);
                  }
                }}
                disabled={isRunning || !chatInput.trim()}
                style={{ padding: '10px 16px', background: isRunning ? '#334155' : '#10b981', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', fontSize: '0.8rem' }}
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
