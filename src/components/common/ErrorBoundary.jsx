import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Steward Race Manager ErrorBoundary:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetData = () => {
    localStorage.removeItem('race_manager_save');
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: 'var(--clr-bg-primary, #15151e)',
            color: 'var(--clr-text-primary, #f3f3f6)',
            fontFamily: 'var(--font-body, sans-serif)',
          }}
        >
          <div
            className="rm-card"
            style={{
              maxWidth: '520px',
              width: '100%',
              padding: '28px',
              textAlign: 'center',
              borderColor: 'var(--rm-red, #e10600)',
            }}
          >
            <h1
              style={{
                fontFamily: 'var(--font-display, sans-serif)',
                fontSize: '20px',
                fontWeight: 800,
                color: 'var(--clr-status-red, #ff3b30)',
                marginBottom: '10px',
              }}
            >
              TERJADI KESALAHAN APLIKASI
            </h1>
            <p
              style={{
                fontSize: '14px',
                color: 'var(--clr-text-secondary, #b4b4c0)',
                lineHeight: 1.6,
                marginBottom: '20px',
              }}
            >
              Steward Race Manager mengalami gangguan tak terduga saat merender antarmuka. Anda dapat memuat ulang halaman atau mereset data tersimpan jika penyimpanan lokal korup.
            </p>
            {this.state.error?.message && (
              <div
                style={{
                  fontSize: '12px',
                  background: 'var(--clr-bg-elevated, #2a2a38)',
                  border: '1px solid var(--clr-border-subtle, #38383f)',
                  borderRadius: 'var(--rm-radius-sharp, 2px)',
                  padding: '10px 12px',
                  marginBottom: '20px',
                  color: 'var(--clr-status-red, #ff3b30)',
                  wordBreak: 'break-word',
                  textAlign: 'left',
                }}
              >
                {this.state.error.message}
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="rm-btn rm-btn-primary" onClick={this.handleReload}>
                Muat Ulang Halaman
              </button>
              <button type="button" className="rm-btn rm-btn-danger" onClick={this.handleResetData}>
                Reset Data Save
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
