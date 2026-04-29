const https = require('node:https')

const ALGOLIA_HOST = 'ofcncog2cu-dsn.algolia.net'
const ALGOLIA_PATH = '/1/indexes/*/queries?x-algolia-agent=Algolia%20for%20JavaScript%20(5.49.2)%3B%20Lite%20(5.49.2)%3B%20Browser&x-algolia-api-key=f54e21fa3a2a0160595bb058179bfb1e&x-algolia-application-id=OFCNCOG2CU'

const ATTRIBUTES_TO_RETRIEVE = [
  'name',
  'version',
  'description',
  'modified',
  'homepage',
  'repository',
  'owners',
  'downloadsLast30Days',
  'downloadsRatio',
  'popular',
  'keywords',
  'deprecated',
  'isDeprecated',
  'license'
]

const DEFAULT_PAGE_LENGTH = 25

const normalizeQuery = (query) => String(query || '').trim()

const normalizeOffset = (offset) => {
  const value = Number(offset)
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.floor(value)
}

const normalizeLength = (length) => {
  const value = Number(length)
  if (!Number.isFinite(value) || value < 1) return DEFAULT_PAGE_LENGTH
  return Math.floor(value)
}

const createSearchPayload = (query, options = {}) => {
  const offset = normalizeOffset(options.offset)
  const length = normalizeLength(options.length)

  return {
    requests: [
      {
        indexName: 'npm-search',
        query,
        offset,
        length,
        filters: '',
        analyticsTags: ['npmx.dev'],
        attributesToRetrieve: ATTRIBUTES_TO_RETRIEVE,
        attributesToHighlight: []
      }
    ]
  }
}

const postAlgolia = (payload) => new Promise((resolve, reject) => {
  const body = JSON.stringify(payload)
  const req = https.request({
    hostname: ALGOLIA_HOST,
    path: ALGOLIA_PATH,
    method: 'POST',
    headers: {
      accept: 'application/json',
      'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'content-type': 'text/plain',
      'content-length': Buffer.byteLength(body),
      origin: 'https://npmx.dev',
      referer: 'https://npmx.dev/',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36'
    }
  }, (res) => {
    const chunks = []

    res.on('data', (chunk) => {
      chunks.push(chunk)
    })

    res.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')

      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error(`npmx search failed with status ${res.statusCode || 'unknown'}`))
        return
      }

      try {
        resolve(JSON.parse(text))
      } catch (error) {
        reject(new Error('npmx search returned invalid JSON'))
      }
    })
  })

  req.on('error', reject)
  req.write(body)
  req.end()
})

const toPackageResult = (hit) => ({
  name: hit.name || hit.objectID || '',
  version: hit.version || '',
  description: hit.description || '',
  downloadsLast30Days: Number(hit.downloadsLast30Days || 0),
  deprecated: Boolean(hit.deprecated),
  isDeprecated: Boolean(hit.isDeprecated)
})

const createEmptyResult = (options = {}) => {
  const offset = normalizeOffset(options.offset)
  const length = normalizeLength(options.length)

  return {
    items: [],
    total: 0,
    exhaustiveTotal: true,
    offset,
    length,
    hasMore: false
  }
}

window.services = {
  async searchNpmxPackages (query, options = {}) {
    const normalizedQuery = normalizeQuery(query)
    if (!normalizedQuery) return createEmptyResult(options)

    const response = await postAlgolia(createSearchPayload(normalizedQuery, options))
    const result = response && response.results && response.results[0] ? response.results[0] : {}
    const hits = Array.isArray(result.hits) ? result.hits : []
    const offset = Number.isFinite(result.offset) ? result.offset : normalizeOffset(options.offset)
    const length = Number.isFinite(result.length) ? result.length : normalizeLength(options.length)
    const total = Number.isFinite(result.nbHits) ? result.nbHits : null
    const items = hits
      .map(toPackageResult)
      .filter((item) => item.name)

    return {
      items,
      total,
      exhaustiveTotal: Boolean(result.exhaustiveNbHits),
      offset,
      length,
      hasMore: total === null ? hits.length === length : offset + hits.length < total
    }
  }
}
