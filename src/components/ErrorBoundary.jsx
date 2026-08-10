import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.warn("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const isFirestoreAssertion = this.state.error?.message?.includes('INTERNAL ASSERTION FAILED') || 
                                   this.state.error?.message?.includes('ca9') || 
                                   this.state.error?.message?.includes('b815');

      if (isFirestoreAssertion) {
        // Automatically recover from transient Firestore internal assertion
        setTimeout(() => {
          this.setState({ hasError: false, error: null });
        }, 500);
      }

      return (
        <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl max-w-md w-full shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto text-xl font-bold">
              ⚡
            </div>
            <h2 className="text-xl font-black tracking-wide text-white uppercase">Dashboard Updating</h2>
            <p className="text-slate-400 text-sm">
              An unexpected display issue occurred. Don't worry, your data is safe.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="w-full py-3 px-6 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-bold text-xs tracking-wider uppercase rounded-xl shadow-lg transition-all"
            >
              Reload Dashboard
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
