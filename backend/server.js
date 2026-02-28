const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const axios = require('axios');
const cheerio = require('cheerio');
const TelegramBot = require('node-telegram-bot-api');
const multer = require('multer');
const pdf = require('pdf-parse');

const app = express();
app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

let db;
let bot;
const COST_MAP = {
    'OpenAI': { input: 0.00015, output: 0.0006 },
    'Gemini': { input: 0.000075, output: 0.0003 },
    'ZAI': { input: 0.0001, output: 0.0003 },
    'MiniMax': { input: 0.0001, output: 0.0003 },
    'Moonshot': { input: 0.0001, output: 0.0003 }
};

let pendingApprovals = {};

const ENV_PATH = path.join(process.env.HOME, '.openclaw', '.env');
function loadEnvMap() {
    const keys = {};
    if (fs.existsSync(ENV_PATH)) {
        fs.readFileSync(ENV_PATH, 'utf-8').split(/\r?\n/).forEach(line => {
            if (line.includes('=') && !line.startsWith('#')) {
                const parts = line.split('=');
                keys[parts[0].trim()] = parts.slice(1).join('=').trim();
            }
        });
    }
    return keys;
}

process.on('uncaughtException', (err) => console.error('UNCAUGHT EXCEPTION:', err));
process.on('unhandledRejection', (reason, promise) => console.error('UNHANDLED REJECTION:', reason));

(async () => {
    try {
        db = await open({
            filename: path.join(__dirname, 'swarm_os.db'),
            driver: sqlite3.Database
        });
        await db.exec(`
            CREATE TABLE IF NOT EXISTS workspaces (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, data TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE IF NOT EXISTS shared_memory (key TEXT PRIMARY KEY, value TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE IF NOT EXISTS analytics (id INTEGER PRIMARY KEY AUTOINCREMENT, node_type TEXT, provider TEXT, cost REAL, duration REAL, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE IF NOT EXISTS knowledge (id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT, content TEXT, vectorized INTEGER DEFAULT 0);
        `);

        const env = loadEnvMap();
        const telegramToken = env['TELEGRAM_TOKEN'];
        if (telegramToken) {
            bot = new TelegramBot(telegramToken, { polling: true });
            bot.on('message', (msg) => {
                const chatId = msg.chat.id;
                const text = msg.text?.toLowerCase();
                if (text === 'yes' || text === 'ok' || text === 'approve') {
                    const approval = Object.values(pendingApprovals).find(a => a.chatId === chatId);
                    if (approval) { approval.resolve(""); delete pendingApprovals[approval.id]; bot.sendMessage(chatId, "Approved."); }
                }
            });
        }
    } catch (e) {
        console.error("DB Init Error:", e);
    }
})();

// PING
app.get('/api/ping', (req, res) => res.json({ success: true, message: 'pong' }));

