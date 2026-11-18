import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppStore } from '../store';
import { searchEntities } from '../api/search';
import { startPrediction, startSpecificPrediction, getTaskStatus } from '../api/prediction';
import { getExplainabilityGraph } from '../api/explain';
import { getDrugStructure } from '../api/molecule';
import { 
  Search, Activity, ChevronRight, CheckCircle2, AlertCircle, 
  Dna, Network, ArrowRight, Zap, BookOpen, Layers, ShieldCheck, Sparkles,
  Maximize2, X, RefreshCw, BarChart2, Eye
} from 'lucide-react';
import { cn } from '../components/layout/Sidebar';
import MoleculeViewer from '../components/MoleculeViewer';
import ExplainabilityGraph from '../components/ExplainabilityGraph';

const PredictionNew = () => {
  const location = useLocation();
  const { 
    searchQuery, setSearchQuery, 
    searchResults, setSearchResults,
    currentPrediction, setCurrentPrediction,
    predictionStatus, setPredictionStatus 
  } = useAppStore();

  const [selectedDisease, setSelectedDisease] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [taskId, setTaskId] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  
  // Selection state for details
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [molecule, setMolecule] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activePath, setActivePath] = useState(null);
  const [isGraphExpanded, setIsGraphExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState('visuals'); // 'visuals' | 'pathways' | 'targets' | 'all'

  // Handle preselection passed from Digital Twin or Search
  useEffect(() => {
    if (location.state?.preselectedTarget) {
      const targetId = location.state.preselectedTarget;
      setSelectedDisease({ id: targetId, name: targetId });
      setSearchQuery(targetId);
    }
  }, [location.state, setSearchQuery]);

  // Debounced search
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.length > 2) {
        setIsSearching(true);
        try {
          const data = await searchEntities(searchQuery, 'disease');
          setSearchResults(data.results || []);
          setShowDropdown(true);
        } catch (err) {
          console.error("Search error", err);
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
        setShowDropdown(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, setSearchResults]);

  // Task polling for initial rank candidates
  useEffect(() => {
    let intervalId;
    if (taskId && (predictionStatus === 'queued' || predictionStatus === 'processing' || predictionStatus === 'pending')) {
      intervalId = setInterval(async () => {
        try {
          const res = await getTaskStatus(taskId);
          if (res.status === 'done') {
            const candidates = (res.result?.candidates || []).map((c, index) => ({
              ...c,
              rank: index + 1,
              drug_name: c.drug_name || `Drug_${c.drug_id.replace('DB', '')}`
            }));
            
            const fullPrediction = {
              disease: selectedDisease,
              candidates,
              createdAt: new Date().toISOString()
            };
            
            setCurrentPrediction(fullPrediction);
            setPredictionStatus('completed');
            clearInterval(intervalId);
            
            // Auto-select first candidate to trigger XAI
            if (candidates.length > 0) {
              selectCandidate(candidates[0], selectedDisease);
            }
          } else if (res.status === 'failed') {
            setPredictionStatus('failed');
            clearInterval(intervalId);
          }
        } catch (err) {
          console.error("Polling error", err);
          setPredictionStatus('failed');
          clearInterval(intervalId);
        }
      }, 2000);
    }

    return () => clearInterval(intervalId);
  }, [taskId, predictionStatus, selectedDisease, setCurrentPrediction, setPredictionStatus]);

  const handleSelectDisease = (disease) => {
    setSelectedDisease(disease);
    setSearchQuery(disease.name);
    setShowDropdown(false);
    setSelectedCandidate(null);
    setExplanation(null);
    setMolecule(null);
    setActivePath(null);
  };

  const handleStartPrediction = async () => {
    if (!selectedDisease) return;
    
    setSelectedCandidate(null);
    setExplanation(null);
    setMolecule(null);
    setActivePath(null);
    setCurrentPrediction(null);
    
    try {
      const res = await startPrediction(selectedDisease.id);
      setTaskId(res.task_id);
      setPredictionStatus('queued');
    } catch (err) {
      console.error("Failed to start prediction", err);
      setPredictionStatus('failed');
    }
  };

  const selectCandidate = async (candidate, targetDisease = selectedDisease) => {
    if (!candidate || !targetDisease) return;
    
    setSelectedCandidate(candidate);
    setExplanation(null);
    setMolecule(null);
    setActivePath(null);
    setLoadingDetails(true);
    
    // 1. Trigger detailed prediction with XAI explain
    try {
      const predRes = await startSpecificPrediction(candidate.drug_id, targetDisease.id);
      
      const checkTask = async () => {
        try {
          const st = await getTaskStatus(predRes.task_id);
          if (st.status === 'done' && st.result) {
            let xaiData = null;
            if (st.result.prediction_id && st.result.prediction_id > 0) {
              try {
                xaiData = await getExplainabilityGraph(st.result.prediction_id);
              } catch (e) {
                console.error("XAI explain endpoint error, using task result:", e);
              }
            }
            
            // Fallback to task payload if explain endpoint lookup differs
            if (!xaiData) {
              xaiData = {
                prediction_id: st.result.prediction_id,
                drug_id: candidate.drug_id,
                drug_name: candidate.drug_name,
                disease_id: targetDisease.id,
                disease_name: targetDisease.name,
                score: st.result.score,
                subgraph: st.result.subgraph,
                paths: st.result.paths || [],
                key_targets: st.result.key_targets || [],
                moa_narrative: st.result.moa_narrative || "",
              };
            }
            
            setExplanation(xaiData);
            if (xaiData.paths && xaiData.paths.length > 0) {
              setActivePath(xaiData.paths[0]); // Default to highest confidence path
            }
            setLoadingDetails(false);
          } else if (st.status !== 'failed') {
            setTimeout(checkTask, 1500);
          } else {
            setLoadingDetails(false);
          }
        } catch (e) {
          console.error("Task check error", e);
          setLoadingDetails(false);
        }
      };
      
      checkTask();
    } catch (err) {
      console.error("XAI trigger error", err);
      setLoadingDetails(false);
    }
    
    // 2. Fetch 3D Molecule structure
    try {
      const molData = await getDrugStructure(candidate.drug_id);
      if (molData && molData.sdf_data) {
        setMolecule(molData.sdf_data);
      } else {
        setMolecule("error");
      }
    } catch (err) {
      console.error("Molecule fetch error for", candidate.drug_id, err);
      setMolecule("error");
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      
      {/* Top Header & Search Bar Bar */}
      <div className="p-5 bg-card border border-border rounded-xl shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent flex items-center gap-2.5">
              <Sparkles className="text-primary" size={24} />
              Explainable AI Repurposing Engine
            </h1>
            <p className="text-muted-foreground text-xs mt-0.5">
              Target a disease to discover candidate drugs and inspect the multi-hop biological reasoning links.
            </p>
          </div>

          {selectedDisease && (
            <div className="flex items-center gap-2 bg-background border border-border px-3 py-1.5 rounded-lg text-xs">
              <span className="w-2 h-2 rounded-full bg-orange-400"></span>
              <span className="text-muted-foreground">Target:</span>
              <span className="font-bold text-foreground">{selectedDisease.name}</span>
            </div>
          )}
        </div>

        {/* Search & Action Row */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="absolute left-3 top-2.5 text-muted-foreground" size={16} />
            <input
              type="text"
              placeholder="Search diseases (e.g. Alzheimer's, Disease_180, Diabetes)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-background border border-border rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 text-foreground"
            />
            {isSearching && (
              <Activity className="absolute right-3 top-2.5 text-primary animate-spin" size={16} />
            )}

            {showDropdown && searchResults.length > 0 && (
              <div className="absolute z-30 w-full mt-1 bg-popover border border-border rounded-lg shadow-xl overflow-hidden max-h-56 overflow-y-auto">
                {searchResults.map(res => (
                  <div 
                    key={res.id} 
                    className="px-4 py-2 hover:bg-muted cursor-pointer flex items-center justify-between border-b border-border/40 last:border-0"
                    onClick={() => handleSelectDisease(res)}
                  >
                    <span className="font-medium text-xs text-foreground">{res.name}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">{res.id}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button 
            className="px-5 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-bold hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2 shadow-sm"
            onClick={handleStartPrediction}
            disabled={!selectedDisease || predictionStatus === 'queued' || predictionStatus === 'processing'}
          >
            {predictionStatus === 'queued' || predictionStatus === 'processing' ? (
              <>
                <Activity className="animate-spin" size={15} />
                Running Inference...
              </>
            ) : (
              <>
                <Zap size={15} />
                Run AI Repurposing
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Analysis Workbench Layout */}
      {(taskId || currentPrediction) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Candidates List (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 bg-card border border-border rounded-xl shadow-sm flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <ShieldCheck className="text-green-500" size={15} />
                  Top Candidates ({currentPrediction?.candidates?.length || 0})
                </h2>
                {predictionStatus === 'completed' && (
                  <span className="text-[10px] text-green-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 size={12} /> Ranked
                  </span>
                )}
              </div>
              
              {!currentPrediction ? (
                <div className="space-y-4 py-12 flex flex-col items-center justify-center text-center text-muted-foreground">
                  <Activity className="animate-spin text-primary" size={26} />
                  <p className="text-xs font-semibold text-foreground">
                    {predictionStatus === 'queued' ? 'Initializing GNN...' : 'Evaluating Target Candidates...'}
                  </p>
                  <div className="w-40 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary w-2/3 animate-pulse"></div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
                  {currentPrediction.candidates.map(candidate => {
                    const isSelected = selectedCandidate?.drug_id === candidate.drug_id;
                    const scoreNum = parseFloat(candidate.score) || 0;
                    return (
                      <div 
                        key={candidate.drug_id}
                        onClick={() => selectCandidate(candidate)}
                        className={cn(
                          "p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between group",
                          isSelected 
                            ? "bg-primary/15 border-primary shadow-sm ring-1 ring-primary/40" 
                            : "bg-background border-border hover:border-primary/40 hover:bg-muted/30"
                        )}
                      >
                        <div className="space-y-0.5 max-w-[170px] truncate">
                          <p className={cn(
                            "font-bold text-xs truncate transition-colors",
                            isSelected ? "text-primary" : "text-foreground group-hover:text-primary"
                          )}>
                            {candidate.rank}. {candidate.drug_name}
                          </p>
                          <p className="text-[10px] text-muted-foreground font-mono">{candidate.drug_id}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold",
                            scoreNum > 0.80 
                              ? "bg-green-500/15 text-green-400 border border-green-500/30" 
                              : "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30"
                          )}>
                            {(scoreNum * 100).toFixed(1)}%
                          </span>
                          <ChevronRight size={13} className={cn(
                            "text-muted-foreground group-hover:text-primary transition-colors",
                            isSelected && "text-primary"
                          )} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Deep Insights Hub (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            
            {!selectedCandidate ? (
              <div className="p-12 bg-card border border-border rounded-xl flex flex-col items-center justify-center text-muted-foreground text-center min-h-[420px]">
                <Dna size={40} className="mb-3 opacity-30 text-primary" />
                <p className="text-sm font-semibold text-foreground">Select a Candidate Drug</p>
                <p className="text-xs max-w-xs mt-1">
                  Choose any candidate from the list on the left to inspect its 3D molecular structure and biological reasoning graph.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                
                {/* Active Candidate Status Bar with Sub-View Switcher */}
                <div className="p-3.5 bg-card border border-border rounded-xl shadow-sm flex flex-wrap justify-between items-center gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_6px_rgba(168,85,247,0.8)]"></span>
                    <span className="text-xs font-bold text-foreground">{selectedCandidate.drug_name}</span>
                    <span className="text-[11px] text-muted-foreground font-mono">({selectedCandidate.drug_id})</span>
                    <span className="text-xs text-muted-foreground">•</span>
                    <span className="text-xs text-emerald-400 font-semibold">
                      {((parseFloat(selectedCandidate.score) || 0) * 100).toFixed(1)}% Score
                    </span>
                  </div>

                  {/* Sub-View Navigation Tabs */}
                  <div className="flex items-center gap-1 bg-background border border-border p-1 rounded-lg text-xs">
                    <button
                      onClick={() => setActiveTab('visuals')}
                      className={cn(
                        "px-3 py-1.5 rounded-md font-semibold transition-all flex items-center gap-1.5",
                        activeTab === 'visuals' 
                          ? "bg-primary text-primary-foreground shadow-sm" 
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Eye size={13} />
                      Visuals
                    </button>
                    <button
                      onClick={() => setActiveTab('pathways')}
                      className={cn(
                        "px-3 py-1.5 rounded-md font-semibold transition-all flex items-center gap-1.5",
                        activeTab === 'pathways' 
                          ? "bg-primary text-primary-foreground shadow-sm" 
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Layers size={13} />
                      Pathways & MoA
                    </button>
                    <button
                      onClick={() => setActiveTab('targets')}
                      className={cn(
                        "px-3 py-1.5 rounded-md font-semibold transition-all flex items-center gap-1.5",
                        activeTab === 'targets' 
                          ? "bg-primary text-primary-foreground shadow-sm" 
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <BarChart2 size={13} />
                      Target Impact
                    </button>
                    <button
                      onClick={() => setActiveTab('all')}
                      className={cn(
                        "px-3 py-1.5 rounded-md font-semibold transition-all flex items-center gap-1.5",
                        activeTab === 'all' 
                          ? "bg-primary text-primary-foreground shadow-sm" 
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      All
                    </button>
                  </div>
                </div>

                {/* TAB 1: VISUALS (Subgraph & 3D Conformer) */}
                {(activeTab === 'visuals' || activeTab === 'all') && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    
                    {/* Explanatory Biological Subgraph */}
                    <div className="border border-border rounded-xl bg-card flex flex-col overflow-hidden shadow-sm h-[380px]">
                      <div className="px-4 py-2.5 border-b border-border bg-muted/30 font-semibold text-xs flex justify-between items-center">
                        <span className="flex items-center gap-1.5 text-foreground">
                          <Network size={14} className="text-emerald-400" />
                          Explanatory Biological Subgraph
                        </span>
                        {explanation && (
                          <button
                            onClick={() => setIsGraphExpanded(true)}
                            className="px-2 py-0.5 bg-primary/10 hover:bg-primary/20 text-primary rounded transition-colors flex items-center gap-1 text-[10px] font-semibold"
                            title="Expand Subgraph"
                          >
                            <Maximize2 size={11} />
                            <span>Expand</span>
                          </button>
                        )}
                      </div>
                      <div className="flex-1 relative w-full h-full bg-black/40 overflow-hidden">
                        {loadingDetails || !explanation ? (
                           <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                             <Activity className="animate-spin text-primary" size={22} />
                             <span className="text-xs">Extracting Subgraph...</span>
                           </div>
                        ) : (
                           <ExplainabilityGraph 
                             explanation={explanation} 
                             activePath={activePath}
                             isExpanded={false}
                             onToggleExpand={() => setIsGraphExpanded(true)}
                           />
                        )}
                      </div>
                    </div>

                    {/* 3D Molecular Structure */}
                    <div className="border border-border rounded-xl bg-card flex flex-col overflow-hidden shadow-sm h-[380px]">
                      <div className="px-4 py-2.5 border-b border-border bg-muted/30 font-semibold text-xs flex justify-between items-center">
                        <span className="flex items-center gap-1.5 text-foreground">
                          <Dna size={14} className="text-cyan-400" />
                          3D Molecular Structure
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">{selectedCandidate.drug_id}</span>
                      </div>
                      <div className="flex-1 relative w-full h-full bg-black/40 overflow-hidden">
                        {molecule === "error" ? (
                           <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                             <Dna className="opacity-30 mb-1 text-cyan-400" size={24} />
                             <span className="text-xs font-semibold">Structure Unavailable</span>
                             <span className="text-[10px] max-w-[200px] text-center">3D molecular conformer could not be generated for this compound.</span>
                           </div>
                        ) : !molecule ? (
                           <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                             <Activity className="animate-spin text-primary" size={22} />
                             <span className="text-xs">Generating 3D Conformer...</span>
                           </div>
                        ) : (
                           <MoleculeViewer sdfData={molecule} />
                        )}
                      </div>
                    </div>

                  </div>
                )}

                {/* TAB 2: PATHWAYS & MOA */}
                {(activeTab === 'pathways' || activeTab === 'all') && (
                  <div className="space-y-4">
                    {/* Biomedical Mechanism of Action Narrative */}
                    {explanation && explanation.moa_narrative && (
                      <div className="p-4 bg-card border border-border/80 rounded-xl space-y-1.5 shadow-sm border-l-4 border-l-primary">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                          <BookOpen size={14} />
                          Biomedical Mechanism of Action (AI Rationale)
                        </h3>
                        <p className="text-xs text-foreground/90 leading-relaxed">
                          {explanation.moa_narrative}
                        </p>
                      </div>
                    )}

                    {/* Multi-Hop Reasoning Pathways */}
                    {explanation && explanation.paths && explanation.paths.length > 0 ? (
                      <div className="p-4 bg-card border border-border rounded-xl space-y-3 shadow-sm">
                        <div className="flex justify-between items-center pb-2 border-b border-border">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                            <Layers size={14} className="text-purple-400" />
                            Multi-Hop Reasoning Pathways ({explanation.paths.length})
                          </h3>
                          <span className="text-[10px] text-muted-foreground">Click to highlight on graph</span>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5">
                          {explanation.paths.map((p, idx) => {
                            const isSelected = activePath === p;
                            return (
                              <div 
                                key={idx}
                                onClick={() => setActivePath(isSelected ? null : p)}
                                className={cn(
                                  "p-3 rounded-xl border transition-all cursor-pointer space-y-2",
                                  isSelected 
                                    ? "bg-primary/10 border-primary shadow-sm ring-1 ring-primary/40" 
                                    : "bg-background border-border hover:border-primary/40"
                                )}
                              >
                                <div className="flex justify-between items-center text-xs">
                                  <span className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                                    {p.path_type || "Biological Cascade"}
                                  </span>
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                    {((p.confidence || 0.85) * 100).toFixed(0)}% Path Confidence
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  {(p.nodes || []).map((node, nIdx) => (
                                    <React.Fragment key={nIdx}>
                                      <div className={cn(
                                        "px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 border",
                                        node.type === 'drug' && "bg-purple-500/10 border-purple-500/30 text-purple-400",
                                        node.type === 'protein' && "bg-cyan-500/10 border-cyan-500/30 text-cyan-400",
                                        node.type === 'disease' && "bg-orange-500/10 border-orange-500/30 text-orange-400"
                                      )}>
                                        <span>{node.name || node.id}</span>
                                      </div>
                                      {nIdx < (p.nodes?.length || 0) - 1 && (
                                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-mono">
                                          <ArrowRight size={11} className="text-primary" />
                                          <span className="text-[8px] uppercase font-bold px-1 bg-muted rounded">
                                            {p.edges?.[nIdx]?.relationship || 'REL'}
                                          </span>
                                        </div>
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>

                                <p className="text-[11px] text-muted-foreground leading-snug">
                                  {p.rationale}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : explanation ? (
                      <div className="p-5 bg-card border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-center text-muted-foreground min-h-[160px] shadow-sm">
                        <Network className="opacity-30 mb-2.5 text-primary" size={26} />
                        <p className="text-xs font-bold text-foreground">Latent Topological Discovery</p>
                        <p className="text-[11px] mt-1.5 max-w-sm leading-relaxed">
                          This candidate was surfaced via deep embedding similarities rather than known discrete targets. The AI identified strong geometric alignment in the latent space, but explicit structural mechanistic pathways are currently unmapped for this compound in the PrimeKG database.
                        </p>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* TAB 3: TARGET ATTRIBUTION */}
                {(activeTab === 'targets' || activeTab === 'all') && (
                  <div className="p-4 bg-card border border-border rounded-xl space-y-3 shadow-sm">
                    <div className="pb-2 border-b border-border">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        <Dna size={14} className="text-cyan-400" />
                        Key Target Protein Attribution
                      </h3>
                    </div>

                    {explanation && explanation.key_targets && explanation.key_targets.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {explanation.key_targets.map((target, idx) => (
                          <div key={idx} className="p-3 bg-background border border-border rounded-xl space-y-1.5">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-foreground">{target.name}</span>
                              <span className="text-[10px] text-cyan-400 font-bold">{target.attribution}% Impact</span>
                            </div>
                            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-cyan-400 rounded-full transition-all duration-500" 
                                style={{ width: `${target.attribution}%` }}
                              ></div>
                            </div>
                            <p className="text-[10px] text-muted-foreground">{target.role}</p>
                          </div>
                        ))}
                      </div>
                    ) : explanation ? (
                      <div className="p-5 bg-card border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-center text-muted-foreground min-h-[160px] shadow-sm">
                          <Dna className="opacity-30 mb-2.5 text-cyan-400" size={26} />
                          <p className="text-xs font-bold text-foreground">No Direct Targets Mapped</p>
                          <p className="text-[11px] mt-1.5 max-w-sm leading-relaxed">
                            This candidate lacks explicit molecular targets in the underlying knowledge graph. Predictions are based on wider topological embeddings rather than direct protein-binding attributions.
                          </p>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic py-2">Select a candidate to calculate target attributions.</p>
                    )}
                  </div>
                )}

              </div>
            )}

          </div>

        </div>
      )}

      {/* Fullscreen Expandable Subgraph Modal */}
      {isGraphExpanded && explanation && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col animate-in fade-in zoom-in-95 duration-200">
          <div className="flex flex-wrap justify-between items-center px-6 py-3 border-b border-border bg-card/70 gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Network size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  Explanatory Biological Subgraph — Full Screen
                </h2>
                <p className="text-xs text-muted-foreground">
                  Drug: <span className="font-semibold text-purple-400">{selectedCandidate?.drug_name}</span> ({selectedCandidate?.drug_id}) → Target: <span className="font-semibold text-orange-400">{selectedDisease?.name}</span>
                </p>
              </div>
            </div>

            {/* Path Selector Tabs inside Expanded Header */}
            {explanation.paths && explanation.paths.length > 0 && (
              <div className="flex items-center gap-1.5 bg-background border border-border p-1 rounded-xl">
                {explanation.paths.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePath(activePath === p ? null : p)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5",
                      activePath === p 
                        ? "bg-emerald-500 text-white shadow-sm" 
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                    Path {idx + 1}: {p.path_type?.split(' ')[0]}
                  </button>
                ))}
                {activePath && (
                  <button 
                    onClick={() => setActivePath(null)}
                    className="px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground font-medium"
                    title="Clear path filter"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            <button
              onClick={() => setIsGraphExpanded(false)}
              className="p-2 rounded-xl border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5 text-xs font-semibold"
            >
              <X size={16} />
              <span>Close</span>
            </button>
          </div>

          <div className="flex-1 relative w-full h-full bg-black/40">
            <ExplainabilityGraph 
              explanation={explanation} 
              activePath={activePath}
              isExpanded={true}
              onToggleExpand={() => setIsGraphExpanded(false)}
            />
          </div>
        </div>
      )}

    </div>
  );
};

export default PredictionNew;
