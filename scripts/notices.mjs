import { readFile, readdir, writeFile } from 'node:fs/promises'
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'))
const notices = [
  '简宙使用 Natural Earth 公共领域海岸线，由 World Atlas 2.0.2 提供 TopoJSON 数据。',
  '三维地球的国家或地区边界及河流、湖心线取自 Natural Earth 1:50m Admin 0 Countries v5.1.1 (2022) 与 Rivers + Lake Centerlines v5.0.0 (2021)（公共领域）。https://www.naturalearthdata.com/',
  '地形与海底高程取自 GMT Earth Relief 的 1 弧分网格（SRTM15+ v2.7，GMT 数据目录日期 2025-05-01，5.2 km 全宽高斯平滑）。离线分层设色图为 16384 × 8192，地表拾取和网格起伏按 6 弧分采样。Tozer et al. (2019), Global Bathymetry and Topography at 15 Arc Sec: SRTM15+，https://doi.org/10.1029/2019EA000658 。网格来源 https://oceania.generic-mapping-tools.org/server/earth/earth_relief/earth_relief_01m_g/',
]
for (const [dir, pkg] of Object.entries(lock.packages)) {
  if (!dir || pkg.dev) continue
  const files = await readdir(dir).catch(() => [])
  const legal = files.filter((n) =>
    /^(licen[sc]e|notice|copying)(\.(txt|md)|$)/i.test(n),
  )
  for (const file of legal) {
    const body = await readFile(dir + '/' + file, 'utf8').catch(() => '')
    if (body)
      notices.push(
        dir.slice(dir.lastIndexOf('node_modules/') + 13) +
          ' ' +
          pkg.version +
          '\n' +
          body.trim(),
      )
  }
}
await writeFile('public/THIRD-PARTY-NOTICES.txt', notices.join('\n\n') + '\n')
