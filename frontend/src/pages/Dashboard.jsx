import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Activity, Database, Network, TrendingUp, Zap, Pill, FlaskConical, Dna, ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ForceGraph2D from 'react-force-graph-2d';
import MoleculeViewer from '../components/MoleculeViewer';
import apiClient from '../api/client';

// ── Static data ───────────────────────────────────────────────
const mockPerformanceData = [
  { name: 'Mon', accuracy: 82, predictions: 120 },
  { name: 'Tue', accuracy: 84, predictions: 132 },
  { name: 'Wed', accuracy: 85, predictions: 101 },
  { name: 'Thu', accuracy: 89, predictions: 145 },
  { name: 'Fri', accuracy: 91, predictions: 180 },
  { name: 'Sat', accuracy: 92, predictions: 210 },
  { name: 'Sun', accuracy: 94, predictions: 250 },
];

const NODE_COLORS = {
  drug: '#a855f7',
  disease: '#f97316',
  protein: '#22d3ee',
  unknown: '#6ee7b7',
};

// ── StatCard ──────────────────────────────────────────────────
const StatCard = ({ title, value, icon: Icon, subtitle, badgeText, badgeColor, iconColor, bgGlow }) => (
  <div className="p-5 bg-card border border-border/90 rounded-2xl shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
    {/* Subtle Background Glow */}
    <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl opacity-15 transition-all group-hover:opacity-30 ${bgGlow}`}></div>
    
    <div className="flex justify-between items-start mb-3 relative z-10">
      <div className="space-y-1">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h3>
        <p className="text-3xl font-extrabold tracking-tight text-foreground">{value}</p>
      </div>
      <div className={`p-3 rounded-xl border flex items-center justify-center ${iconColor}`}>
        <Icon size={20} />
      </div>
    </div>
    
    <div className="flex items-center justify-between text-xs relative z-10 pt-2.5 border-t border-border/50">
      <span className="text-muted-foreground text-[11px] font-medium">{subtitle}</span>
      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeColor}`}>
        {badgeText}
      </span>
    </div>
  </div>
);

