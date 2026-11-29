export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
      <div>
        <h1 style={{ fontFamily: 'Georgia, serif' }}>Invitation not found</h1>
        <p>The link may be wrong, or the invitation was removed by its host.</p>
      </div>
    </div>
  );
}