// DASHBOARD
app.get('/api/dashboard', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let whereClause = "WHERE 1=1";
        const params = [];
        if (startDate) { whereClause += " AND timestamp >= ?"; params.push(`${startDate} 00:00:00`); }
        if (endDate) { whereClause += " AND timestamp <= ?"; params.push(`${endDate} 23:59:59`); }

        const totalRow = await db.get(`SELECT SUM(cost) as totalCost, COUNT(*) as totalRequests FROM analytics ${whereClause}`, params);
        const providerStats = await db.all(`SELECT provider, SUM(cost) as cost, COUNT(*) as requests FROM analytics ${whereClause} GROUP BY provider`, params);

        const providers = ['OpenAI', 'Gemini', 'ZAI', 'MiniMax', 'Moonshot'].map(name => {
            const stat = providerStats.find(s => s.provider === name);
            return {
                name,
                status: 'active',
                cost: stat ? (stat.cost || 0) : 0,
                requests: stat ? (stat.requests || 0) : 0,
                budgetLimit: 10.00,
                avgTokenCost: "$0.0003/tok"
            };
        });

        const historyRows = await db.all(`SELECT DATE(timestamp) as date, provider, COUNT(*) as cnt FROM analytics ${whereClause} GROUP BY DATE(timestamp), provider ORDER BY date`, params);
        const dateMap = {};
        historyRows.forEach(r => {
            if (!dateMap[r.date]) dateMap[r.date] = { date: r.date, OpenAI: 0, Gemini: 0, ZAI: 0, MiniMax: 0, Moonshot: 0, Anthropic: 0 };
            dateMap[r.date][r.provider] = r.cnt;
        });

        res.json({
            totalCost: (totalRow?.totalCost || 0).toFixed(4),
            totalRequests: totalRow?.totalRequests || 0,
            providers,
            usageHistory: Object.values(dateMap)
        });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// TEMPLATES
app.get('/api/templates', (req, res) => {
    const templates = [
        {
            name: "🏗️ Full-Stack App Builder",
            description: "Architect plant die Architektur, Backend- und Frontend-Agents coden parallel, Terminal testet, Condition prüft mit Review-Loop. / Full pipeline: design → code → test → review loop.",
            data: {
                nodes: [
                    { id: 'fs_arch', type: 'architect', position: { x: 0, y: 150 }, data: { id: 'fs_arch', status: 'idle' } },
                    { id: 'fs_back', type: 'agent', position: { x: 350, y: 50 }, data: { id: 'fs_back', provider: 'OpenAI', model: 'gpt-4o', role: 'Senior Backend Developer', goal: 'Write robust server-side code with proper error handling, API routes, and database logic', status: 'idle' } },
                    { id: 'fs_front', type: 'agent', position: { x: 350, y: 280 }, data: { id: 'fs_front', provider: 'Gemini', model: 'gemini-2.5-flash', role: 'Senior Frontend Developer', goal: 'Build responsive UI components with clean state management and API integration', status: 'idle' } },
                    { id: 'fs_term', type: 'terminal', position: { x: 700, y: 150 }, data: { id: 'fs_term', language: 'bash', status: 'idle' } },
                    { id: 'fs_cond', type: 'condition', position: { x: 1000, y: 150 }, data: { id: 'fs_cond', goal: 'All tests pass and no errors?', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_fs1', source: 'fs_arch', target: 'fs_back', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_fs2', source: 'fs_arch', target: 'fs_front', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_fs3', source: 'fs_back', target: 'fs_term', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_fs4', source: 'fs_front', target: 'fs_term', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_fs5', source: 'fs_term', target: 'fs_cond', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_fs6', source: 'fs_cond', target: 'fs_back', sourceHandle: 'fail', animated: true, style: { stroke: '#ef4444', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "🐛 Bug Fixer Pipeline",
            description: "Analyst identifiziert den Bug, Fixer schreibt den Patch, Terminal testet, Loop bis fehlerfrei. / Analyze → fix → test → retry loop.",
            data: {
                nodes: [
                    { id: 'bf_analyst', type: 'agent', position: { x: 0, y: 100 }, data: { id: 'bf_analyst', provider: 'OpenAI', model: 'gpt-4o', role: 'Bug Analyst', goal: 'Analyze error logs and code to identify root cause of the bug. Output a precise diagnosis with affected files and line numbers.', status: 'idle' } },
                    { id: 'bf_fixer', type: 'agent', position: { x: 350, y: 100 }, data: { id: 'bf_fixer', provider: 'OpenAI', model: 'gpt-4o', role: 'Bug Fixer', goal: 'Write a minimal, targeted fix for the diagnosed bug. Output only the corrected code.', status: 'idle' } },
                    { id: 'bf_term', type: 'terminal', position: { x: 700, y: 100 }, data: { id: 'bf_term', language: 'bash', status: 'idle' } },
                    { id: 'bf_cond', type: 'condition', position: { x: 1000, y: 100 }, data: { id: 'bf_cond', goal: 'Tests pass without errors?', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_bf1', source: 'bf_analyst', target: 'bf_fixer', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_bf2', source: 'bf_fixer', target: 'bf_term', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_bf3', source: 'bf_term', target: 'bf_cond', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_bf4', source: 'bf_cond', target: 'bf_fixer', sourceHandle: 'fail', animated: true, style: { stroke: '#ef4444', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "🔍 Code Review & Refactor",
            description: "Reviewer prüft Code-Qualität, bei Fail refactored ein Agent, Lint prüft final. / Review → conditional refactor → lint check.",
            data: {
                nodes: [
                    { id: 'cr_rev', type: 'agent', position: { x: 0, y: 100 }, data: { id: 'cr_rev', provider: 'OpenAI', model: 'gpt-4o', role: 'Senior Code Reviewer', goal: 'Review code for bugs, security issues, performance problems, and style violations. Output PASS or FAIL with detailed findings.', status: 'idle' } },
                    { id: 'cr_cond', type: 'condition', position: { x: 350, y: 100 }, data: { id: 'cr_cond', goal: 'Review passed?', status: 'idle' } },
                    { id: 'cr_refactor', type: 'agent', position: { x: 700, y: 0 }, data: { id: 'cr_refactor', provider: 'Gemini', model: 'gemini-2.5-flash', role: 'Code Refactorer', goal: 'Refactor code based on review feedback. Apply clean code principles, improve naming, extract functions, and fix all flagged issues.', status: 'idle' } },
                    { id: 'cr_lint', type: 'terminal', position: { x: 700, y: 220 }, data: { id: 'cr_lint', language: 'bash', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_cr1', source: 'cr_rev', target: 'cr_cond', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_cr2', source: 'cr_cond', target: 'cr_refactor', sourceHandle: 'fail', animated: true, style: { stroke: '#ef4444', strokeWidth: 2 } },
                    { id: 'e_cr3', source: 'cr_cond', target: 'cr_lint', animated: true, style: { stroke: '#10b981', strokeWidth: 2 } },
                    { id: 'e_cr4', source: 'cr_refactor', target: 'cr_rev', animated: true, style: { stroke: '#f59e0b', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "⚡ API Generator",
            description: "Architect designed das Schema, Agent coded die API, Tool schreibt die Datei, Terminal testet. / Schema design → API code → file write → test.",
            data: {
                nodes: [
                    { id: 'ag_arch', type: 'architect', position: { x: 0, y: 100 }, data: { id: 'ag_arch', status: 'idle' } },
                    { id: 'ag_schema', type: 'agent', position: { x: 350, y: 100 }, data: { id: 'ag_schema', provider: 'OpenAI', model: 'gpt-4o', role: 'API Schema Designer', goal: 'Design a clean REST API schema with endpoints, request/response types, validation rules, and error codes. Output OpenAPI-compatible JSON.', status: 'idle' } },
                    { id: 'ag_coder', type: 'agent', position: { x: 700, y: 100 }, data: { id: 'ag_coder', provider: 'Gemini', model: 'gemini-2.5-flash', role: 'API Developer', goal: 'Implement the API endpoints with proper routing, middleware, validation, and error handling based on the schema.', status: 'idle' } },
                    { id: 'ag_tool', type: 'tool', position: { x: 1050, y: 0 }, data: { id: 'ag_tool', filename: 'api_output.js', status: 'idle' } },
                    { id: 'ag_term', type: 'terminal', position: { x: 1050, y: 220 }, data: { id: 'ag_term', language: 'bash', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_ag1', source: 'ag_arch', target: 'ag_schema', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_ag2', source: 'ag_schema', target: 'ag_coder', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_ag3', source: 'ag_coder', target: 'ag_tool', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_ag4', source: 'ag_coder', target: 'ag_term', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "🌐 Research → Code",
            description: "Web-Recherche liefert Kontext, Analyst fasst zusammen, Coder implementiert, Terminal testet mit Review. / Web search → analysis → implementation → test.",
            data: {
                nodes: [
                    { id: 'rc_search', type: 'search', position: { x: 0, y: 100 }, data: { id: 'rc_search', query: '', status: 'idle' } },
                    { id: 'rc_analyst', type: 'agent', position: { x: 350, y: 100 }, data: { id: 'rc_analyst', provider: 'Gemini', model: 'gemini-2.5-flash', role: 'Research Analyst', goal: 'Analyze search results and extract key technical insights, best practices, and implementation patterns. Provide a structured summary for the coder.', status: 'idle' } },
                    { id: 'rc_coder', type: 'agent', position: { x: 700, y: 100 }, data: { id: 'rc_coder', provider: 'OpenAI', model: 'gpt-4o', role: 'Implementation Engineer', goal: 'Write production-ready code based on the research findings. Follow best practices identified in the analysis.', status: 'idle' } },
                    { id: 'rc_term', type: 'terminal', position: { x: 1050, y: 100 }, data: { id: 'rc_term', language: 'bash', status: 'idle' } },
                    { id: 'rc_cond', type: 'condition', position: { x: 1350, y: 100 }, data: { id: 'rc_cond', goal: 'Implementation correct?', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_rc1', source: 'rc_search', target: 'rc_analyst', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_rc2', source: 'rc_analyst', target: 'rc_coder', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_rc3', source: 'rc_coder', target: 'rc_term', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_rc4', source: 'rc_term', target: 'rc_cond', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_rc5', source: 'rc_cond', target: 'rc_coder', sourceHandle: 'fail', animated: true, style: { stroke: '#ef4444', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "🧪 Test-Driven Development",
            description: "Test Writer schreibt Tests zuerst, Terminal führt aus (Fail erwartet), Agent implementiert, erneuter Test bis Grün. / Write tests first → run (expect fail) → implement → run again → verify.",
            data: {
                nodes: [
                    { id: 'tdd_writer', type: 'agent', position: { x: 0, y: 100 }, data: { id: 'tdd_writer', provider: 'OpenAI', model: 'gpt-4o', role: 'Test Engineer', goal: 'Write comprehensive unit tests that cover edge cases, error conditions, and happy paths. Tests should be failing initially (red phase of TDD).', status: 'idle' } },
                    { id: 'tdd_run1', type: 'terminal', position: { x: 350, y: 100 }, data: { id: 'tdd_run1', language: 'bash', status: 'idle' } },
                    { id: 'tdd_impl', type: 'agent', position: { x: 700, y: 100 }, data: { id: 'tdd_impl', provider: 'OpenAI', model: 'gpt-4o', role: 'Implementation Developer', goal: 'Write the minimal code required to make all failing tests pass. Follow SOLID principles and keep it simple.', status: 'idle' } },
                    { id: 'tdd_run2', type: 'terminal', position: { x: 1050, y: 100 }, data: { id: 'tdd_run2', language: 'bash', status: 'idle' } },
                    { id: 'tdd_cond', type: 'condition', position: { x: 1350, y: 100 }, data: { id: 'tdd_cond', goal: 'All tests green?', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_tdd1', source: 'tdd_writer', target: 'tdd_run1', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_tdd2', source: 'tdd_run1', target: 'tdd_impl', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_tdd3', source: 'tdd_impl', target: 'tdd_run2', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_tdd4', source: 'tdd_run2', target: 'tdd_cond', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_tdd5', source: 'tdd_cond', target: 'tdd_impl', sourceHandle: 'fail', animated: true, style: { stroke: '#ef4444', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "🗳️ Multi-Model Consensus Coder",
            description: "3 Provider stimmen ab (Consensus), Synthesizer vereint das beste Ergebnis, Tool schreibt die Datei. / 3-provider voting → synthesis → file output.",
            data: {
                nodes: [
                    { id: 'mc_cons', type: 'consensus', position: { x: 0, y: 100 }, data: { id: 'mc_cons', status: 'idle' } },
                    { id: 'mc_synth', type: 'agent', position: { x: 400, y: 100 }, data: { id: 'mc_synth', provider: 'OpenAI', model: 'gpt-4o', role: 'Code Synthesizer', goal: 'Analyze outputs from multiple AI models and synthesize the best solution. Combine strengths of each approach into one optimal implementation.', status: 'idle' } },
                    { id: 'mc_tool', type: 'tool', position: { x: 800, y: 100 }, data: { id: 'mc_tool', filename: 'consensus_output.js', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_mc1', source: 'mc_cons', target: 'mc_synth', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_mc2', source: 'mc_synth', target: 'mc_tool', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } }
                ]
            }
        },
        {
            name: "📝 Documentation Generator",
            description: "Code-Analyst versteht den Code, Doc Writer generiert Dokumentation, Tool schreibt README. / Analyze code → write docs → save README.",
            data: {
                nodes: [
                    { id: 'dg_analyst', type: 'agent', position: { x: 0, y: 100 }, data: { id: 'dg_analyst', provider: 'Gemini', model: 'gemini-2.5-flash', role: 'Code Analyst', goal: 'Analyze the codebase structure, identify key modules, functions, and data flows. Output a structured technical summary with architecture overview.', status: 'idle' } },
                    { id: 'dg_writer', type: 'agent', position: { x: 400, y: 100 }, data: { id: 'dg_writer', provider: 'OpenAI', model: 'gpt-4o', role: 'Documentation Writer', goal: 'Write comprehensive, developer-friendly documentation in Markdown format. Include setup instructions, API reference, architecture diagrams (mermaid), and usage examples.', status: 'idle' } },
                    { id: 'dg_tool', type: 'tool', position: { x: 800, y: 100 }, data: { id: 'dg_tool', filename: 'README.md', status: 'idle' } }
                ],
                edges: [
                    { id: 'e_dg1', source: 'dg_analyst', target: 'dg_writer', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } },
                    { id: 'e_dg2', source: 'dg_writer', target: 'dg_tool', animated: true, style: { stroke: '#94a3b8', strokeWidth: 2 } }
                ]
            }
        }
    ];
    res.json({ success: true, templates });
});

// WORKSPACES
app.get('/api/workspaces', async (req, res) => {
    const rows = await db.all('SELECT name FROM workspaces ORDER BY updated_at DESC');
    res.json({ success: true, list: rows.map(r => r.name) });
});

app.get('/api/workspaces/:name', async (req, res) => {
    const row = await db.get('SELECT data FROM workspaces WHERE name = ?', [req.params.name]);
    res.json({ success: true, data: row ? JSON.parse(row.data) : null });
});

app.post('/api/workspaces', async (req, res) => {
    const { name, data } = req.body;
    await db.run('INSERT OR REPLACE INTO workspaces (name, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)', [name, JSON.stringify(data)]);
    res.json({ success: true });
});

app.delete('/api/workspaces/:name', async (req, res) => {
    await db.run('DELETE FROM workspaces WHERE name = ?', [req.params.name]);
    res.json({ success: true });
});

// MODELS — dynamic fetch for OpenAI/Gemini, hardcoded fallback for others
let modelCache = { data: null, ts: 0 };

app.get('/api/models/list', async (req, res) => {
    const env = loadEnvMap();
    const now = Date.now();
    // Cache for 5 minutes
    if (modelCache.data && (now - modelCache.ts) < 300000) {
        return res.json({ success: true, providers: modelCache.data });
    }

    const providers = {};

    // OpenAI — dynamic
    if (env['OPENAI_API_KEY']) {
        try {
            const r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${env['OPENAI_API_KEY']}` }, signal: AbortSignal.timeout(8000) });
            const d = await r.json();
            if (d.data) {
                providers.OpenAI = d.data
                    .filter(m => /^(gpt-4o|gpt-4-turbo|gpt-3\.5-turbo|o1|o3|o4)/.test(m.id) && !/(audio|realtime|tts|transcribe|search|diarize|instruct|deep-research)/.test(m.id))
                    .map(m => m.id).sort();
            } else {
                providers.OpenAI = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'];
            }
        } catch(e) {
            providers.OpenAI = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'];
        }
    } else {
        providers.OpenAI = [];
    }

    // Gemini — dynamic
    if (env['GOOGLE_API_KEY']) {
        try {
            const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${env['GOOGLE_API_KEY']}`, { signal: AbortSignal.timeout(8000) });
            const d = await r.json();
            if (d.models) {
                providers.Gemini = d.models
                    .filter(m => m.name.includes('gemini') && m.supportedGenerationMethods?.includes('generateContent') && !/(preview-tts|robotics|computer-use|customtools|image-preview)/.test(m.name))
                    .map(m => m.name.replace('models/', '')).sort();
            } else {
                providers.Gemini = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'];
            }
        } catch(e) {
            providers.Gemini = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'];
        }
    } else {
        providers.Gemini = [];
    }

    // ZAI — key check + hardcoded models
    providers.ZAI = env['ZAI_API_KEY'] ? ['glm-4-plus', 'glm-zero-preview'] : [];

    // MiniMax — key check + hardcoded models
    providers.MiniMax = env['MINIMAX_API_KEY'] ? ['MiniMax-Text-01', 'MiniMax-M2.5-Lightning'] : [];

    // Moonshot — key check + hardcoded models
    providers.Moonshot = env['MOONSHOT_API_KEY'] ? ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'] : [];

    modelCache = { data: providers, ts: now };
    res.json({ success: true, providers });
});

// EXECUTION
async function callProvider(provider, model, role, input, goal) {
    const env = loadEnvMap();
    let url, options;
    const sysPrompt = `${role}\n\nGoal: ${goal}`;

    if (provider === 'OpenAI') {
        const key = env['OPENAI_API_KEY'];
        if (!key) throw new Error('OpenAI API key not configured');
        const useModel = model || 'gpt-4o-mini';
        // o1/o3/o4 models don't support system messages
        const isReasoning = /^o[134]/.test(useModel);
        url = 'https://api.openai.com/v1/chat/completions';
        options = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
            body: JSON.stringify({
                model: useModel,
                messages: isReasoning
                    ? [{ role: 'user', content: `${sysPrompt}\n\n${input}` }]
                    : [{ role: 'system', content: sysPrompt }, { role: 'user', content: input }]
            })
        };
    } else if (provider === 'Gemini') {
        const key = env['GOOGLE_API_KEY'];
        if (!key) throw new Error('Google API key not configured');
        const useModel = model || 'gemini-2.0-flash';
        url = `https://generativelanguage.googleapis.com/v1beta/models/${useModel}:generateContent?key=${key}`;
        options = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: sysPrompt }] },
                contents: [{ role: 'user', parts: [{ text: input }] }]
            })
        };
    } else if (provider === 'ZAI') {
        const key = env['ZAI_API_KEY'];
        if (!key) throw new Error('ZAI API key not configured');
        url = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
        options = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
            body: JSON.stringify({ model: model || 'glm-4-plus', messages: [{ role: 'system', content: sysPrompt }, { role: 'user', content: input }] })
        };
    } else if (provider === 'MiniMax') {
        const key = env['MINIMAX_API_KEY'];
        if (!key) throw new Error('MiniMax API key not configured');
        url = 'https://api.minimax.chat/v1/text/chatcompletion_v2';
        options = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
            body: JSON.stringify({ model: model || 'MiniMax-Text-01', messages: [{ role: 'system', content: sysPrompt }, { role: 'user', content: input }] })
        };
    } else if (provider === 'Moonshot') {
        const key = env['MOONSHOT_API_KEY'];
        if (!key) throw new Error('Moonshot API key not configured');
        url = 'https://api.moonshot.cn/v1/chat/completions';
        options = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
            body: JSON.stringify({ model: model || 'moonshot-v1-8k', messages: [{ role: 'system', content: sysPrompt }, { role: 'user', content: input }] })
        };
    } else {
        throw new Error(`Unknown provider: ${provider}`);
    }

    const start = Date.now();
    const apiRes = await fetch(url, options);
    const data = await apiRes.json();
    const end = Date.now();

    // Extract output with error handling
    let output = "";
    if (provider === 'Gemini') {
        if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
            output = data.candidates[0].content.parts[0].text;
        } else if (data.error) {
            throw new Error(`Gemini API error: ${data.error.message || JSON.stringify(data.error)}`);
        } else {
            throw new Error(`Gemini returned unexpected response: ${JSON.stringify(data).slice(0, 300)}`);
        }
    } else {
        if (data.choices?.[0]?.message?.content) {
            output = data.choices[0].message.content;
        } else if (data.error) {
            throw new Error(`${provider} API error: ${data.error.message || data.error.status_msg || JSON.stringify(data.error)}`);
        } else if (data.base_resp?.status_msg) {
            throw new Error(`${provider} API error: ${data.base_resp.status_msg}`);
        } else {
            throw new Error(`${provider} returned unexpected response: ${JSON.stringify(data).slice(0, 300)}`);
        }
    }

    const cost = ((input.length + output.length) / 4000) * 0.01;
    const duration = (end - start) / 1000;
    await db.run('INSERT INTO analytics (node_type, provider, cost, duration) VALUES (?, ?, ?, ?)', ['agent', provider, cost, duration]);
    return { output, cost, duration };
}

app.post('/api/swarm/execute_agent', async (req, res) => {
    try {
        const result = await callProvider(req.body.provider, req.body.model, req.body.role, req.body.input, req.body.goal);
        res.json({ success: true, ...result });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

app.post('/api/swarm/orchestrate', async (req, res) => {
    try {
        const { task } = req.body;
        const result = await callProvider('OpenAI', 'gpt-4o-mini', 'You are an AI architect. Return ONLY valid JSON array of objects with fields "model", "role", "goal".', task, 'Orchestrate');
        const agents = JSON.parse(result.output.replace(/```json?\n?/g, '').replace(/```/g, '').trim());
        res.json({ success: true, agents, cost: result.cost });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// SEARCH
app.post('/api/swarm/execute_search', async (req, res) => {
    try {
        const response = await axios.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(req.body.query)}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const $ = cheerio.load(response.data);
        const results = [];
        $('.result__title').slice(0, 3).each((i, el) => results.push($(el).text().trim()));
        res.json({ success: true, output: `Results: ${results.join(', ')}`, cost: 0 });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// BROWSER EXECUTION
app.post('/api/swarm/execute_browser', async (req, res) => {
    const { url, task } = req.body;
    const start = Date.now();
    try {
        const { chromium } = require('playwright');
        const browser = await chromium.launch({ headless: true });
        const page = await browser.newPage();
        await page.goto(url, { waitUntil: 'networkidle' });

        const text = await page.evaluate(() => document.body.innerText.substring(0, 5000));
        const title = await page.title();

        await browser.close();
        const duration = (Date.now() - start) / 1000;
        await db.run('INSERT INTO analytics (node_type, provider, cost, duration) VALUES (?, ?, ?, ?)', ['browser', 'Playwright', 0.001, duration]);
        res.json({ success: true, output: `BROWSER AT ${url} (${title}):\n\n${text}`, cost: 0.001 });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// FILE WRTITER TOOL
app.post('/api/swarm/execute_tool', (req, res) => {
    const { filename, content, workspaceDir } = req.body;
    try {
        const outDir = workspaceDir ? path.resolve(workspaceDir) : path.join(process.env.HOME, 'ai-dashboard', 'workspace');
        if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
        const filepath = path.join(outDir, filename || 'output.txt');
        let cleanContent = content;
        if (cleanContent.includes('```')) {
            const parts = cleanContent.split('```');
            if (parts.length >= 3) {
                let codePart = parts[1];
                if (codePart.includes('\n')) codePart = codePart.substring(codePart.indexOf('\n') + 1);
                cleanContent = codePart.trim();
            }
        }
        fs.writeFileSync(filepath, cleanContent, 'utf-8');
        res.json({ success: true, message: `Successfully wrote file to ${filepath}` });
    } catch (e) {
        res.status(500).json({ success: false, message: `Failed to write file: ${e.message}` });
    }
});

// CONSENSUS
app.post('/api/swarm/execute_consensus', async (req, res) => {
    try {
        const { task, input, models } = req.body;
        const promises = models.map(m =>
            callProvider(m.provider, m.model, 'You are a helpful expert. Give a clear, concise answer.', input, task)
                .then(r => ({ provider: m.provider, output: r.output, cost: r.cost }))
                .catch(e => ({ provider: m.provider, output: `[ERROR] ${e.message}`, cost: 0 }))
        );
        const results = await Promise.all(promises);
        const totalCost = results.reduce((sum, r) => sum + r.cost, 0);

        const summaryParts = results.map(r => `--- ${r.provider} ---\n${r.output}`).join('\n\n');
        const consensusPrompt = `Multiple AI providers answered the same question. Compare their answers and produce a single best consensus answer. Here are the responses:\n\n${summaryParts}`;

        let finalOutput;
        try {
            const consensus = await callProvider('OpenAI', 'gpt-4o-mini', 'You are a consensus builder. Synthesize multiple AI answers into one best answer.', consensusPrompt, task);
            finalOutput = `[CONSENSUS]\n${consensus.output}\n\n[INDIVIDUAL RESPONSES]\n${summaryParts}`;
        } catch (e) {
            finalOutput = `[NO CONSENSUS - showing individual responses]\n\n${summaryParts}`;
        }

        res.json({ success: true, output: finalOutput, cost: totalCost });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// HUMAN PAUSE
app.post('/api/swarm/pause', async (req, res) => {
    const { id, content, chatId } = req.body;
    if (bot && chatId) {
        bot.sendMessage(chatId, `🤖 SWARM PAUSED at Node ${id}.\n\nIntermediate Result:\n${content.substring(0, 500)}...\n\nReply with 'YES' to continue or 'FIX <feedback>' to correct.`);
    }
    const result = await new Promise((resolve) => { pendingApprovals[id] = { id, chatId, resolve }; });
    res.json({ success: true, feedback: result });
});

// TERMINAL
app.post('/api/swarm/execute_terminal', async (req, res) => {
    try {
        const cmd = req.body.language === 'python' ? `python3 -c ${JSON.stringify(req.body.code)}` : `node -e ${JSON.stringify(req.body.code)}`;
        exec(cmd, (error, stdout, stderr) => res.json({ success: true, execution_result: stdout || stderr || error?.message }));
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// DIRECTORIES
app.get('/api/workspace/list_dirs', (req, res) => {
    const dirs = fs.readdirSync(process.env.HOME, { withFileTypes: true }).filter(i => i.isDirectory() && !i.name.startsWith('.')).map(i => path.join(process.env.HOME, i.name));
    res.json({ success: true, dirs });
});

// FILES
app.get('/api/files', (req, res) => {
    const dir = req.query.path || path.join(__dirname, 'workspace');
    if (!fs.existsSync(dir)) return res.json({ success: true, files: [] });
    const files = fs.readdirSync(dir, { withFileTypes: true }).map(f => ({ name: f.name, isDir: f.isDirectory() }));
    res.json({ success: true, files });
});

// KNOWLEDGE
app.get('/api/knowledge/list', async (req, res) => {
    try {
        const rows = await db.all('SELECT filename, vectorized FROM knowledge ORDER BY id DESC');
        res.json({ success: true, list: rows });
    } catch (e) { res.json({ success: true, list: [] }); }
});

app.post('/api/knowledge/ingest', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });
        let content = '';
        const filePath = req.file.path;
        if (req.file.originalname.endsWith('.pdf')) {
            const dataBuffer = fs.readFileSync(filePath);
            const pdfData = await pdf(dataBuffer);
            content = pdfData.text;
        } else {
            content = fs.readFileSync(filePath, 'utf-8');
        }
        await db.run('INSERT INTO knowledge (filename, content, vectorized) VALUES (?, ?, 1)', [req.file.originalname, content]);
        fs.unlinkSync(filePath);
        res.json({ success: true, message: `Ingested ${req.file.originalname}` });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ANALYTICS
app.get('/api/analytics/stats', async (req, res) => {
    try {
        const rows = await db.all('SELECT provider, node_type, AVG(duration) as avgLatency, SUM(cost) as totalCost FROM analytics GROUP BY provider, node_type');
        res.json({ success: true, stats: rows || [] });
    } catch (e) { res.json({ success: true, stats: [] }); }
});

// EXPORT
app.get('/api/export', async (req, res) => {
    try {
        const rows = await db.all('SELECT * FROM analytics ORDER BY timestamp DESC');
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=swarm_os_export.csv');
        let csv = 'id,node_type,provider,cost,duration,timestamp\n';
        rows.forEach(r => { csv += `${r.id},${r.node_type},${r.provider},${r.cost},${r.duration},${r.timestamp}\n`; });
        res.send(csv);
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// MEMORY
app.get('/api/memory/:key', async (req, res) => {
    const row = await db.get('SELECT value FROM shared_memory WHERE key = ?', [req.params.key]);
    res.json({ success: true, value: row ? row.value : "" });
});

app.post('/api/memory', async (req, res) => {
    await db.run('INSERT OR REPLACE INTO shared_memory (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)', [req.body.key, req.body.value]);
    res.json({ success: true });
});

// COGNEE
app.post('/api/cognee/ingest', (req, res) => {
    const child = exec(`python3 ${path.join(__dirname, 'cognee_bridge.py')} ingest`);
    child.stdin.write(req.body.text); child.stdin.end();
    child.on('close', () => res.json({ success: true, message: "Cognified" }));
});

app.post('/api/cognee/search', (req, res) => {
    exec(`python3 ${path.join(__dirname, 'cognee_bridge.py')} search "${req.body.query}"`, (err, stdout) => res.json({ success: true, output: stdout }));
});

app.listen(4646, '0.0.0.0', () => console.log('Backend running on port 4646'));
