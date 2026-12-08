// Foto de una idea (RF-52): elegir archivo o cámara, pegar con copiar y pegar, y recortar.
import { useCallback, useRef, useState } from 'react';
import { Icon } from './Art.jsx';
import Cropper from 'react-easy-crop';
import { cropAndCompress, imageFromPaste, readFileAsDataUrl } from '../image.js';

const ASPECTS = [
  { label: 'Cuadrada', value: 1 },
  { label: 'Horizontal', value: 4 / 3 },
  { label: 'Vertical', value: 3 / 4 },
];

/**
 * value: undefined (mantener la foto actual), null (sin foto) o una data URL nueva.
 * current: data URL de la foto guardada, si ya existe y se cargó.
 */
export default function PhotoPicker({ value, current, onChange }) {
  const [source, setSource] = useState(null);
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  const open = async (file) => {
    setError('');
    if (!file?.type.startsWith('image/')) return setError('Eso no es una imagen.');
    try {
      setSource(await readFileAsDataUrl(file));
    } catch (e) {
      setError(e.message);
    }
  };

  const onPaste = (e) => {
    const file = imageFromPaste(e);
    e.preventDefault();
    if (file) open(file);
    else setError('El portapapeles no tiene una imagen.');
  };

  const shown = value === undefined ? current : value;

  return (
    <div className="photo-picker">
      <span className="label">Foto (opcional)</span>
      {shown ? (
        <div className="photo-preview">
          <img src={shown} alt="Foto de la idea" />
          <div className="row">
            <button type="button" className="link" onClick={() => fileInput.current.click()}>
              Cambiar
            </button>
            <button type="button" className="link danger" onClick={() => onChange(null)}>
              Quitar foto
            </button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="secondary" onClick={() => fileInput.current.click()}>
            <Icon name="camera" />
            Elegir o tomar foto
          </button>
          <div
            className="paste-zone"
            contentEditable
            suppressContentEditableWarning
            onPaste={onPaste}
            onInput={(e) => (e.currentTarget.textContent = '')}
            aria-label="Pega una imagen aquí"
          >
            o pega una imagen aquí
          </div>
        </div>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          open(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {error && <p className="error small">{error}</p>}
      {source && (
        <CropDialog
          source={source}
          onCancel={() => setSource(null)}
          onDone={(dataUrl) => {
            setSource(null);
            onChange(dataUrl);
          }}
        />
      )}
    </div>
  );
}

function CropDialog({ source, onCancel, onDone }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState(1);
  const [area, setArea] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const onCropComplete = useCallback((_, pixels) => setArea(pixels), []);

  const apply = async () => {
    setBusy(true);
    setError('');
    try {
      onDone(await cropAndCompress(source, area));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Recortar foto">
      <div className="modal-body stack">
        <h2>Recortar foto</h2>
        <div className="crop-area">
          <Cropper image={source} crop={crop} zoom={zoom} aspect={aspect} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onCropComplete} />
        </div>
        <label>
          Zoom
          <input type="range" min="1" max="4" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        <div className="row">
          {ASPECTS.map((a) => (
            <button key={a.label} type="button" className={aspect === a.value ? 'chip active' : 'chip'} onClick={() => setAspect(a.value)}>
              {a.label}
            </button>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
        <div className="row actions">
          <button type="button" className="link" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="primary" onClick={apply} disabled={busy || !area}>
            {busy ? 'Procesando…' : 'Usar foto'}
          </button>
        </div>
      </div>
    </div>
  );
}
