/**
 * Safe Canvas Renderer for Velvet Graphics Commands.
 * Renders a deterministic command list onto an HTML5 Canvas element.
 */
export function renderGraphicsCommands(canvas, commands, canvasState = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvasState.width || 560;
  const height = canvasState.height || 400;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  // Initial canvas state
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#140F13';
  ctx.fillRect(0, 0, width, height);

  let fill = '#C995AA';
  let stroke = '#F2E8DA';
  let strokeWidth = 2;
  let useFill = true;
  let useStroke = true;

  for (const cmd of commands) {
    const args = cmd.args || [];
    switch (cmd.type) {
      case 'canvasSize':
        break;
      case 'background':
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = String(args[0] || '#140F13');
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        break;
      case 'clear':
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = canvasState.background || '#140F13';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        break;
      case 'fill':
        fill = String(args[0]);
        useFill = fill.toLowerCase() !== 'none' && fill.toLowerCase() !== 'transparent';
        break;
      case 'noFill':
        useFill = false;
        break;
      case 'stroke':
        stroke = String(args[0]);
        useStroke = stroke.toLowerCase() !== 'none' && stroke.toLowerCase() !== 'transparent';
        break;
      case 'noStroke':
        useStroke = false;
        break;
      case 'strokeWidth':
        strokeWidth = Number(args[0]) || 0;
        break;
      case 'translate':
        ctx.translate(Number(args[0]) || 0, Number(args[1]) || 0);
        break;
      case 'rotate':
        ctx.rotate(((Number(args[0]) || 0) * Math.PI) / 180);
        break;
      case 'scale':
        ctx.scale(Number(args[0]) || 1, Number(args[1]) ?? (Number(args[0]) || 1));
        break;
      case 'resetTransform':
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        break;
      case 'save':
        ctx.save();
        break;
      case 'restore':
        ctx.restore();
        break;
      case 'circle': {
        const [x, y, r] = args;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
        if (useFill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (useStroke && strokeWidth > 0) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = strokeWidth;
          ctx.stroke();
        }
        break;
      }
      case 'rect': {
        const [x, y, w, h] = args;
        if (useFill) {
          ctx.fillStyle = fill;
          ctx.fillRect(x, y, w, h);
        }
        if (useStroke && strokeWidth > 0) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = strokeWidth;
          ctx.strokeRect(x, y, w, h);
        }
        break;
      }
      case 'line': {
        const [x1, y1, x2, y2] = args;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = useStroke ? stroke : fill;
        ctx.lineWidth = Math.max(1, strokeWidth);
        ctx.stroke();
        break;
      }
      case 'polygon': {
        const pts = args[0];
        if (!Array.isArray(pts) || pts.length < 3) break;
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          const px = Array.isArray(pt) ? Number(pt[0]) : 0;
          const py = Array.isArray(pt) ? Number(pt[1]) : 0;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        if (useFill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (useStroke && strokeWidth > 0) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = strokeWidth;
          ctx.stroke();
        }
        break;
      }
      case 'text': {
        const [text, x, y, size] = args;
        const fontSize = Number(size) || 20;
        ctx.font = `${fontSize}px Georgia, "Cormorant Garamond", serif`;
        if (useFill) {
          ctx.fillStyle = fill;
          ctx.fillText(String(text), x, y);
        } else if (useStroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1, strokeWidth);
          ctx.strokeText(String(text), x, y);
        }
        break;
      }
      default:
        break;
    }
  }
  ctx.restore();
}

export function exportCanvasAsPNG(canvas, filename = 'velvet-artwork.png') {
  if (!canvas) return false;
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
