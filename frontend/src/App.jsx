import { useEffect, useState } from 'react';

function App() {
  // State holds data that can change over time on the screen
  const [status, setStatus] = useState({ loading: true, data: null, error: null });

  // useEffect runs once when the component first loads on screen
  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setStatus({ loading: false, data, error: null }))
      .catch((err) => setStatus({ loading: false, data: null, error: err.message }));
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 640, margin: '3rem auto', padding: '1rem' }}>
      <h1>RationWala</h1>
      <p>Phase 0: React (Frontend) + Express (Backend) Connection Test</p>

      <section style={{ marginTop: '1.5rem', padding: '1rem', border: '1px solid #ddd', borderRadius: 8 }}>
        <h2>Backend Status</h2>
        {status.loading && <p>Checking backend connection...</p>}
        {status.error && (
          <p style={{ color: 'crimson' }}>
            Could not reach backend: {status.error}. Make sure the backend server is running on port 5000.
          </p>
        )}
        {status.data && (
          <div style={{ color: 'green' }}>
            <p>
              <strong>Connected!</strong> {status.data.message}
            </p>
            <small>Server time: {status.data.timestamp}</small>
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
