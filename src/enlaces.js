export const READIFY_CODE = 'READ-QEVBI'
export const READIFY_URL = 'https://app.readifyai.com/invite/READ-QEVBI?lang=es'
export const READIFY_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.readin.app'
export const ORBOT_IOS_URL = 'https://apps.apple.com/us/app/orbot/id1609461599'
export const ONION_BROWSER_URL = 'https://apps.apple.com/us/app/onion-browser/id519296448'
export const RELEASES_API = 'https://api.github.com/repos/humanx123/blackreaven-free-ebooks/releases/latest'

// Donaciones
const BTC = 'bc1qd9j45f4t0jwyhjhqh2kvz2cr7k8xye460rr2y7'
const XMR = '84TEmurYAXaj88Qzzajxy7Hf8Kq9AwFzbh4bnRy3hfNZc9esUELyj3f6ayw3CZ8zA9DepG88wqLG13nuqs9io9C56DUt55D'
const USDC = '0xAC30a9D7966571b210f3ad26786B56C83De3C12b'
export const USDC_CONTRACT = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831'
export const BILLETERAS = [
  { id: 'btc', direccion: BTC, uri: `bitcoin:${BTC}?label=Blackreaven&message=Donation` },
  { id: 'xmr', direccion: XMR, uri: `monero:${XMR}?tx_description=Donation%20to%20Blackreaven` },
  { id: 'usdc', direccion: USDC, uri: `ethereum:${USDC_CONTRACT}@42161/transfer?address=${USDC}` },
]
