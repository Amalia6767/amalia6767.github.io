// Curatorial interpretation furniture, not a scaled reconstruction of Xu Bing's work.
// Dimensions belong to this proposed display board only; placements transform the
// returned local geometry without changing the documentary photographs or artwork.
export const INTERPRETATION_PANEL_DIMENSIONS = Object.freeze({
  width: 1.65, panelHeight: 2.1, bottom: 0.18, height: 2.28, depth: 0.42
});

const PANEL_COLOR = 0xf4f0e5;
const TEXT_COLOR = 0x24392f;

function fullPhoto(asset) {
  if (!asset) return null;
  // An installation photograph is evidence, not an extracted artwork texture.
  // Never carry the lightbox proxy's perspective/crop UVs onto this photo board.
  const { uvQuad, ...originalPhoto } = asset;
  return originalPhoto;
}

export function interpretationGeometry(object, _placement = {}) {
  if (object?.kind !== 'interpretation') return null;

  const dimensions = INTERPRETATION_PANEL_DIMENSIONS;
  const assets = object.assets || [];
  const installation = assets.find(asset => asset.id === 'background-front')
    || assets.find(asset => asset.role === 'installation' && asset.pixelWidth === 622 && asset.pixelHeight === 908);
  const detail = assets.find(asset => asset.id === 'background-detail')
    || assets.find(asset => asset.role === 'detail' && asset.pixelWidth === 300 && asset.pixelHeight === 451);
  const parts = [];
  const box = (name, width, height, depth, x, y, z, color) => parts.push({
    name, kind: 'box', width, height, depth, x, y, z, color
  });
  const label = (name, text, width, height, x, y, fontSize, fontWeight = 400) => parts.push({
    name, kind: 'label', text, width, height, x, y, z: 0.034,
    color: TEXT_COLOR, backgroundColor: PANEL_COLOR,
    // Metres per em: the renderer converts this to its CanvasTexture resolution.
    fontSize, fontWeight, textAlign: 'left', padding: 0.008
  });

  box('Proposed interpretation board · dimensions are display assumptions',
    dimensions.width, dimensions.panelHeight, 0.055, 0,
    dimensions.bottom + dimensions.panelHeight / 2, 0, PANEL_COLOR);
  for (const x of [-0.61, 0.61]) {
    box('Ordinary support leg · no reconstructed artwork reverse', 0.045, 0.23, 0.055, x, 0.115, 0, 0x3c433e);
    box('Proposed stabilising foot', 0.34, 0.035, dimensions.depth, x, 0.0175, 0, 0x3c433e);
  }

  label('Title · clearly not the original artwork',
    '徐冰｜背后的故事7\n作品解读 · 非原作', 1.47, 0.23, 0, 2.105, 0.072, 700);
  label('Documentary occasion', '2011年大英博物馆展场记录', 1.47, 0.075, 0, 1.915, 0.047, 600);

  const photos = [
    { asset: installation, caption: '完整展场照片（2011）', fallbackWidth: 622, fallbackHeight: 908 },
    { asset: detail, caption: '布展过程局部（同件作品）', fallbackWidth: 300, fallbackHeight: 451 }
  ];
  const imageHeight = 0.96, gap = 0.09;
  const widths = photos.map(photo => imageHeight
    * (photo.asset?.pixelWidth || photo.fallbackWidth)
    / (photo.asset?.pixelHeight || photo.fallbackHeight));
  let photoLeft = -(widths[0] + widths[1] + gap) / 2;
  photos.forEach((photo, index) => {
    const width = widths[index], x = photoLeft + width / 2;
    if (photo.asset) {
      box('Plain photo mount · complete photograph, no crop', width + 0.018, imageHeight + 0.018,
        0.003, x, 1.33, 0.030, 0xffffff);
      parts.push({
        name: photo.caption, kind: 'plane', width, height: imageHeight,
        x, y: 1.33, z: 0.033, rotationX: 0, rotationY: 0,
        asset: fullPhoto(photo.asset), fit: 'contain', documentaryPhoto: true
      });
    } else {
      label('Missing documentary photograph · no substitute invented', '真实照片待补，不补绘',
        width, 0.12, x, 1.33, 0.04);
    }
    label(`Photo caption ${index + 1}`, photo.caption, width + 0.018, 0.07, x, 0.795, 0.033, 600);
    photoLeft += width + gap;
  });

  label('Loan and representation disclosure',
    '真实展场照片，不代表本展借到原作。\n原作约6米高，本区仅展示照片与文字。',
    1.47, 0.20, 0, 0.62, 0.044, 600);
  label('Photograph source and reuse status',
    '照片：中央美术学院2011年报道；\n摄影者未标明；复用权限待核。',
    1.47, 0.16, 0, 0.365, 0.038);

  return {
    kind: 'interpretation', parts, ...dimensions, hasCompleteRear: false, isOriginalArtwork: false,
    source: installation?.source || detail?.source || object.source || '',
    notes: 'Looking区作品解读材料，非原作、非原作复刻。1.65米宽、2.10米高展板与0.18米板底高均为本展布置假设（总高2.28米）。两张真实照片完整保留长宽比，不继承原作代理模型的UV裁切；普通支撑背面不伪造作品材料分布。原作约6米高为资料记载，图片复用权限仍待确认。'
  };
}
