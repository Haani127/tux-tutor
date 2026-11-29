import React from 'react';
import ServerErrorPage from '../features/utility/ServerErrorPage';

/**
 * AppErrorBoundary — last-resort class boundary around the routed app.
 * Catches render-time errors anywhere in the tree and shows the 500
 * ServerErrorPage instead of a white screen. "Try again" resets the
 * boundary state and re-renders the subtree.
 */
export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    // Surface for console diagnostics; wire to a reporter (e.g. Sentry) later.
    console.error('[AppErrorBoundary] Unhandled render error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <ServerErrorPage
          error={this.state.error}
          onRetry={this.handleRetry}
        />
      );
    }
    return this.props.children;
  }
}