// ── KnowledgeGraph component ─────────────────────────────────
const KnowledgeGraph = ({ expanded, onToggleExpand }) => {
  const fgRef = useRef();
  const containerRef = useRef();
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [dimensions, setDimensions] = useState({ width: 500, height: 350 });
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);

  // Measure container
  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth || 500,
          height: containerRef.current.offsetHeight || 350,
        });
      }
    };
    measure();
    const timer = setTimeout(measure, 300);
    window.addEventListener('resize', measure);
    return () => { window.removeEventListener('resize', measure); clearTimeout(timer); };
  }, [expanded]);

  // Fetch knowledge graph from Neo4j
  useEffect(() => {
    const fetchGraph = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get('/dashboard/knowledge-graph', { params: { limit: expanded ? 150 : 60 } });
        const { nodes, links } = res.data;
        setGraphData({
          nodes: nodes.map(n => ({ ...n, val: n.type === 'drug' ? 5 : n.type === 'disease' ? 4 : 2 })),
          links: links,
        });
      } catch (err) {
        console.error('Failed to fetch knowledge graph:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchGraph();
  }, [expanded]);

  // Zoom to fit after data loads
  useEffect(() => {
    if (fgRef.current && graphData.nodes.length > 0) {
      setTimeout(() => {
        try { fgRef.current.zoomToFit(400, 40); } catch(e) {}
      }, 800);
    }
  }, [graphData]);

  const paintNode = useCallback((node, ctx, globalScale) => {
    const color = NODE_COLORS[node.type] || NODE_COLORS.unknown;
    const radius = Math.sqrt(node.val || 2) * 3;

    // Glow
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius + 3, 0, 2 * Math.PI);
    ctx.fillStyle = color + '22';
    ctx.fill();

    // Body
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff33';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Labels when zoomed or selected
    if (globalScale > 1.2 || (selectedNode && selectedNode.id === node.id)) {
      ctx.font = `${Math.max(10, 12 / globalScale)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(node.name || node.id, node.x, node.y + radius + 3);
    }
  }, [selectedNode]);

  const handleNodeClick = useCallback((node) => {
    setSelectedNode(prev => prev?.id === node.id ? null : node);
    if (fgRef.current) {
      fgRef.current.centerAt(node.x, node.y, 500);
      fgRef.current.zoom(3, 500);
    }
  }, []);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      {loading ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <Activity className="animate-spin text-primary" size={24} />
          <span className="ml-2 text-muted-foreground">Loading graph from Neo4j...</span>
        </div>
      ) : (
        <ForceGraph2D
          ref={fgRef}
          graphData={graphData}
          width={dimensions.width}
          height={dimensions.height}
          nodeCanvasObject={paintNode}
          nodePointerAreaPaint={(node, color, ctx) => {
            const radius = Math.sqrt(node.val || 2) * 3 + 4;
            ctx.beginPath();
            ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
            ctx.fillStyle = color;
            ctx.fill();
          }}
          nodeLabel={node => `${node.name || node.id}\n(${node.type})`}
          onNodeClick={handleNodeClick}
          linkColor={() => 'rgba(148, 163, 184, 0.25)'}
          linkWidth={1}
          linkDirectionalArrowLength={3}
          linkDirectionalArrowRelPos={1}
          linkDirectionalArrowColor={() => 'rgba(148, 163, 184, 0.4)'}
          linkLabel="relationship"
          d3VelocityDecay={0.3}
          d3AlphaDecay={0.03}
          backgroundColor="transparent"
          cooldownTicks={150}
        />
      )}

      {/* Legend */}
      <div style={{ position: 'absolute', bottom: 8, left: 8, display: 'flex', gap: '12px', fontSize: '11px', color: '#94a3b8' }}>
        <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: NODE_COLORS.drug, marginRight: 4 }}></span>Drug</span>
        <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: NODE_COLORS.disease, marginRight: 4 }}></span>Disease</span>
        <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: NODE_COLORS.protein, marginRight: 4 }}></span>Protein</span>
      </div>

      {/* Selected node info panel */}
      {selectedNode && (
        <div style={{
          position: 'absolute', top: 8, right: 8,
          background: 'rgba(15,15,25,0.9)', border: '1px solid rgba(148,163,184,0.2)',
          borderRadius: 8, padding: '12px 16px', maxWidth: 220, backdropFilter: 'blur(8px)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontWeight: 700, color: NODE_COLORS[selectedNode.type] || '#fff' }}>
              {selectedNode.type?.toUpperCase()}
            </span>
            <button onClick={() => setSelectedNode(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
              <X size={14} />
            </button>
          </div>
          <p style={{ fontSize: 14, fontWeight: 600, color: '#e2e8f0', margin: 0 }}>{selectedNode.name}</p>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 0' }}>{selectedNode.id}</p>
        </div>
      )}

      {/* Expand button */}
      <button
        onClick={onToggleExpand}
        style={{
          position: 'absolute', top: 8, left: 8,
          background: 'rgba(15,15,25,0.8)', border: '1px solid rgba(148,163,184,0.2)',
          borderRadius: 6, padding: '6px', cursor: 'pointer', color: '#94a3b8',
        }}
        title={expanded ? 'Exit fullscreen' : 'Expand to fullscreen'}
      >
        {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </button>
    </div>
  );
};

// ── MoleculeCarousel component ────────────────────────────────
const MoleculeCarousel = () => {
  const [drugs, setDrugs] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sdfData, setSdfData] = useState(null);
  const [loadingMol, setLoadingMol] = useState(false);
  const timerRef = useRef(null);

  // Fetch the list of featured drugs
  useEffect(() => {
    const fetchDrugs = async () => {
      try {
        const res = await apiClient.get('/dashboard/featured-drugs', { params: { count: 10 } });
        setDrugs(res.data.drugs || []);
      } catch (err) {
        console.error('Failed to fetch featured drugs:', err);
      }
    };
    fetchDrugs();
  }, []);

  // Fetch SDF for current drug
  useEffect(() => {
    if (drugs.length === 0) return;
    const drug = drugs[currentIdx];
    if (!drug) return;

    const fetchSDF = async () => {
      setLoadingMol(true);
      try {
        const res = await apiClient.get(`/molecule/drug/${drug.id}`);
        setSdfData(res.data.sdf_data);
      } catch (err) {
        console.error(`Failed to fetch SDF for ${drug.id}:`, err);
        setSdfData(null);
      } finally {
        setLoadingMol(false);
      }
    };
    fetchSDF();
  }, [currentIdx, drugs]);

  // Auto-rotate every 8 seconds
  useEffect(() => {
    if (drugs.length <= 1) return;
    timerRef.current = setInterval(() => {
      setCurrentIdx(prev => (prev + 1) % drugs.length);
    }, 8000);
    return () => clearInterval(timerRef.current);
  }, [drugs]);

  const goNext = () => {
    clearInterval(timerRef.current);
    setCurrentIdx(prev => (prev + 1) % drugs.length);
  };
  const goPrev = () => {
    clearInterval(timerRef.current);
    setCurrentIdx(prev => (prev - 1 + drugs.length) % drugs.length);
  };

  const currentDrug = drugs[currentIdx];

  return (
    <div className="flex flex-col h-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Pill className="text-blue-500" size={20} />
          Featured Molecule{currentDrug ? `: ${currentDrug.name}` : ''}
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-1 rounded font-medium">Interactive 3D</span>
        </div>
      </div>

      <div className="flex-1 bg-black/40 rounded-xl overflow-hidden border border-border relative min-h-[280px]">
        <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_50px_rgba(0,0,0,0.5)] z-10"></div>
        {loadingMol ? (
          <div className="absolute inset-0 flex items-center justify-center z-0">
            <Activity className="animate-spin text-primary" size={24} />
          </div>
        ) : !sdfData ? (
          <div className="absolute inset-0 flex items-center justify-center z-0 text-gray-400 text-sm italic">
            {drugs.length === 0 ? "No featured drugs available" : "Structure Unavailable"}
          </div>
        ) : (
          <MoleculeViewer sdfData={sdfData} />
        )}

        {/* Navigation arrows */}
        {drugs.length > 1 && (
          <>
            <button
              onClick={goPrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white/80 hover:text-white transition-all"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={goNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white/80 hover:text-white transition-all"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      {/* Dots indicator */}
      {drugs.length > 1 && (
        <div className="flex justify-center gap-2 mt-3">
          {drugs.map((_, i) => (
            <button
              key={i}
              onClick={() => { clearInterval(timerRef.current); setCurrentIdx(i); }}
              className={`w-2 h-2 rounded-full transition-all ${i === currentIdx ? 'bg-blue-500 w-6' : 'bg-muted-foreground/30 hover:bg-muted-foreground/50'}`}
            />
          ))}
        </div>
      )}

      {/* Drug info */}
      {currentDrug && (
        <div className="mt-3 flex items-center justify-between px-1">
          <span className="text-xs text-muted-foreground">{currentDrug.id}</span>
          <span className="text-xs text-muted-foreground">{currentIdx + 1} / {drugs.length}</span>
        </div>
      )}
    </div>
  );
};


// ── Main Dashboard ────────────────────────────────────────────
const Dashboard = () => {
  const [graphExpanded, setGraphExpanded] = useState(false);
  const [stats, setStats] = useState({
    total_drugs: 500,
    total_diseases: 195,
    total_proteins: 433,
    total_predictions: 0,
  });

  const [throughputData, setThroughputData] = useState([]);
  const [recentDiscoveries, setRecentDiscoveries] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [statsRes, discoveriesRes, throughputRes] = await Promise.allSettled([
          apiClient.get('/dashboard/stats'),
          apiClient.get('/dashboard/recent-discoveries'),
          apiClient.get('/dashboard/throughput')
        ]);
        
        if (statsRes.status === 'fulfilled' && statsRes.value.data) {
          setStats(statsRes.value.data);
        }
        if (discoveriesRes.status === 'fulfilled' && discoveriesRes.value.data?.discoveries) {
          setRecentDiscoveries(discoveriesRes.value.data.discoveries);
        }
        if (throughputRes.status === 'fulfilled' && throughputRes.value.data?.throughput) {
          setThroughputData(throughputRes.value.data.throughput);
        }
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      }
    };
    fetchDashboardData();
  }, []);

  return (
    <>
      {/* Fullscreen graph overlay */}
      {graphExpanded && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col">
          <div className="flex justify-between items-center p-4 border-b border-border">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Network className="text-emerald-500" size={20} />
              Knowledge Graph Explorer — Full View
            </h2>
            <button
              onClick={() => setGraphExpanded(false)}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
            >
              <X size={20} />
            </button>
          </div>
          <div className="flex-1">
            <KnowledgeGraph expanded={true} onToggleExpand={() => setGraphExpanded(false)} />
          </div>
        </div>
      )}

      <div className="space-y-8 animate-in fade-in duration-500 pb-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-primary to-purple-400 bg-clip-text text-transparent">
              NeoRepurpose Command Center
            </h1>
            <p className="text-muted-foreground mt-2 text-lg">Real-time insights into the PrimeKG knowledge graph and model predictions.</p>
          </div>
          <div className="flex items-center gap-3 bg-card border border-border p-2 rounded-lg">
            <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-500 rounded-md font-medium text-sm">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              GNN Engine Online
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard 
            title="Total Drugs" 
            value={stats.total_drugs.toLocaleString()} 
            icon={FlaskConical} 
            subtitle="DrugBank Library"
            badgeText="Curated Bioactives"
            badgeColor="bg-blue-500/15 text-blue-400 border-blue-500/30"
            iconColor="bg-blue-500/10 text-blue-400 border-blue-500/25"
            bgGlow="bg-blue-500"
          />
          <StatCard 
            title="Diseases" 
            value={stats.total_diseases.toLocaleString()} 
            icon={Activity} 
            subtitle="MONDO Phenotypes"
            badgeText="PrimeKG Synced"
            badgeColor="bg-red-500/15 text-red-400 border-red-500/30"
            iconColor="bg-red-500/10 text-red-400 border-red-500/25"
            bgGlow="bg-red-500"
          />
          <StatCard 
            title="Proteins/Genes" 
            value={stats.total_proteins.toLocaleString()} 
            icon={Dna} 
            subtitle="Target Receptors"
            badgeText="Interactome"
            badgeColor="bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
            iconColor="bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
            bgGlow="bg-emerald-500"
          />
          <StatCard 
            title="AI Predictions" 
            value={stats.total_predictions.toLocaleString()} 
            icon={Zap} 
            subtitle="GNN Link Analyses"
            badgeText="Live Synced"
            badgeColor="bg-purple-500/15 text-purple-400 border-purple-500/30"
            iconColor="bg-purple-500/10 text-purple-400 border-purple-500/25"
            bgGlow="bg-purple-500"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <div className="lg:col-span-2 p-6 bg-card border border-border rounded-xl shadow-sm flex flex-col">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <TrendingUp className="text-primary" size={20} />
              Prediction Throughput & Model Activity
            </h2>
            <div className="flex-1 min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={throughputData.length > 0 ? throughputData : mockPerformanceData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPreds" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                  <XAxis dataKey="name" stroke="#888" />
                  <YAxis stroke="#888" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e1e2d', borderColor: '#333', borderRadius: '8px' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="predictions" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorPreds)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Discoveries */}
          <div className="p-6 bg-card border border-border rounded-xl shadow-sm flex flex-col">
            <h2 className="text-xl font-semibold mb-6">Recent High-Confidence Discoveries</h2>
            <div className="space-y-4 flex-1">
              {(recentDiscoveries.length > 0 ? recentDiscoveries : [
                { drug: 'Drug_217', drug_id: 'DB00217', disease: 'Disease_180', disease_id: 'MONDO:0000180', score: 80.3 },
                { drug: 'Drug_253', drug_id: 'DB00253', disease: 'Disease_100', disease_id: 'MONDO:0000100', score: 80.2 },
                { drug: 'Drug_103', drug_id: 'DB00103', disease: 'Disease_189', disease_id: 'MONDO:0000189', score: 84.1 },
                { drug: 'Drug_271', drug_id: 'DB00271', disease: 'Disease_107', disease_id: 'MONDO:0000107', score: 82.5 },
              ]).map((item, i) => (
                <div 
                  key={i} 
                  onClick={() => {
                    if (item.disease_id) {
                      window.location.href = `/prediction/new`;
                    }
                  }}
                  className="p-4 rounded-lg bg-background border border-border hover:border-primary/50 transition-colors group cursor-pointer"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-semibold group-hover:text-primary transition-colors">{item.drug}</p>
                      <span className="text-[10px] text-muted-foreground font-mono">{item.drug_id}</span>
                    </div>
                    <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs font-bold rounded border border-green-500/30">
                      {item.score}%
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                    <Activity size={14} className="text-orange-400" /> {item.disease}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" style={{ minHeight: 420 }}>
          {/* Molecule Carousel */}
          <div className="p-6 bg-card border border-border rounded-xl shadow-sm flex flex-col">
            <MoleculeCarousel />
          </div>

          {/* Knowledge Graph */}
          <div className="p-6 bg-card border border-border rounded-xl shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <Network className="text-emerald-500" size={20} />
                Knowledge Graph Explorer
              </h2>
              <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded font-medium">Live Neo4j</span>
            </div>
            <div className="flex-1 bg-background rounded-xl overflow-hidden border border-border relative min-h-[300px]">
              <KnowledgeGraph expanded={false} onToggleExpand={() => setGraphExpanded(true)} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
