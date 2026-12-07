export function ForgeContact({ order = false }: { order?: boolean }) {
  return <aside className="forge-contact" aria-label="Your Forge contact">
    <div className="contact-initials" aria-hidden="true">JM</div>
    <div><p className="contact-label">Your Forge contact · Demo profile</p><h3>Jamie Morgan</h3>
      <p>Manufacturing representative</p>
      {order ? <a href="#order-conversation">Open the order conversation</a> :
        <p className="contact-note">Jamie reviews your drawing and inspection needs, then brings the right partners into the quote.</p>}
    </div>
  </aside>;
}
