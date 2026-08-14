import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  History as HistoryIcon, Search, Trash2, ArrowRight, Activity, 
  ExternalLink, Network, Dna, BookOpen, Layers, Sparkles, Filter, 
  CheckCircle2, AlertCircle, RefreshCw, X, ShieldCheck
} from 'lucide-react';
import { getPredictionHistory, deletePredictionHistory } from '../api/prediction';
import { getExplainabilityGraph } from '../api/explain';
import { getDrugStructure } from '../api/molecule';
import ExplainabilityGraph from '../components/ExplainabilityGraph';
import MoleculeViewer from '../components/MoleculeViewer';
import { cn } from '../components/layout/Sidebar';

const History = () => {
  const navigate = useNavigate();
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterScore, setFilterScore] = useState('all'); // 'all' | 'high' | 'medium'
  
  // Inspection Modal state
  const [selectedItem, setSelectedItem] = useState(null);
  const [inspectionData, setInspectionData] = useState(null);
  const [inspectionMolecule, setInspectionMolecule] = useState(null);
  const [loadingInspection, setLoadingInspection] = useState(false);
  const [isDeleting, setIsDeleting] = useState(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await getPredictionHistory(100, 0);
      setHistoryList(data.history || []);
    } catch (err) {
      console.error("Failed to fetch prediction history:", err);
      setHistoryList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleInspect = async (item) => {
    setSelectedItem(item);
    setInspectionData(null);
    setInspectionMolecule(null);
    setLoadingInspection(true);

    // 1. Fetch full XAI rationale
    try {
      const xai = await getExplainabilityGraph(item.id);
      setInspectionData(xai);
    } catch (err) {
      console.error("Error loading XAI explanation for history item:", err);
    }

    // 2. Fetch 3D molecule
    try {
      const mol = await getDrugStructure(item.drug_id);
      setInspectionMolecule(mol.sdf_data);
    } catch (err) {
      console.error("Error loading molecule for history item:", err);
    }

    setLoadingInspection(false);
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this prediction run?")) return;
    
    setIsDeleting(id);
    try {
      await deletePredictionHistory(id);
      setHistoryList(prev => prev.filter(item => item.id !== id));
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
    } catch (err) {
      console.error("Error deleting prediction:", err);
    } finally {
      setIsDeleting(null);
    }
  };

  const filteredHistory = historyList.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchesQuery = 
      (item.drug_name && item.drug_name.toLowerCase().includes(q)) ||
      (item.drug_id && item.drug_id.toLowerCase().includes(q)) ||
      (item.disease_name && item.disease_name.toLowerCase().includes(q)) ||
      (item.disease_id && item.disease_id.toLowerCase().includes(q));

    const score = parseFloat(item.score) || 0;
    if (filterScore === 'high') return matchesQuery && score >= 0.80;
    if (filterScore === 'medium') return matchesQuery && score < 0.80 && score >= 0.50;
    return matchesQuery;
  });

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent flex items-center gap-2.5">
            <HistoryIcon className="text-primary" size={26} />
            Prediction & Analysis History
          </h1>
          <p className="text-muted-foreground text-xs md:text-sm mt-0.5">
            Review past GNN link prediction runs, inspect multi-hop reasoning graphs, and track biological target discoveries.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchHistory}
            className="p-2 bg-card border border-border hover:bg-muted text-muted-foreground hover:text-foreground rounded-xl transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Refresh History"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => navigate('/prediction/new')}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-primary/90 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles size={15} />
            <span>New Prediction</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 bg-card border border-border rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[260px] max-w-md">
          <Search className="absolute left-3 top-2.5 text-muted-foreground" size={15} />
          <input
            type="text"
            placeholder="Search by drug name, disease, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 bg-background border border-border rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 text-foreground"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Confidence Filters */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-muted-foreground mr-1 text-[11px]">Score Filter:</span>
          <button
            onClick={() => setFilterScore('all')}
            className={cn(
              "px-2.5 py-1 rounded-lg font-semibold transition-colors",
              filterScore === 'all' ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground border border-border"
            )}
          >
            All ({historyList.length})
          </button>
          <button
            onClick={() => setFilterScore('high')}
            className={cn(
              "px-2.5 py-1 rounded-lg font-semibold transition-colors",
              filterScore === 'high' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "bg-background text-muted-foreground hover:text-foreground border border-border"
            )}
          >
            High (&gt;80%)
          </button>
          <button
            onClick={() => setFilterScore('medium')}
            className={cn(
              "px-2.5 py-1 rounded-lg font-semibold transition-colors",
              filterScore === 'medium' ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/40" : "bg-background text-muted-foreground hover:text-foreground border border-border"
            )}
          >
            Moderate (&lt;80%)
          </button>
        </div>
      </div>

      {/* History Grid / List */}
      {loading ? (
        <div className="p-16 bg-card border border-border rounded-xl flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
          <Activity className="animate-spin text-primary" size={32} />
          <p className="text-sm font-semibold text-foreground">Loading Analysis History...</p>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="p-16 bg-card border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
          <HistoryIcon size={44} className="opacity-20 text-primary mb-1" />
          <p className="text-sm font-semibold text-foreground">No Analysis Runs Found</p>
          <p className="text-xs max-w-sm">
            {searchQuery 
              ? `No prediction runs match "${searchQuery}". Try clearing your search filter.`
              : "You haven't run any predictions yet. Head over to New Prediction to discover candidate repurposing links!"}
          </p>
          <button
            onClick={() => navigate('/prediction/new')}
            className="mt-3 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:bg-primary/90 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles size={14} />
            Start AI Prediction
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredHistory.map((item) => {
            const scoreNum = parseFloat(item.score) || 0;
            const dateStr = item.created_at ? new Date(item.created_at).toLocaleString([], { 
              month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' 
            }) : 'Recent Run';

            return (
              <div
                key={item.id}
                onClick={() => handleInspect(item)}
                className="p-5 bg-card border border-border hover:border-primary/50 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer space-y-4 group flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Top metadata */}
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[11px] text-muted-foreground font-medium">{dateStr}</span>
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-bold border",
                      scoreNum > 0.80 
                        ? "bg-green-500/15 text-green-400 border-green-500/30" 
                        : "bg-yellow-500/15 text-yellow-400 border-yellow-500/30"
                    )}>
                      {(scoreNum * 100).toFixed(1)}% Affinity
                    </span>
                  </div>

                  {/* Drug -> Disease Flow */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                      <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
                        {item.drug_name}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">({item.drug_id})</span>
                    </div>

                    <div className="flex items-center gap-2 pl-1 text-[10px] text-muted-foreground">
                      <ArrowRight size={12} className="text-primary ml-1" />
                      <span className="uppercase font-semibold tracking-wider text-[9px] px-1 bg-muted rounded">
                        Predicted Repurpose Link
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                      <span className="text-xs font-bold text-foreground truncate">
                        {item.disease_name}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">({item.disease_id})</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                  <span className="text-[11px] text-primary group-hover:underline font-semibold flex items-center gap-1">
                    <Network size={13} />
                    Inspect XAI Subgraph
                  </span>
                  
                  <button
                    onClick={(e) => handleDelete(e, item.id)}
                    className="p-1 text-muted-foreground hover:text-red-400 transition-colors rounded hover:bg-red-500/10"
                    title="Delete record"
                    disabled={isDeleting === item.id}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Deep Inspection Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col animate-in fade-in zoom-in-95 duration-200">
          
          {/* Modal Header */}
          <div className="flex flex-wrap justify-between items-center px-6 py-4 border-b border-border bg-card/70 gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                <Network size={22} />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  Analysis Details: <span className="text-purple-400">{selectedItem.drug_name}</span> → <span className="text-orange-400">{selectedItem.disease_name}</span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  Prediction ID: #{selectedItem.id} • Affinity: <span className="font-semibold text-emerald-400">{((parseFloat(selectedItem.score) || 0) * 100).toFixed(1)}%</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  navigate('/prediction/new', { state: { preselectedTarget: selectedItem.disease_id } });
                }}
                className="px-3.5 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl transition-colors flex items-center gap-1.5 text-xs font-semibold"
              >
                <ExternalLink size={14} />
                <span>Open in Workbench</span>
              </button>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-2 rounded-xl border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {loadingInspection ? (
              <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted-foreground text-center">
                <Activity className="animate-spin text-primary" size={32} />
                <p className="text-xs font-semibold text-foreground">Retrieving XAI Graph & 3D Conformer...</p>
              </div>
            ) : (
              <div className="max-w-6xl mx-auto space-y-6">
                
                {/* Visuals Row: Graph & 3D Molecule */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Explanatory Subgraph */}
                  <div className="border border-border rounded-xl bg-card flex flex-col overflow-hidden shadow-sm h-[380px]">
                    <div className="px-4 py-2.5 border-b border-border bg-muted/40 font-semibold text-xs flex justify-between items-center">
                      <span className="flex items-center gap-1.5 text-foreground">
                        <Network size={14} className="text-emerald-400" />
                        Explanatory Biological Subgraph
                      </span>
                    </div>
                    <div className="flex-1 relative w-full h-full bg-black/40 overflow-hidden">
                      {inspectionData ? (
                        <ExplainabilityGraph 
                          explanation={inspectionData}
                          activePath={inspectionData.paths?.[0]}
                          isExpanded={false}
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                          No subgraph data recorded for this run.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3D Molecule */}
                  <div className="border border-border rounded-xl bg-card flex flex-col overflow-hidden shadow-sm h-[380px]">
                    <div className="px-4 py-2.5 border-b border-border bg-muted/40 font-semibold text-xs flex justify-between items-center">
                      <span className="flex items-center gap-1.5 text-foreground">
                        <Dna size={14} className="text-cyan-400" />
                        3D Molecular Structure
                      </span>
                      <span className="text-[11px] text-muted-foreground font-mono">{selectedItem.drug_id}</span>
                    </div>
                    <div className="flex-1 relative w-full h-full bg-black/40 overflow-hidden">
                      {inspectionMolecule ? (
                        <MoleculeViewer sdfData={inspectionMolecule} />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                          Computing 3D Conformer...
                        </div>
                      )}
                    </div>
                  </div>

                </div>

                {/* Mechanism of Action Narrative */}
                {inspectionData && inspectionData.moa_narrative && (
                  <div className="p-5 bg-card border border-border rounded-xl space-y-2 shadow-sm border-l-4 border-l-primary">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                      <BookOpen size={15} />
                      Biomedical Mechanism of Action (AI Rationale)
                    </h3>
                    <p className="text-xs text-foreground/90 leading-relaxed">
                      {inspectionData.moa_narrative}
                    </p>
                  </div>
                )}

                {/* Reasoning Pathways */}
                {inspectionData && inspectionData.paths && inspectionData.paths.length > 0 && (
                  <div className="p-5 bg-card border border-border rounded-xl space-y-3 shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                      <Layers size={15} className="text-purple-400" />
                      Multi-Hop Reasoning Pathways ({inspectionData.paths.length})
                    </h3>

                    <div className="grid grid-cols-1 gap-3">
                      {inspectionData.paths.map((p, idx) => (
                        <div key={idx} className="p-3.5 bg-background border border-border rounded-xl space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-foreground">{p.path_type || "Biological Pathway"}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              {((p.confidence || 0.85) * 100).toFixed(0)}% Confidence
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{p.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
};

export default History;
