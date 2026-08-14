import React, { useEffect, useRef } from 'react';

// Attempt to import globally or dynamically depending on Vite configuration
// 3dmol.js often behaves better when imported via a script tag, but we will use the npm package
import * as $3Dmol from '3dmol/build/3Dmol.js';

const MoleculeViewer = ({ sdfData }) => {
  const viewerRef = useRef(null);
  
  useEffect(() => {
    if (!viewerRef.current || !sdfData) return;
    
    viewerRef.current.innerHTML = '';
    
    try {
      const viewer = $3Dmol.createViewer(viewerRef.current, {
        defaultcolors: $3Dmol.elementColors.Jmol,
        backgroundColor: 'transparent'
      });
      
      viewer.addModel(sdfData, "sdf");
      viewer.setStyle({}, { stick: { radius: 0.15 }, sphere: { scale: 0.3 } });
      viewer.zoomTo();
      viewer.render();
    } catch (e) {
      console.error("3DMol initialization error:", e);
      viewerRef.current.innerHTML = '<div class="text-xs text-error">Failed to render 3D structure.</div>';
    }
    
  }, [sdfData]);

  return <div ref={viewerRef} style={{ width: '100%', height: '100%', minHeight: '250px', position: 'relative' }} />;
};

export default MoleculeViewer;
