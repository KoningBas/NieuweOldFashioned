import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '../ui/Button';
import { Message } from './Message';

export class ErrorBoundary extends Component<{ children: ReactNode; fullPage?: boolean }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen crashed', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Message
        fullPage={this.props.fullPage}
        title="Dit scherm werkt niet meer"
        action={<Button variant="primary" onClick={() => window.location.reload()}>App herladen</Button>}
      >
        Wat al was opgeslagen, is er nog. Herlaad de app om verder te gaan.
      </Message>
    );
  }
}
