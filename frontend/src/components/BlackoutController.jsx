import React, { useState, useEffect } from 'react';

const BlackoutController = () => {
  const [isBlackout, setIsBlackout] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check initial status
    fetchStatus();
    // Poll every 5 seconds to stay updated
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/v1/dashboard/blackout/status');
      if (res.ok) {
        const data = await res.json();
        setIsBlackout(data.is_blackout);
      }
    } catch (e) {
      console.error('Failed to fetch blackout status', e);
    }
  };

  const triggerBlackout = async () => {
    setLoading(true);
    try {
      await fetch('http://localhost:8000/api/v1/dashboard/blackout/trigger', { method: 'POST' });
      setIsBlackout(true);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const recoverBlackout = async () => {
    setLoading(true);
    try {
      await fetch('http://localhost:8000/api/v1/dashboard/blackout/recover', { method: 'POST' });
      setIsBlackout(false);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      backgroundColor: isBlackout ? '#fee2e2' : '#f0fdf4',
      border: `2px solid ${isBlackout ? '#ef4444' : '#22c55e'}`,
      borderRadius: '8px',
      padding: '16px',
      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
      zIndex: 9999,
      maxWidth: '300px'
    }}>
      <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: isBlackout ? '#991b1b' : '#166534', display: 'flex', alignItems: 'center', gap: '8px' }}>
        {isBlackout ? '🔴 System Offline (WAL Active)' : '🟢 System Online'}
      </h3>
      <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#4b5563' }}>
        {isBlackout 
          ? 'Primary database has been wiped! System is running on cache and queuing writes to WAL.' 
          : 'Database is healthy and fully operational.'}
      </p>
      <div style={{ display: 'flex', gap: '8px' }}>
        {!isBlackout ? (
          <button 
            onClick={triggerBlackout}
            disabled={loading}
            style={{
              padding: '6px 12px',
              backgroundColor: '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 'bold',
              width: '100%'
            }}
          >
            {loading ? 'Simulating...' : 'Simulate Wipe'}
          </button>
        ) : (
          <button 
            onClick={recoverBlackout}
            disabled={loading}
            style={{
              padding: '6px 12px',
              backgroundColor: '#22c55e',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 'bold',
              width: '100%'
            }}
          >
            {loading ? 'Recovering...' : 'Recover System'}
          </button>
        )}
      </div>
    </div>
  );
};

export default BlackoutController;
