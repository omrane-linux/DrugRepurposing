import React, { useEffect, useState, useRef, useCallback, useMemo, Component } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, RefreshCw, X, Layers, ArrowRight, AlertTriangle, Filter } from 'lucide-react';
import ForceGraph2D from 'react-force-graph-2d';

// Error Boundary for the graph
export class GraphErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ExplainabilityGraph caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-[250px] flex flex-col items-center justify-center p-6 text-center text-muted-foreground bg-background/50 rounded-xl border border-border">
          <AlertTriangle className="text-yellow-500 mb-2" size={28} />
          <p className="font-semibold text-foreground text-sm">Graph Visualization Issue</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            {this.state.error?.message || "Error rendering graph elements."}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="mt-3 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold rounded-lg transition-colors"
          >
            Retry Render
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const NODE_COLORS = {
  drug: '#a855f7',      // Vibrant Purple
  disease: '#f97316',   // Vibrant Orange
  protein: '#06b6d4',   // Vibrant Cyan
  unknown: '#6ee7b7',   // Mint
};

const ExplainabilityGraphInner = ({ 
  explanation, 
  activePath = null, 
  onNodeClick = null,
  isExpanded = false,
  onToggleExpand = null,
}) => {
  const fgRef = useRef();
  const containerRef = useRef();
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [dimensions, setDimensions] = useState({ width: 400, height: 350 });
  const [hoveredNode, setHoveredNode] = useState(null);
  const [selectedGraphNode, setSelectedGraphNode] = useState(null);

  // Measure container dimensions
  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth || 400,
          height: containerRef.current.offsetHeight || 350,
        });
      }
    };
    measure();
    const timer = setTimeout(measure, 200);
    window.addEventListener('resize', measure);
    return () => { window.removeEventListener('resize', measure); clearTimeout(timer); };
  }, [isExpanded]);

  // Construct Graph Data from XAI Explanation
  useEffect(() => {
    if (!explanation) {
      setGraphData({ nodes: [], links: [] });
      return;
    }

    try {
      const nodesMap = new Map();
      const links = [];

      const subgraph = explanation.subgraph;
      const resolvedNodes = (subgraph && Array.isArray(subgraph.nodes)) ? subgraph.nodes : [];
      const edgeIndex = (subgraph && Array.isArray(subgraph.edge_index)) ? subgraph.edge_index : [[], []];

      // 1. Populate nodes from resolved metadata
      if (resolvedNodes.length > 0) {
        resolvedNodes.forEach((n) => {
          const idStr = String(n.relabeled_idx ?? n.id);
          const isDrug = n.type === 'drug' || n.id === explanation.drug_id;
          const isDisease = n.type === 'disease' || n.id === explanation.disease_id;
          const ntype = isDrug ? 'drug' : isDisease ? 'disease' : (n.type || 'protein');

          nodesMap.set(idStr, {
            id: idStr,
            realId: n.id,
            name: n.name || n.id,
            type: ntype,
            val: isDrug ? 9 : isDisease ? 8.5 : 4,
            isDrug,
            isDisease,
          });
        });
      } else if (subgraph && Array.isArray(subgraph.node_indices)) {
        subgraph.node_indices.forEach((origIdx, relabeledIdx) => {
          const idStr = String(relabeledIdx);
          const isDrug = relabeledIdx === 0;
          const isDisease = relabeledIdx === 1;
          const ntype = isDrug ? 'drug' : isDisease ? 'disease' : 'protein';
          const name = isDrug ? (explanation.drug_name || explanation.drug_id) :
                       isDisease ? (explanation.disease_name || explanation.disease_id) :
                       `Protein_${origIdx}`;

          nodesMap.set(idStr, {
            id: idStr,
            realId: name,
            name: name,
            type: ntype,
            val: isDrug ? 9 : isDisease ? 8.5 : 4,
            isDrug,
            isDisease,
          });
        });
      }

      // 2. Populate edges
      if (edgeIndex && edgeIndex.length === 2 && Array.isArray(edgeIndex[0]) && Array.isArray(edgeIndex[1])) {
        const sources = edgeIndex[0];
        const targets = edgeIndex[1];
        // Increased limit from 300 to 8000 so the graph doesn't render disconnected components
        const limit = Math.min(sources.length, 8000);

        for (let i = 0; i < limit; i++) {
          const s = String(sources[i]);
          const t = String(targets[i]);
          if (nodesMap.has(s) && nodesMap.has(t)) {
            const sNode = nodesMap.get(s);
            const tNode = nodesMap.get(t);
            
            let rel = 'CONNECTED';
            let rationale = 'Biological interaction in PrimeKG network';
            
            if (sNode.isDrug && tNode.type === 'protein') {
              rel = 'TARGETS';
              rationale = 'Drug-protein binding & enzymatic modulation';
            } else if (sNode.type === 'protein' && tNode.isDisease) {
              rel = 'ASSOCIATED_WITH';
              rationale = 'Genetic & phenotypic disease marker';
            } else if (sNode.type === 'protein' && tNode.type === 'protein') {
              rel = 'INTERACTS_WITH';
              rationale = 'Protein-protein physical or regulatory interaction';
            }

            links.push({
              source: s,
              target: t,
              relationship: rel,
              rationale: rationale,
            });
          }
        }
      }

      const newGraphData = {
        nodes: Array.from(nodesMap.values()),
        links: links,
      };

      setGraphData(newGraphData);

      // Zoom to fit
      if (fgRef.current && newGraphData.nodes.length > 0) {
        setTimeout(() => {
          try {
            fgRef.current?.zoomToFit(500, isExpanded ? 90 : 45);
          } catch (e) {}
        }, 700);
      }
    } catch (err) {
      console.error("Error constructing graph data:", err);
    }
  }, [explanation, isExpanded]);

  // Apply Strong De-clustering D3 Forces (Custom Charge & Link Distance)
  useEffect(() => {
    if (fgRef.current) {
      try {
        // Strong negative charge to spread nodes out widely
        fgRef.current.d3Force('charge')?.strength(isExpanded ? -450 : -280);
        // Link distance to give connected nodes generous breathing room
        fgRef.current.d3Force('link')?.distance(isExpanded ? 110 : 70);
        // Re-heat simulation to settle into declustered positions
        fgRef.current.d3ReheatSimulation();
      } catch (e) {
        console.error("D3 force tuning error:", e);
      }
    }
  }, [graphData, isExpanded]);

  // Compute active path highlighted node IDs and link pairs with memoization
  const pathActiveNodeIds = useMemo(() => {
    const nodeIds = new Set();
    if (activePath && Array.isArray(activePath.nodes) && graphData.nodes) {
      const activeRealIds = new Set(activePath.nodes.map(n => n.id));
      graphData.nodes.forEach(gn => {
        if (activeRealIds.has(gn.realId) || activeRealIds.has(gn.name)) {
          nodeIds.add(gn.id);
        }
      });
    }
    return nodeIds;
  }, [activePath, graphData.nodes]);

  const pathActiveEdgePairs = useMemo(() => {
    const edgePairs = new Set();
    if (activePath && Array.isArray(activePath.edges) && graphData.nodes) {
      activePath.edges.forEach(e => {
        const sId = e.source;
        const tId = e.target;
        graphData.nodes.forEach(sn => {
          if (sn.realId === sId || sn.name === sId) {
            graphData.nodes.forEach(tn => {
              if (tn.realId === tId || tn.name === tId) {
                edgePairs.add(`${sn.id}->${tn.id}`);
                edgePairs.add(`${tn.id}->${sn.id}`);
              }
            });
          }
        });
      });
    }
    return edgePairs;
  }, [activePath, graphData.nodes]);

  // Handle node click
  const handleInternalNodeClick = useCallback((node) => {
    setSelectedGraphNode(node);
    if (fgRef.current) {
      fgRef.current.centerAt(node.x, node.y, 500);
      fgRef.current.zoom(isExpanded ? 3.5 : 2.5, 500);
    }
    if (onNodeClick) {
      onNodeClick(node);
    }
  }, [isExpanded, onNodeClick]);

  // Custom Declustered Node Painter with Smart Label Visibility
  const paintNode = useCallback((node, ctx, globalScale) => {
    const isPathActive = pathActiveNodeIds.size > 0 && pathActiveNodeIds.has(node.id);
    const isHovered = hoveredNode && hoveredNode.id === node.id;
    const isSelected = selectedGraphNode && selectedGraphNode.id === node.id;
    const isDimmed = pathActiveNodeIds.size > 0 && !isPathActive;
    const isPriorityNode = node.isDrug || node.isDisease || isPathActive || isSelected || isHovered;
    
    const color = NODE_COLORS[node.type] || NODE_COLORS.unknown;
    const baseMult = isExpanded ? 4.2 : 3.0;
    const radius = Math.sqrt(node.val || 2) * (node.isDrug || node.isDisease ? baseMult : baseMult * 0.75);

    // Outer Halo / Glow for Priority & Active Path Nodes
    if (isPriorityNode && !isDimmed) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius + (isPathActive ? 6 : 4), 0, 2 * Math.PI);
      ctx.fillStyle = isPathActive ? 'rgba(34, 197, 94, 0.4)' : isHovered ? color + '44' : color + '22';
      ctx.fill();
    }

    // Node circle body
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = isDimmed ? color + '15' : color;
    ctx.fill();
    ctx.strokeStyle = isPathActive ? '#22c55e' : (isSelected ? '#ffffff' : (node.isDrug || node.isDisease ? '#ffffff' : '#ffffff44'));
    ctx.lineWidth = isPathActive ? 2.5 : (isSelected ? 2 : (node.isDrug || node.isDisease ? 1.5 : 0.6));
    ctx.stroke();

    // SMART DECLUTTERED LABELS:
    // Only show text labels for Priority Nodes (Drug, Disease, Active Path, Hovered)
    // or when the user zooms in significantly (globalScale > 2.0)
    const showLabel = isPriorityNode || (isExpanded ? globalScale > 1.6 : globalScale > 2.0);

    if (showLabel) {
      const fontSize = isExpanded 
        ? Math.max(10, Math.min(14, 12 / globalScale))
        : Math.max(9, Math.min(12, 10 / globalScale));
      
      ctx.font = `${isPriorityNode ? 'bold ' : ''}${fontSize}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      const labelText = node.name || node.realId || node.id;

      // Draw subtle dark pill backdrop behind priority labels for ultra-clear readability
      if (isPriorityNode) {
        const textWidth = ctx.measureText(labelText).width;
        ctx.fillStyle = 'rgba(10, 10, 18, 0.88)';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(node.x - textWidth / 2 - 4, node.y + radius + 2, textWidth + 8, fontSize + 4, 3);
        } else {
          ctx.rect(node.x - textWidth / 2 - 4, node.y + radius + 2, textWidth + 8, fontSize + 4);
        }
        ctx.fill();
        ctx.strokeStyle = isPathActive ? 'rgba(34, 197, 94, 0.6)' : isSelected ? '#ffffff66' : color + '55';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      ctx.fillStyle = isDimmed ? '#475569' : (isPathActive ? '#4ade80' : isPriorityNode ? '#ffffff' : '#cbd5e1');
      ctx.fillText(labelText, node.x, node.y + radius + 4);
    }
  }, [pathActiveNodeIds, hoveredNode, selectedGraphNode, isExpanded]);

  if (!explanation || graphData.nodes.length === 0) {
    return (
      <div style={{ width: '100%', height: '100%', minHeight: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
        <p className="text-xs">Generating Explainable AI graph...</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: '250px', position: 'relative' }}>
      <ForceGraph2D
        ref={fgRef}
        graphData={graphData}
        width={dimensions.width}
        height={dimensions.height}
        nodeCanvasObject={paintNode}
        nodePointerAreaPaint={(node, color, ctx) => {
          const radius = Math.sqrt(node.val || 2) * (isExpanded ? 4.5 : 3.5) + 6;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
          ctx.fillStyle = color;
          ctx.fill();
        }}
        nodeLabel={node => `${node.name} (${node.type.toUpperCase()})\nID: ${node.realId || node.id}`}
        onNodeClick={handleInternalNodeClick}
        onNodeHover={setHoveredNode}
        linkColor={link => {
          const s = typeof link.source === 'object' ? link.source.id : link.source;
          const t = typeof link.target === 'object' ? link.target.id : link.target;
          const isPathEdge = pathActiveEdgePairs.has(`${s}->${t}`);
          
          if (pathActiveNodeIds.size > 0) {
            return isPathEdge ? '#22c55e' : 'rgba(148, 163, 184, 0.03)';
          }
          if (link.relationship === 'TARGETS') return 'rgba(59, 130, 246, 0.55)';
          if (link.relationship === 'ASSOCIATED_WITH') return 'rgba(234, 179, 8, 0.55)';
          return 'rgba(148, 163, 184, 0.18)';
        }}
        linkWidth={link => {
          const s = typeof link.source === 'object' ? link.source.id : link.source;
          const t = typeof link.target === 'object' ? link.target.id : link.target;
          return pathActiveEdgePairs.has(`${s}->${t}`) ? 3.5 : (isExpanded ? 1.2 : 0.8);
        }}
        linkDirectionalArrowLength={isExpanded ? 4 : 3}
        linkDirectionalArrowRelPos={1}
        linkDirectionalParticles={link => {
          const s = typeof link.source === 'object' ? link.source.id : link.source;
          const t = typeof link.target === 'object' ? link.target.id : link.target;
          return pathActiveEdgePairs.has(`${s}->${t}`) ? 4 : 1;
        }}
        linkDirectionalParticleSpeed={0.007}
        linkDirectionalParticleWidth={isExpanded ? 2.2 : 1.8}
        linkLabel={link => `${link.relationship}: ${link.rationale}`}
        d3VelocityDecay={0.3}
        d3AlphaDecay={0.015}
        backgroundColor="transparent"
        cooldownTicks={160}
      />

      {/* Floating Viewport Controls */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 bg-card/85 backdrop-blur-md border border-border/80 p-1 rounded-lg shadow-lg z-10">
        <button
          onClick={() => fgRef.current?.zoom(fgRef.current.zoom() * 1.35, 350)}
          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
          title="Zoom In"
        >
          <ZoomIn size={15} />
        </button>
        <button
          onClick={() => fgRef.current?.zoom(fgRef.current.zoom() / 1.35, 350)}
          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
          title="Zoom Out"
        >
          <ZoomOut size={15} />
        </button>
        <button
          onClick={() => {
            if (fgRef.current) {
              fgRef.current.zoomToFit(400, isExpanded ? 90 : 45);
              fgRef.current.d3ReheatSimulation();
            }
          }}
          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
          title="Reset / De-cluster Layout"
        >
          <RefreshCw size={15} />
        </button>
        {onToggleExpand && (
          <button
            onClick={onToggleExpand}
            className="p-1.5 hover:bg-primary/20 text-primary rounded transition-colors"
            title={isExpanded ? "Collapse View" : "Expand to Fullscreen"}
          >
            {isExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        )}
      </div>

      {/* Selected Node Popup in Graph */}
      {selectedGraphNode && (
        <div className="absolute top-3 right-3 bg-card/90 backdrop-blur-md border border-border p-3 rounded-xl shadow-xl z-10 max-w-[220px] text-xs space-y-1.5 animate-in fade-in zoom-in-95">
          <div className="flex justify-between items-center">
            <span 
              className="font-bold uppercase tracking-wider text-[10px] px-1.5 py-0.5 rounded"
              style={{ 
                backgroundColor: `${NODE_COLORS[selectedGraphNode.type]}25`, 
                color: NODE_COLORS[selectedGraphNode.type] 
              }}
            >
              {selectedGraphNode.type}
            </span>
            <button 
              onClick={() => setSelectedGraphNode(null)}
              className="text-muted-foreground hover:text-foreground p-0.5 rounded"
            >
              <X size={13} />
            </button>
          </div>
          <p className="font-bold text-foreground text-sm leading-tight">{selectedGraphNode.name}</p>
          <p className="text-[11px] text-muted-foreground font-mono">{selectedGraphNode.realId}</p>
        </div>
      )}

      {/* Legend Bar */}
      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground bg-card/85 backdrop-blur-md px-3 py-1.5 border border-border/80 rounded-lg shadow-md z-10">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_6px_rgba(168,85,247,0.6)]"></span>
          <span className="font-medium text-foreground">Drug</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shadow-[0_0_6px_rgba(249,115,22,0.6)]"></span>
          <span className="font-medium text-foreground">Target Disease</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 shadow-[0_0_6px_rgba(6,182,212,0.6)]"></span>
          <span className="font-medium text-foreground">Protein Target</span>
        </div>
        {activePath && (
          <div className="flex items-center gap-1 text-emerald-400 font-semibold border-l border-border pl-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Path: {activePath.path_type || "Active"}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const ExplainabilityGraph = (props) => (
  <GraphErrorBoundary>
    <ExplainabilityGraphInner {...props} />
  </GraphErrorBoundary>
);

export default ExplainabilityGraph;
