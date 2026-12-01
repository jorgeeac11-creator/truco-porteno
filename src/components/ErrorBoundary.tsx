import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Error inesperado en la aplicación.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#1e1610] text-[#f3e9d2] flex items-center justify-center p-6">
          <div className="max-w-md w-full quincho-panel rounded-2xl overflow-hidden">
            <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
            <div className="p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
                Algo salió mal en la mesa
              </h2>
              <p className="text-sm text-[#d6c5a7] break-words">
                {this.state.message}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="quincho-btn-gold px-4 py-2 rounded-xl text-sm font-semibold"
              >
                Recargar aplicación
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
