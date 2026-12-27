import { networkInterfaces } from 'node:os'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 在自己電腦試玩時，QR 碼要用區域網路位址，手機才連得到（正式網站不會用到）
function lanAddress() {
  const list = Object.entries(networkInterfaces())
    .filter(([name]) => !/vethernet|virtual|vmware|wsl|docker|loopback|tailscale|vpn/i.test(name))
    .flatMap(([, items]) => items)
    .filter((x) => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.'))
    .map((x) => x.address)
  return list.find((a) => a.startsWith('192.168.')) || list.find((a) => a.startsWith('10.')) || list[0] || ''
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  server: { host: true, port: 5173, strictPort: true },
  define: { __LAN_ADDRESS__: JSON.stringify(command === 'serve' ? lanAddress() : '') },
}))
