/**
 * 全局静态资源与跨端配置
 * 后续发布微信小程序 / OSS CDN 时，只需设置 window.__SANCTUARY_ASSET_BASE__ = 'https://cdn.example.com/sanctuary'
 */
export const ASSET_BASE_URL =
  (typeof window !== 'undefined' && typeof window.__SANCTUARY_ASSET_BASE__ === 'string'
    ? window.__SANCTUARY_ASSET_BASE__
    : '.'
  ).replace(/\/+$/, '');

export function assetUrl(relPath) {
  const clean = String(relPath || '').replace(/^\.?\//, '');
  return `${ASSET_BASE_URL}/${clean}`;
}
