import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Network, Search, Filter, RefreshCw, ZoomIn, ZoomOut, Maximize2, 
  Layers, Pill, Activity, Dna, ArrowUpRight, Zap, Info, ChevronRight, X 
} from 'lucide-react';
import ForceGraph2D from 'react-force-graph-2d';
import apiClient from '../api/client';

const NODE_COLORS = {
  drug: '#a855f7',      // Vibrant Purple
  disease: '#f97316',   // Vibrant Orange
  protein: '#06b6d4',   // Vibrant Cyan
  unknown: '#94a3b8',   // Slate
};

const REL_COLORS = {
  TREATS: '#22c55e',          // Green
  TARGETS: '#3b82f6',         // Blue
  ASSOCIATED_WITH: '#eab308', // Amber
  DEFAULT: 'rgba(148, 163, 184, 0.35)',
};

const DigitalTwin = () => {
  const navigate = useNavigate();
  const fgRef = useRef();
  const containerRef = useRef();

  // State
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [stats, setStats] = useState({ total_nodes: 0, total_edges: 0, drugs: 0, diseases: 0, proteins: 0 });
  const [loading, setLoading] = useState(true);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  
  // Filters & Controls
  const [entityFilter, setEntityFilter] = useState('all');
  const [relFilter, setRelFilter] = useState('all');
  const [nodeLimit, setNodeLimit] = useState(150);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState(null);
  const [nodeNeighbors, setNodeNeighbors] = useState(null);
  const [loadingNeighbors, setLoadingNeighbors] = useState(false);
  const [highlightNodes, setHighlightNodes] = useState(new Set());
  const [highlightLinks, setHighlightLinks] = useState(new Set());
  const [hoverNode, setHoverNode] = useState(null);

  // Measure container
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Fetch Graph Data
  const fetchGraph = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/dashboard/digital-twin-graph', {
        params: {
          limit: nodeLimit,
          entity_type: entityFilter,
          relationship_type: relFilter,
          search_query: searchQuery.trim() || undefined,
        },
      });
      const data = res.data;
      setGraphData({
        nodes: data.nodes || [],
        links: data.links || [],
      });
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to fetch Digital Twin graph:', err);
    } finally {
      setLoading(false);
    }
  }, [nodeLimit, entityFilter, relFilter, searchQuery]);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  // Zoom to fit on initial load
  useEffect(() => {
    if (fgRef.current && graphData.nodes.length > 0) {
      const timer = setTimeout(() => {
        try {
          fgRef.current.zoomToFit(400, 50);
        } catch (e) {}
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [graphData]);

  // Fetch neighbor details when node is selected
  useEffect(() => {
    if (!selectedNode) {
      setNodeNeighbors(null);
      setHighlightNodes(new Set());
      setHighlightLinks(new Set());
      return;
    }

    const fetchNeighbors = async () => {
      setLoadingNeighbors(true);
      try {
        const res = await apiClient.get(`/dashboard/node-neighbors/${selectedNode.id}`);
        setNodeNeighbors(res.data);
        
        // Highlight active connections in graph
        const neighborIds = new Set((res.data.connections || []).map(c => c.neighbor_id));
        neighborIds.add(selectedNode.id);
        setHighlightNodes(neighborIds);

        const activeLinks = new Set();
        graphData.links.forEach(link => {
          const s = typeof link.source === 'object' ? link.source.id : link.source;
          const t = typeof link.target === 'object' ? link.target.id : link.target;
          if (s === selectedNode.id || t === selectedNode.id) {
            activeLinks.add(link);
          }
        });
        setHighlightLinks(activeLinks);
      } catch (err) {
        console.error('Failed to fetch node neighbors:', err);
      } finally {
        setLoadingNeighbors(false);
      }
    };

    fetchNeighbors();
  }, [selectedNode, graphData.links]);

  // Node click handler
  const handleNodeClick = useCallback((node) => {
    setSelectedNode(node);
    if (fgRef.current) {
      fgRef.current.centerAt(node.x, node.y, 600);
      fgRef.current.zoom(2.5, 600);
    }
  }, []);

  // Custom node painter
  const paintNode = useCallback((node, ctx, globalScale) => {
    const isSelected = selectedNode && selectedNode.id === node.id;
    const isHovered = hoverNode && hoverNode.id === node.id;
    const isHighlighted = highlightNodes.size === 0 || highlightNodes.has(node.id);
    const color = NODE_COLORS[node.type] || NODE_COLORS.unknown;
    
    const baseRadius = node.type === 'drug' ? 5 : node.type === 'disease' ? 4.5 : 3.5;
    const degreeBonus = Math.min((node.degree || 1) * 0.5, 4);
    const radius = baseRadius + degreeBonus;

    // Outer glow for highlighted/selected
    if (isSelected || isHovered) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius + 5, 0, 2 * Math.PI);
      ctx.fillStyle = color + '44';
      ctx.fill();
    }

    // Node body
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = isHighlighted ? color : color + '33';
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#ffffff' : '#ffffff44';
    ctx.lineWidth = isSelected ? 2 : 0.8;
    ctx.stroke();

    // Node Label
    const showLabel = globalScale > 1.2 || isSelected || isHovered;
    if (showLabel) {
      const fontSize = Math.max(9, Math.min(13, 12 / globalScale));
      ctx.font = `${isSelected ? 'bold ' : ''}${fontSize}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isHighlighted ? '#f8fafc' : '#64748b';
      ctx.fillText(node.name || node.id, node.x, node.y + radius + 3);
    }
  }, [selectedNode, hoverNode, highlightNodes]);

  // Action: Launch AI Prediction from selected target
  const handleLaunchAnalysis = (diseaseId) => {
    navigate('/prediction/new', { state: { preselectedTarget: diseaseId } });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-8">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent flex items-center gap-3">
            <Network className="text-primary" size={32} />
            Digital Twin (Global Knowledge Graph)
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Live interactive biological graph of PrimeKG entities and biomedical relationships in Neo4j.
          </p>
        </div>

        {/* Quick Stats Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-card border border-border rounded-lg shadow-sm">
            <span className="w-2 h-2 rounded-full bg-purple-500"></span>
            <span className="text-muted-foreground">Drugs:</span>
            <span className="font-bold text-foreground">{stats.drugs}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-card border border-border rounded-lg shadow-sm">
            <span className="w-2 h-2 rounded-full bg-orange-500"></span>
            <span className="text-muted-foreground">Diseases:</span>
            <span className="font-bold text-foreground">{stats.diseases}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-card border border-border rounded-lg shadow-sm">
            <span className="w-2 h-2 rounded-full bg-cyan-500"></span>
            <span className="text-muted-foreground">Proteins:</span>
            <span className="font-bold text-foreground">{stats.proteins}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-card border border-border rounded-lg shadow-sm">
            <Zap size={13} className="text-emerald-400" />
            <span className="text-muted-foreground">Edges:</span>
            <span className="font-bold text-foreground">{stats.total_edges}</span>
          </div>
        </div>
      </div>

      {/* Filter & Toolbar */}
      <div className="p-4 bg-card border border-border rounded-xl shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 text-muted-foreground" size={16} />
            <input
              type="text"
              placeholder="Search drug, disease, or protein in graph..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Entity Type Filter */}
          <div className="flex items-center gap-1 bg-background border border-border p-1 rounded-lg text-xs">
            {['all', 'drug', 'disease', 'protein'].map((t) => (
              <button
                key={t}
                onClick={() => setEntityFilter(t)}
                className={`px-3 py-1.5 rounded-md font-medium capitalize transition-all ${
                  entityFilter === t 
                    ? 'bg-primary text-primary-foreground shadow-sm' 
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t === 'all' ? 'All Types' : t}
              </button>
            ))}
          </div>

          {/* Relationship Filter */}
          <div className="flex items-center gap-2 text-xs">
            <Filter size={14} className="text-muted-foreground" />
            <select
              value={relFilter}
              onChange={(e) => setRelFilter(e.target.value)}
              className="px-3 py-1.5 bg-background border border-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary font-medium"
            >
              <option value="all">All Relationships</option>
              <option value="TREATS">TREATS (Drug → Disease)</option>
              <option value="TARGETS">TARGETS (Drug → Protein)</option>
              <option value="ASSOCIATED_WITH">ASSOCIATED_WITH</option>
            </select>
          </div>

          {/* Density / Limit Slider */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Nodes:</span>
            <input
              type="range"
              min="50"
              max="350"
              step="25"
              value={nodeLimit}
              onChange={(e) => setNodeLimit(Number(e.target.value))}
              className="w-24 accent-primary cursor-pointer"
            />
            <span className="font-semibold text-foreground w-8">{nodeLimit}</span>
          </div>

          {/* Refresh Button */}
          <button
            onClick={fetchGraph}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Main Interactive Canvas Area */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Force Graph Viewport */}
        <div 
          ref={containerRef}
          className="lg:col-span-3 h-[650px] bg-black/40 border border-border rounded-xl overflow-hidden relative shadow-inner flex flex-col justify-center items-center"
        >
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <RefreshCw className="animate-spin text-primary" size={32} />
              <p className="text-sm font-medium">Syncing Digital Twin from Neo4j cluster...</p>
            </div>
          ) : graphData.nodes.length === 0 ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground p-8 text-center">
              <Info size={36} className="opacity-40" />
              <p className="text-lg font-semibold">No Nodes Found</p>
              <p className="text-sm max-w-sm">No entities matched your filter criteria. Try expanding the node limit or resetting filters.</p>
              <button 
                onClick={() => { setEntityFilter('all'); setRelFilter('all'); setSearchQuery(''); }}
                className="mt-3 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <ForceGraph2D
              ref={fgRef}
              graphData={graphData}
              width={dimensions.width}
              height={dimensions.height}
              nodeCanvasObject={paintNode}
              nodePointerAreaPaint={(node, color, ctx) => {
                const radius = (node.type === 'drug' ? 6 : 5) + 4;
                ctx.beginPath();
                ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
                ctx.fillStyle = color;
                ctx.fill();
              }}
              nodeLabel={node => `${node.name || node.id} (${node.type})`}
              onNodeClick={handleNodeClick}
              onNodeHover={setHoverNode}
              linkColor={link => {
                if (highlightLinks.size > 0) {
                  return highlightLinks.has(link) ? (REL_COLORS[link.relationship] || '#ffffff') : 'rgba(148, 163, 184, 0.08)';
                }
                return REL_COLORS[link.relationship] || REL_COLORS.DEFAULT;
              }}
              linkWidth={link => (highlightLinks.has(link) ? 2.5 : 1)}
              linkDirectionalArrowLength={3.5}
              linkDirectionalArrowRelPos={1}
              linkDirectionalParticles={link => (highlightLinks.has(link) ? 3 : 1)}
              linkDirectionalParticleSpeed={0.006}
              linkDirectionalParticleWidth={2}
              d3VelocityDecay={0.25}
              d3AlphaDecay={0.02}
              backgroundColor="transparent"
              cooldownTicks={120}
            />
          )}

          {/* Canvas Floating Controls */}
          <div className="absolute top-4 left-4 flex flex-col gap-2 bg-card/80 backdrop-blur-md border border-border/80 p-1.5 rounded-lg shadow-lg z-10">
            <button
              onClick={() => fgRef.current?.zoom(fgRef.current.zoom() * 1.3, 400)}
              className="p-2 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Zoom In"
            >
              <ZoomIn size={16} />
            </button>
            <button
              onClick={() => fgRef.current?.zoom(fgRef.current.zoom() / 1.3, 400)}
              className="p-2 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Zoom Out"
            >
              <ZoomOut size={16} />
            </button>
            <button
              onClick={() => fgRef.current?.zoomToFit(400, 50)}
              className="p-2 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Fit to Screen"
            >
              <Maximize2 size={16} />
            </button>
          </div>

          {/* Interactive Legend Bar */}
          <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-4 px-4 py-2 bg-card/85 backdrop-blur-md border border-border/80 rounded-xl shadow-lg text-xs z-10">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)]"></span>
              <span className="font-medium text-foreground">Drug</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]"></span>
              <span className="font-medium text-foreground">Disease</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.5)]"></span>
              <span className="font-medium text-foreground">Protein</span>
            </div>
            <div className="h-3 w-px bg-border"></div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <span className="w-2 h-0.5 bg-green-500"></span>
              <span>TREATS</span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <span className="w-2 h-0.5 bg-blue-500"></span>
              <span>TARGETS</span>
            </div>
          </div>
        </div>

        {/* Digital Twin Entity Inspector Panel */}
        <div className="lg:col-span-1 h-[650px] bg-card border border-border rounded-xl p-5 flex flex-col shadow-sm">
          <div className="flex justify-between items-center pb-3 border-b border-border">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Layers className="text-primary" size={18} />
              Entity Inspector
            </h3>
            {selectedNode && (
              <button 
                onClick={() => setSelectedNode(null)}
                className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {!selectedNode ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-3">
              <div className="p-4 rounded-full bg-primary/5 text-primary/40">
                <Network size={36} />
              </div>
              <p className="font-medium text-foreground text-sm">No Entity Selected</p>
              <p className="text-xs leading-relaxed">
                Click on any node in the global graph to inspect its connectivity, biological targets, and repurposing actions.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between overflow-hidden pt-4 space-y-4">
              <div className="space-y-4 overflow-y-auto pr-1">
                {/* Node Identity Card */}
                <div className="p-4 rounded-lg bg-background border border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span 
                      className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider"
                      style={{ 
                        backgroundColor: `${NODE_COLORS[selectedNode.type]}20`, 
                        color: NODE_COLORS[selectedNode.type] 
                      }}
                    >
                      {selectedNode.type}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono">{selectedNode.id}</span>
                  </div>
                  <h4 className="text-lg font-bold text-foreground leading-snug">{selectedNode.name}</h4>
                </div>

                {/* Neighbor Connections List */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span className="font-medium">Direct Connections ({nodeNeighbors?.total_connections || 0})</span>
                    {loadingNeighbors && <RefreshCw size={12} className="animate-spin text-primary" />}
                  </div>

                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {nodeNeighbors?.connections && nodeNeighbors.connections.length > 0 ? (
                      nodeNeighbors.connections.map((conn, idx) => (
                        <div 
                          key={idx}
                          className="p-2.5 rounded-lg bg-background/60 border border-border/70 hover:border-primary/50 text-xs flex items-center justify-between transition-colors group cursor-pointer"
                          onClick={() => {
                            const targetNode = graphData.nodes.find(n => n.id === conn.neighbor_id);
                            if (targetNode) {
                              handleNodeClick(targetNode);
                            }
                          }}
                        >
                          <div className="space-y-0.5 max-w-[170px] truncate">
                            <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                              {conn.neighbor_name}
                            </p>
                            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <span className="font-bold" style={{ color: REL_COLORS[conn.relationship] || '#fff' }}>
                                {conn.relationship}
                              </span>
                              <span>•</span>
                              <span className="capitalize">{conn.neighbor_type}</span>
                            </p>
                          </div>
                          <ChevronRight size={14} className="text-muted-foreground group-hover:text-primary transition-colors" />
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground italic py-2">No direct 1-hop links in current viewport.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-3 border-t border-border">
                {selectedNode.type === 'disease' ? (
                  <button
                    onClick={() => handleLaunchAnalysis(selectedNode.id)}
                    className="w-full py-2.5 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    <Zap size={14} />
                    Run AI Repurposing Analysis
                    <ArrowUpRight size={14} />
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (fgRef.current) {
                        fgRef.current.centerAt(selectedNode.x, selectedNode.y, 500);
                        fgRef.current.zoom(3, 500);
                      }
                    }}
                    className="w-full py-2 px-3 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ZoomIn size={14} />
                    Focus Node in Viewport
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DigitalTwin;
