import mark from '../assets/es-mark.png';

// The EventSphere "ES" monogram (gold seal). Size in px.
export default function EsMark({ size = 36, className = '', style }) {
  return (
    <img src={mark} alt="EventSphere" width={size} height={size} className={className}
      style={{ width: size, height: size, objectFit: 'contain', filter: 'drop-shadow(0 4px 14px rgba(224,165,63,0.35))', ...style }} />
  );
}

export function PoweredBy({ className = '', style }) {
  return (
    <span className={className} style={{ fontSize: 12, color: '#8c8069', ...style }}>
      Powered by <b style={{ color: '#d8c59a', fontWeight: 700 }}>Catalyst Info Media</b>
    </span>
  );
}