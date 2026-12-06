const logoDataUrlCache = new Map();

async function obterDataUrlImagem(src) {
  if (logoDataUrlCache.has(src)) {
    return logoDataUrlCache.get(src);
  }

  const resposta = await fetch(src);
  if (!resposta.ok) {
    throw new Error(`Falha ao carregar imagem do logótipo: ${src}`);
  }

  const blob = await resposta.blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  logoDataUrlCache.set(src, dataUrl);
  return dataUrl;
}

async function obterDimensoesImagem(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
      });
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function detectarFormatoJsPdf(dataUrl) {
  if (typeof dataUrl !== 'string') return 'JPEG';
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

export async function adicionarLogoCabecalhoPdf(
  doc,
  {
    src = '/logo-frota.png',
    x = 14,
    y = 10,
    maxHeight = 20,
    maxWidth = 30,
    gap = 6,
  } = {},
) {
  try {
    const dataUrl = await obterDataUrlImagem(src);
    const { width: natW, height: natH } = await obterDimensoesImagem(dataUrl);
    const formato = detectarFormatoJsPdf(dataUrl);

    const proporcao = natW / natH;
    let drawHeight = maxHeight;
    let drawWidth = drawHeight * proporcao;

    if (drawWidth > maxWidth) {
      drawWidth = maxWidth;
      drawHeight = drawWidth / proporcao;
    }

    doc.addImage(dataUrl, formato, x, y, drawWidth, drawHeight);

    return {
      textX: x + drawWidth + gap,
      logoBottomY: y + drawHeight,
      logoWidth: drawWidth,
      logoHeight: drawHeight,
    };
  } catch (err) {
    console.warn('Logótipo não incluído no PDF:', err);
    return {
      textX: x,
      logoBottomY: y,
      logoWidth: 0,
      logoHeight: 0,
    };
  }
}
