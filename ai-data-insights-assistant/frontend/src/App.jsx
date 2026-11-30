import React, { useState } from 'react';
import UploadCSV from './components/UploadCSV.jsx';
import Dashboard from './components/Dashboard.jsx';

/**
 * Root component. The app has two screens:
 *   1. UploadCSV - shown while no dataset has been analyzed yet.
 *   2. Dashboard - shown once the backend returned the analysis.
 *
 * Network and upload errors are handled inside the components themselves,
 * so App only keeps track of the current analysis result.
 */
export default function App() {
  const [analysis, setAnalysis] = useState(null);

  return (
    <div className="app-shell">
      {analysis ? (
        <Dashboard analysis={analysis} onReset={() => setAnalysis(null)} />
      ) : (
        <UploadCSV onUploaded={setAnalysis} />
      )}
    </div>
  );
}