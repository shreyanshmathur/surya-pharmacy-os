import React, { useState, Component } from 'react';

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
          <div className="bg-white border border-red-200 rounded-xl p-8 max-w-lg text-center shadow-sm">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-red-600 text-xl">⚠</span>
            </div>
            <h2 className="text-lg font-bold text-slate-800 mb-2">Something went wrong</h2>
            <p className="text-sm text-slate-500 mb-4">
              {this.state.error?.message || 'An unexpected error occurred.'}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
            >
              Try again
            </button>
            <p className="text-xs text-slate-400 mt-3">Mock data PoC — not for clinical use</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import Layout, { Page } from './components/Layout';
import OverviewPage from './pages/OverviewPage';
import RiskTablePage from './pages/RiskTablePage';
import MedicineDetailPage from './pages/MedicineDetailPage';
import PurchasePage from './pages/PurchasePage';
import ExpiryPage from './pages/ExpiryPage';
import LeakagePage from './pages/LeakagePage';
import ClassificationPage from './pages/ClassificationPage';
import SimulatorPage from './pages/SimulatorPage';
import { allMedicines } from './store/appStore';
import Chatbot from './components/Chatbot';

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>('overview');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string | null>(null);

  const handleSelectMedicine = (id: string) => {
    setSelectedMedicineId(id);
    setCurrentPage('medicine' as Page);
  };

  const handleNavigate = (page: Page) => {
    setCurrentPage(page);
    if (page !== 'medicine') setSelectedMedicineId(null);
  };

  const selectedMedicine = selectedMedicineId
    ? allMedicines.find(m => m.id === selectedMedicineId) ?? null
    : null;

  const renderPage = () => {
    if (currentPage === ('medicine' as Page) && selectedMedicine) {
      return (
        <MedicineDetailPage
          medicine={selectedMedicine}
          onBack={() => { setCurrentPage('risk-table'); setSelectedMedicineId(null); }}
        />
      );
    }
    switch (currentPage) {
      case 'overview':
        return <OverviewPage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      case 'risk-table':
        return <RiskTablePage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      case 'purchase':
        return <PurchasePage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      case 'expiry':
        return <ExpiryPage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      case 'leakage':
        return <LeakagePage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      case 'classification':
        return <ClassificationPage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      case 'simulator':
        return <SimulatorPage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
      default:
        return <OverviewPage medicines={allMedicines} onSelectMedicine={handleSelectMedicine} />;
    }
  };

  return (
    <ErrorBoundary>
      <Layout currentPage={currentPage} onNavigate={handleNavigate}>
        <ErrorBoundary>
          {renderPage()}
        </ErrorBoundary>
      </Layout>
      <Chatbot medicines={allMedicines} />
    </ErrorBoundary>
  );
}
