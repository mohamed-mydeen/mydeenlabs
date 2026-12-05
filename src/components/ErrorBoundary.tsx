import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[320px] flex items-center justify-center p-6">
          <div className="w-full max-w-md hybrid-panel rounded-2xl p-6 text-center space-y-4">
            <div>
              <h2 className="text-lg font-bold font-display">Set Up Your Site to Get Started</h2>
              <p className="text-xs opacity-75 mt-1.5 leading-relaxed">
                Add your website in <strong>My Sites &amp; API</strong> and paste the tracking script into your site to start viewing live analytics.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              <a
                href="/sites"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E06300] text-[#181818] border-2 border-[#181818] text-xs font-bold cursor-pointer"
              >
                <span>Go to My Sites &amp; API</span>
              </a>
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181818] text-[#E8D2B5] dark:bg-[#E8D2B5] dark:text-[#181818] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Reload View</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
